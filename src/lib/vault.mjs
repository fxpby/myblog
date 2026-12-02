import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { parse } from 'yaml';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import { visit } from 'unist-util-visit';
import GithubSlugger from 'github-slugger';
import { site } from '../../site.config.mjs';
import { array, encodePath, textOf } from './utils.mjs';
import { calendarPeriod } from './navigation.mjs';
import { expandReferences } from './references.mjs';
import { readSnapshotImages, preparedImages, writeMediaAssets, savePreparedImages, imageSource, fullImageUrl } from './images.mjs';
import { syncOssImages } from './oss-images.mjs';

const assetExtensions = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.avif', '.svg', '.pdf', '.mp3', '.mp4', '.webm', '.ogg', '.wav']);
const inDir = (file, dir) => dir === '.' || file === dir || file.startsWith(dir + '/');

export function relativePath(value) {
  if (typeof value !== 'string' || !value || value.includes('\0')) throw new Error('路径为空或无效');
  const portable = value.replaceAll('\\', '/');
  if (portable.startsWith('/') || portable.includes(':') || portable.split('/').includes('..')) throw new Error('必须使用 Vault 内相对路径，不能越过根目录');
  return path.posix.normalize(portable).replace(/\/$/, '');
}

export function validatePolicy(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('发布配置必须是对象');
  for (const key of Object.keys(config)) if (!['includeDirs', 'excludeDirs', 'assetDirs'].includes(key)) throw new Error(`未知发布选项：${key}`);
  const result = {};
  for (const key of ['includeDirs', 'excludeDirs', 'assetDirs']) {
    const value = config[key] ?? [];
    if (!Array.isArray(value)) throw new Error(`${key} 必须是目录数组`);
    result[key] = value.map(relativePath);
  }
  return result;
}

export function shouldPublish(file, data, policy) {
  if (file.split('/').some((part) => part.startsWith('.'))) return false;
  if (policy.excludeDirs.some((dir) => inDir(file, dir))) return false;
  for (const key of ['publish', 'draft', 'private']) {
    if (data[key] !== undefined && typeof data[key] !== 'boolean') throw new Error(`${file}：${key} 需要不带引号的布尔值`);
  }
  if (data.private === true || data.draft === true || data.publish === false) return false;
  return data.publish === true || policy.includeDirs.some((dir) => inDir(file, dir));
}

export function splitMarkdown(raw) {
  const match = raw.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return { data: {}, body: raw };
  const data = parse(match[1]) ?? {};
  if (typeof data !== 'object' || Array.isArray(data)) throw new Error('frontmatter 需要 YAML 对象');
  return { data, body: raw.replace(/^\uFEFF/, '').slice(match[0].length) };
}

