import path from 'node:path';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeKatex from 'rehype-katex';
import rehypeStringify from 'rehype-stringify';
import { createHighlighter } from 'shiki';
import { escape as e, textOf } from './utils.mjs';
import { renderBase } from './base-view.mjs';
import { expandReferences } from './references.mjs';
import { imageHtml } from './image-html.mjs';

let highlighter;
const langs = ['javascript', 'typescript', 'json', 'bash', 'python', 'css', 'html', 'yaml', 'sql', 'markdown'];
const getHighlighter = () => highlighter ||= createHighlighter({ themes: ['github-light', 'github-dark'], langs });
const rawHtml = (value) => ({ type: 'html', value });

export async function renderMarkdown(body, note, vault, stack = []) {
  if (stack.includes(note.path) || stack.length > 3) return '<p class="embed-limit">嵌入已停止：循环引用或层级超过限制。</p>';
  const chain = [...stack, note.path];
  const parser = unified().use(remarkParse).use(remarkGfm).use(remarkMath);
  const tree = expandReferences(parser.parse(body.replace(/%%[\s\S]*?%%/g, '')));
  let headingIndex = 0;

  async function tokenHtml(token) {
    const embed = token.startsWith('![['); const inner = token.slice(embed ? 3 : 2, -2);
    const separator = inner.indexOf('|'); const raw = (separator < 0 ? inner : inner.slice(0, separator)).trim();
    const label = separator < 0 ? '' : inner.slice(separator + 1).trim();
    if (embed && /\.base(?:#|$)/i.test(raw)) {
      const target = raw.split('#')[0]; const viewName = raw.split('#').slice(1).join('#');
      const base = vault.bases.find((base) => base.path === target || path.posix.basename(base.path) === target);
      return base ? `<div class="embedded-base-heading"><a href="${e(base.href)}">${e(base.title)}</a><span>集合视图</span></div>${renderBase(base, vault, { embedded: true, view: viewName })}` : '<span class="unavailable-link">未公开或未找到的集合</span>';
    }
    if (/\.(png|jpg|jpeg|gif|webp|avif|svg|pdf|mp3|mp4|webm|ogg|wav)(?:#|$)/i.test(raw)) {
      const src = vault.resolveAsset(raw, note);
      if (!src) return '<span class="missing-image"><span>原图未提供，或附件未获准发布</span></span>';
      if (!embed) return `<a class="attachment-link" href="${e(src)}">${e(label || '查看附件')}</a>`;
      if (/\.pdf(?:#|$)/i.test(raw)) return `<a class="attachment-link" href="${e(src)}">查看 PDF 附件</a>`;
      if (/\.(mp3|ogg|wav)$/i.test(raw)) return `<audio controls src="${e(src)}"></audio>`;
      if (/\.(mp4|webm)$/i.test(raw)) return `<video controls src="${e(src)}"></video>`;
      const width = /^\d+(x\d+)?$/.test(label) ? Math.max(20, Math.min(2000, Number(label.split('x')[0]))) : null;
      return imageHtml(raw,note,vault,{className:'vault-image',alt:width?'':label,style:width?`max-width:min(100%,${width}px)`:''});
    }
    const resolved = vault.resolveNote(raw, note);
    if (!resolved) return '<span class="unavailable-link" title="目标未公开或不存在">未公开笔记</span>';
    if (embed) {
      if (resolved.heading) return `<aside class="note-embed"><a href="${e(resolved.href)}">${e(resolved.note.title)} · ${e(resolved.heading)}</a><p>此版本可跳转到标题或块；局部段落嵌入尚未实现。</p></aside>`;
      return `<aside class="note-embed"><a class="embed-title" href="${e(resolved.href)}">${e(resolved.note.title)}</a>${await renderMarkdown(resolved.note.body, resolved.note, vault, chain)}</aside>`;
    }
    return `<a class="wikilink" href="${e(resolved.href)}" data-note-preview="${e(resolved.note.id)}">${e(label || resolved.note.title + (resolved.heading ? ' › ' + resolved.heading : ''))}</a>`;
  }

  async function transform(parent) {
    if (!parent.children) return;
    const result = [];
    for (const child of parent.children) {
      if (child.type === 'html') { result.push({ type: 'text', value: child.value }); continue; }
      if (child.type === 'heading') {
        const heading = note.headings[headingIndex++]; child.data = { hProperties: { id: heading?.id || textOf(child) } };
        if (child.depth === 1 && textOf(child).trim() === note.title.trim()) continue;
      }
      if (child.type === 'code') {
        if (child.lang === 'mermaid') result.push(rawHtml(`<figure class="mermaid-figure"><pre class="mermaid" data-mermaid>${e(child.value)}</pre><figcaption>Mermaid 图示</figcaption></figure>`));
        else if (child.lang === 'base') {
          try {
            const { parse } = await import('yaml');
            result.push(rawHtml(renderBase({ config: parse(child.value), title: '嵌入集合' }, vault, { embedded: true })));
          } catch { result.push(rawHtml('<p class="query-error">嵌入的 Base 配置无效。</p>')); }
        } else {
          const shiki = await getHighlighter(); const aliases = { js: 'javascript', ts: 'typescript', sh: 'bash', yml: 'yaml', md: 'markdown', py: 'python' };
          const lang = aliases[child.lang] || child.lang; const chosen = langs.includes(lang) ? lang : 'text';
          result.push(rawHtml(`<div class="code-wrap"><div class="code-toolbar"><span>${e(child.lang || 'text')}</span><button type="button" data-copy-code>复制</button></div>${shiki.codeToHtml(child.value, { lang: chosen, themes: { light: 'github-light', dark: 'github-dark' } })}</div>`));
        }
        continue;
      }
      if (child.type === 'image') {
        const src = vault.resolveAsset(child.url, note);
        result.push(src ? rawHtml(imageHtml(child.url,note,vault,{className:'vault-image',alt:child.alt || ''})) : rawHtml('<span class="missing-image">原图未提供，或附件未获准发布</span>'));
        continue;
      }
      if (child.type === 'link') {
        if (/^(https?:\/\/|mailto:|#)/i.test(child.url)) { result.push(child); continue; }
        if (child.url.startsWith('/') && !child.url.startsWith('//')) {
          const target = vault.notes.find((candidate) => candidate.href === child.url) || vault.bases.find((candidate) => candidate.href === child.url);
          if (target || ['/', '/notes/', '/knowledge/', '/journal/', '/essays/', '/status/', '/library/books/', '/library/movies/', '/collections/', '/tools/workout-cycle/', '/tools/food-calories/'].includes(child.url)) { result.push(child); continue; }
        }
        const resolved = child.url.startsWith('/') ? vault.resolveNote(child.url.slice(1),note) : vault.resolveMarkdownNote(child.url, note);
        if (!resolved) { result.push(rawHtml('<span class="unavailable-link">未公开笔记</span>')); continue; }
        child.url = resolved.href; child.data = { hProperties: { 'data-note-preview': resolved.note.id } };
      }
      if (child.type === 'text') {
        const regex = /!?\[\[[^\]]+\]\]|==[^=\n]+==/g; let last = 0;
        for (const match of child.value.matchAll(regex)) {
          if (match.index > last) result.push({ type: 'text', value: child.value.slice(last, match.index) });
          result.push(rawHtml(match[0].startsWith('==') ? `<mark>${e(match[0].slice(2, -2))}</mark>` : await tokenHtml(match[0])));
          last = match.index + match[0].length;
        }
        const rest = child.value.slice(last);
        const block = rest.match(/^(.*?)\s+\^([A-Za-z0-9-]+)$/s);
        if (block) { result.push({ type: 'text', value: block[1] }); result.push(rawHtml(`<span id="block-${e(block[2])}"></span>`)); }
        else if (rest) result.push({ type: 'text', value: rest });
        continue;
      }
      if (child.type === 'blockquote' && child.children?.[0]?.children?.[0]?.type === 'text') {
        const first = child.children[0].children[0]; const marker = first.value.match(/^\[!([\w-]+)\]([+-])?\s*([^\n]*)\n?/);
        if (marker) {
          first.value = first.value.slice(marker[0].length);
          child.data = { hName: 'aside', hProperties: { className: ['callout', 'callout-' + marker[1].toLowerCase()] } };
          child.children.unshift({ type: 'paragraph', data: { hProperties: { className: ['callout-title'] } }, children: [{ type: 'text', value: marker[3] || ({ note: '笔记', tip: '提示', warning: '留意', info: '说明' })[marker[1].toLowerCase()] || marker[1] }] });
        }
      }
      await transform(child); result.push(child);
    }
    parent.children = result;
  }
  await transform(tree);
  // A standalone embed is a block, not a <div> nested inside a <p>.
  tree.children = tree.children.flatMap((node) => node.type === 'paragraph' && node.children?.length === 1 && node.children[0].type === 'html' && /^<(?:div|aside|figure)/.test(node.children[0].value) ? node.children : [node]);
  const processor = unified().use(remarkRehype, { allowDangerousHtml: true }).use(rehypeKatex).use(rehypeStringify, { allowDangerousHtml: true });
  const hast = await processor.run(tree);
  return processor.stringify(hast);
}