const markdownTree = (body) => expandReferences(unified().use(remarkParse).use(remarkGfm).parse(body.replace(/%%[\s\S]*?%%/g, '')));
function rawRelations(note) {
  const targets = []; const media = [];
  const wiki = (value) => {
    for (const match of value.matchAll(/(!?)\[\[([^\]]+)\]\]/g)) {
      const target = match[2].split('|')[0].split('#')[0].trim();
      if (!target) continue;
      if (assetExtensions.has(path.posix.extname(target).toLowerCase())) media.push(target);
      else targets.push(target);
    }
  };
  const tree = markdownTree(note.body);
  visit(tree, (node) => {
    if (node.type === 'text') wiki(node.value);
    if (node.type === 'link' && !/^(https?:|mailto:|#|\/)/i.test(node.url)) targets.push({ relative: node.url });
    if (node.type === 'image' && !/^https?:/i.test(node.url)) media.push(node.url);
  });
  function frontmatter(value) {
    if (typeof value === 'string') wiki(value);
    else if (Array.isArray(value)) value.forEach(frontmatter);
    else if (value && typeof value === 'object') Object.values(value).forEach(frontmatter);
  }
  frontmatter(note.data);
  if (typeof note.data.cover === 'string' && !note.data.cover.includes('[[') && !/^https?:/i.test(note.data.cover)) media.push(note.data.cover);
  return { targets, media };
}

export function loadVault(root, inputPolicy, collectionConfig = {}) {
  const policy = validatePolicy(inputPolicy);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new Error('找不到 Vault 目录，请检查 VAULT_DIR');
  const files = [];
  function walk(dir, prefix = '') {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || ['node_modules', 'dist'].includes(entry.name) || entry.isSymbolicLink()) continue;
      const rel = prefix ? prefix + '/' + entry.name : entry.name;
      if (policy.excludeDirs.some((excluded) => inDir(rel, excluded))) continue;
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(abs, rel);
      else if (entry.isFile()) files.push({ rel, abs });
    }
  }
  walk(root);
  const notes = []; const bases = []; const diagnostics = [];
  const rawAssets = new Map(files.filter((file) => assetExtensions.has(path.extname(file.rel).toLowerCase())).map((file) => [file.rel, file.abs]));
  const snapshotImages=readSnapshotImages(root);
  for(const [alias,image] of snapshotImages)if(!rawAssets.has(alias))rawAssets.set(alias,image.source);
  const slugs = new Set();
  for (const file of files) {
    const ext = path.extname(file.rel).toLowerCase();
    if (!['.md', '.base'].includes(ext)) continue;
    const raw = fs.readFileSync(file.abs, 'utf8');
    if (ext === '.base') {
      if (!shouldPublish(file.rel, {}, policy)) continue;
      const config = parse(raw);
      if (!config || !Array.isArray(config.views)) throw new Error(`${file.rel} 缺少 views 数组`);
      const matchingConfig = Object.entries(collectionConfig).filter(([key]) => path.posix.basename(key) === path.posix.basename(file.rel));
      const custom = collectionConfig[file.rel] ?? (matchingConfig.length === 1 ? matchingConfig[0][1] : {});
      const slug = relativePath(custom.slug || file.rel.slice(0, -5));
      bases.push({ path: file.rel, slug, href: '/collections/' + encodePath(slug) + '/', title: custom.title || path.basename(file.rel, '.base'), description: custom.description || '由 Obsidian Bases 定义的集合视图。', config, ...custom });
      continue;
    }
    const { data, body } = splitMarkdown(raw);
    if (!shouldPublish(file.rel, data, policy)) continue;
    const tree = markdownTree(body); const headings = []; const slugger = new GithubSlugger();
    visit(tree, 'heading', (node) => { const text = textOf(node); headings.push({ depth: node.depth, text, id: slugger.slug(text) }); });
    const basename = path.basename(file.rel, '.md');
    const title = typeof data.title === 'string' && data.title.trim() ? data.title : headings.find((h) => h.depth === 1)?.text || basename;
    const id = createHash('sha256').update(file.rel).digest('hex').slice(0,16);
    const slug = relativePath(data.slug || basename);
    if (data.slug && slugs.has(slug)) throw new Error(`公开 URL 重复：${slug}`);
    if (data.slug) slugs.add(slug);
    const calendar = calendarPeriod(file.rel,data);
    const tags = [...new Set([...array(data.tags).map((v) => String(v).replace(/^#/, ''))])];
    const plainParts = [];
    visit(tree, 'text', (node) => plainParts.push(node.value));
    const plain = plainParts.join(' ').replace(/!?\[\[[^\]]+\]\]/g, '').replace(/\s+/g, ' ').trim();
    notes.push({
      id, path: file.rel, slug, href: '/notes/' + encodePath(slug) + '/', title, data, body, tags, calendar,
      aliases: array(data.aliases).map(String), kind: String(data.type || data.kind || calendar?.kind || 'note'),
      summary: String(data.description || plain.slice(0, 140)), headings,
      readingMinutes: Math.max(1, Math.ceil((body.match(/[\u3400-\u9fff]/g)?.length || body.length / 5) / 380)),
      file: { name: basename, basename, path: file.rel, folder: path.posix.dirname(file.rel) === '.' ? '' : path.posix.dirname(file.rel), ext: 'md', size: Buffer.byteLength(raw), tags },
      links: [], backlinks: [],
    });
  }
  const defaultCounts = new Map();
  for(const note of notes)if(!note.data.slug)defaultCounts.set(note.slug,(defaultCounts.get(note.slug)||0)+1);
  for(const note of notes)if(!note.data.slug){
    if(defaultCounts.get(note.slug)>1 || slugs.has(note.slug))note.slug += '--'+note.id.slice(0,8);
    if(slugs.has(note.slug))throw new Error(`公开 URL 重复：${note.slug}`);
    slugs.add(note.slug);note.href='/notes/'+encodePath(note.slug)+'/';
  }
  const byPath = new Map(notes.map((note) => [note.path.replace(/\.md$/i, ''), note]));
  const byLegacyPath = new Map(notes.filter(note=>note.data.legacy_path).map(note=>[note.data.legacy_path,note]));
  const byBasename = new Map(); const byAlias = new Map();
  for (const note of notes) {
    const key = note.file.basename;
    byBasename.set(key, [...(byBasename.get(key) ?? []), note]);
    for (const alias of note.aliases) byAlias.set(alias, [...(byAlias.get(alias) ?? []), note]);
  }
  const cleanTarget = (raw) => { try { return decodeURIComponent(raw).replace(/\\/g, '/').replace(/^\.\//, ''); } catch { return raw; } };
  function resolveNote(raw, from) {
    const target = cleanTarget(raw).split('|')[0]; const hashIndex = target.indexOf('#');
    const main = (hashIndex >= 0 ? target.slice(0, hashIndex) : target).replace(/\.md$/i, '');
    const heading = hashIndex >= 0 ? target.slice(hashIndex + 1) : '';
    let note;
    if (!main) note = from;
    else {
      note = byPath.get(main) || byLegacyPath.get(main) || byPath.get(path.posix.normalize(path.posix.join(from?.file.folder || '', main)));
      if (!note) {
        const candidates = byBasename.get(main) || byAlias.get(main) || [];
        if (candidates.length === 1) note = candidates[0];
        else if (candidates.length > 1) {
          const same = candidates.filter((n) => n.file.folder === from?.file.folder);
          if (same.length === 1) note = same[0];
          else diagnostics.push({ kind: 'ambiguous-link', source: from?.path });
        }
      }
    }
    if (!note) return null;
    const anchor = heading ? (heading.startsWith('^') ? 'block-' + heading.slice(1) : note.headings.find((h) => h.text === heading || h.id === heading)?.id) : '';
    return { note, href: note.href + (anchor ? '#' + encodeURIComponent(anchor) : ''), heading };
  }
  function resolveMarkdownNote(raw, from) {
    const cleaned = cleanTarget(raw);
    const joined = path.posix.normalize(path.posix.join(from.file.folder, cleaned));
    return resolveNote(joined, from);
  }
  const assetUse = new Set();
  function assetPath(raw, from) {
    if (typeof raw !== 'string') return null;
    const cleaned = cleanTarget(raw.replace(/^!?(?:\[\[)/, '').replace(/\]\]$/, '').split('|')[0].split('#')[0]);
    const candidates = [path.posix.normalize(path.posix.join(from?.file.folder || '', cleaned)), cleaned];
    let hit = candidates.find((c) => rawAssets.has(c));
    if (!hit) {
      const sameName = [...rawAssets.keys()].filter((c) => path.posix.basename(c) === cleaned);
      if (sameName.length === 1) hit = sameName[0];
    }
    if (!hit || hit.split('/').some((s) => s.startsWith('.')) || policy.excludeDirs.some((dir) => inDir(hit, dir))) return null;
    if (![...policy.includeDirs, ...policy.assetDirs].some((dir) => inDir(hit, dir))) return null;
    return hit;
  }
  for (const note of notes) {
    const refs = rawRelations(note);
    for (const target of refs.targets) {
      const resolved = typeof target === 'string' ? resolveNote(target, note) : resolveMarkdownNote(target.relative, note);
      if (resolved && resolved.note !== note && !note.links.includes(resolved.note.path)) {
        note.links.push(resolved.note.path); resolved.note.backlinks.push(note.path);
      }
    }
    for (const target of refs.media) { const asset = assetPath(target, note); if (asset) assetUse.add(asset); }
  }
  const assets=[...assetUse].map(rel=>({path:rel,source:rawAssets.get(rel),...(snapshotImages.has(rel)?{image:snapshotImages.get(rel)}:{})}));
  const images=preparedImages(root,assets);
  function resolveAsset(raw, from) {
    if (typeof raw === 'string' && /^https?:\/\//i.test(raw)) return raw;
    const rel = assetPath(raw, from);
    return rel && assetUse.has(rel) ? images.has(rel)?fullImageUrl(images.get(rel)):'/_vault/' + encodePath(rel) : null;
  }
  function resolveImage(raw,from,options={}) {
    const src=resolveAsset(raw,from);if(!src)return null;
    const rel=assetPath(raw,from);
    return images.has(rel)?imageSource(images.get(rel),options.kind):{src};
  }
  // Summaries use public link identities too, including ordinary Markdown links.
  for (const note of notes) {
    function plain(node) {
      if (['code','inlineCode','html','image'].includes(node.type)) return '';
      if (node.type === 'text') return node.value.replace(/!?\[\[([^\]]+)\]\]/g, (_,raw) => resolveNote(raw.split('|')[0],note)?.note.title || '关联笔记');
      if (node.type === 'link' && !/^(https?:|mailto:|#)/i.test(node.url) && !resolveMarkdownNote(node.url,note)) return '关联笔记';
      return (node.children || []).map(plain).join(' ');
    }
    note.summary = String(note.data.description || plain(markdownTree(note.body)).replace(/\s+/g,' ').trim().slice(0,140)).replace(/!?\[\[[^\]]+\]\]/g,'关联笔记');
  }
  const byFile = new Map(notes.map((note) => [note.path, note]));
  if (new Set(bases.map((base) => base.slug)).size !== bases.length) throw new Error('集合 URL 重复，请在 site.config.mjs 中设置不同 slug');
  return { root, notes, bases, byFile, diagnostics, resolveNote, resolveMarkdownNote, resolveAsset, resolveImage, assets };
}

let cached;
export function getVault() {
  if (cached && process.env.NODE_ENV === 'production') return cached;
  let policy;
  try { policy = JSON.parse(fs.readFileSync(site.policyFile, 'utf8')); }
  catch { throw new Error('找不到有效的发布配置，请检查 PUBLISH_POLICY'); }
  cached = loadVault(site.vaultDir, policy, site.collections);
  return cached;
}

export async function prepareAssets({upload=true}={}) {
  cached = undefined;
  const vault = getVault(); const target = path.join(site.root, 'public', '_vault');
  const stage=fs.mkdtempSync(path.join(site.root,'public','.vault-build-'));
  try {
    let ossStats;
    const beforeCopy=upload && process.env.OSS_UPLOAD!=='0' && fs.existsSync(path.join(site.root,'oss.json'))
      ? async images=>{if(images.size)ossStats=await syncOssImages(images,{referer:site.url});}
      : undefined;
    const {images,stats}=await writeMediaAssets(vault.assets,stage,{beforeCopy});
    fs.rmSync(target,{force:true,recursive:true});fs.renameSync(stage,target);
    savePreparedImages(vault.root,vault.assets,images);
    cached=undefined;
    return Object.assign(getVault(),{imageStats:stats,ossStats});
  }finally{if(fs.existsSync(stage))fs.rmSync(stage,{force:true,recursive:true});}
}
