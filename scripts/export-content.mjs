import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { stringify } from 'yaml';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import { visit } from 'unist-util-visit';
import { prepareAssets } from '../src/lib/vault.mjs';
import { writeMediaAssets } from '../src/lib/images.mjs';

const websiteRoutes = new Set(['/', '/notes/', '/knowledge/', '/journal/', '/essays/', '/status/', '/library/books/', '/library/movies/', '/collections/', '/tools/workout-cycle/', '/tools/food-calories/']);
const external = value => /^(https?:|mailto:|#)/i.test(value);

// Only published targets and actually authorized media survive the source snapshot.
export function publicMarkdown(body, note, vault) {
  const edits = [];
  const wiki = value => value.replace(/(!?)\[\[([^\]]+)\]\]/g, (original, embed, raw) => {
    const target = raw.split('|')[0].split('#')[0];
    if (target.endsWith('.base')) return vault.bases.some(base=>base.path===target || path.posix.basename(base.path)===target) ? original : '未公开集合';
    if (vault.resolveNote(raw.split('|')[0], note) || vault.resolveAsset(target, note)) return original;
    return '未公开笔记';
  });
  const tree=unified().use(remarkParse).use(remarkGfm).parse(body);
  const definitions=new Map();
  visit(tree,'definition',node=>definitions.set(node.identifier,node));
  visit(tree,node=>{
    if (!node.position) return;
    if(node.type==='definition'){
      edits.push({start:node.position.start.offset,end:node.position.end.offset,text:''});return;
    }
    if(node.type==='linkReference' || node.type==='imageReference'){
      const definition=definitions.get(node.identifier);
      const url=definition?.url;
      const image=node.type==='imageReference';
      const valid=url && (external(url) || (image?vault.resolveAsset(url,note):websiteRoutes.has(url) || vault.resolveNote(url.replace(/^\//,''),note) || vault.resolveMarkdownNote(url,note)));
      const label=image?(node.alt || ''):body.slice(node.children[0]?.position.start.offset,node.children.at(-1)?.position.end.offset);
      edits.push({start:node.position.start.offset,end:node.position.end.offset,text:valid?`${image?'!':''}[${wiki(label)}](<${url}>)`:'未公开笔记'});
      return;
    }
    if (node.type==='text') {
      const raw=body.slice(node.position.start.offset,node.position.end.offset);
      const result=wiki(raw);
      if(result!==raw)edits.push({start:node.position.start.offset,end:node.position.end.offset,text:result});
    }
    if (node.type==='link' || node.type==='image') {
      if(external(node.url))return;
      const valid=node.type==='image' ? vault.resolveAsset(node.url,note) : websiteRoutes.has(node.url) || vault.resolveNote(node.url.replace(/^\//,''),note) || vault.resolveMarkdownNote(node.url,note) || vault.bases.some(base=>base.href===node.url);
      if(!valid)edits.push({start:node.position.start.offset,end:node.position.end.offset,text:node.type==='image'?'附件未公开':'未公开笔记'});
    }
  });
  // Parent link replacements take precedence over edits inside their label.
  const ordered=edits.sort((a,b)=>a.start-b.start || b.end-a.end);
  const accepted=[];
  for(const edit of ordered)if(!accepted.some(parent=>parent.start<=edit.start && parent.end>=edit.end))accepted.push(edit);
  let result=body;
  for(const edit of accepted.reverse())result=result.slice(0,edit.start)+edit.text+result.slice(edit.end);
  return result;
}

export function publicProperties(note, vault) {
  const clean = (value) => {
    if (typeof value === 'string') return publicMarkdown(value, note, vault);
    if (Array.isArray(value)) return value.map(clean);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, clean(item)]));
    return value;
  };
  return { ...clean(note.data), publish: true };
}

export async function exportVault(vault, destination) {
  const target=path.resolve(destination);
  const source=fs.realpathSync(vault.root);
  if(fs.existsSync(target) && fs.lstatSync(target).isSymbolicLink())throw new Error('导出目录不能是符号链接');
  let parent=target;
  while(!fs.existsSync(parent))parent=path.dirname(parent);
  const canonical=path.join(fs.realpathSync(parent),path.relative(parent,target));
  if(canonical===source || canonical.startsWith(source+path.sep) || source.startsWith(canonical+path.sep))throw new Error('导出目录必须与完整 Vault 分离');
  const stage=fs.mkdtempSync(path.join(path.dirname(target),'.content-export-'));
  const write=(rel,text)=>{const to=path.join(stage,rel);fs.mkdirSync(path.dirname(to),{recursive:true});fs.writeFileSync(to,text);};
  try {
    for(const note of vault.notes)write(note.path,'---\n'+stringify(publicProperties(note,vault))+'---\n'+publicMarkdown(note.body,note,vault));
    for(const base of vault.bases)write(base.path,fs.readFileSync(path.join(vault.root,base.path),'utf8'));
    await writeMediaAssets(vault.assets,stage,{snapshot:true});
    write('README.md','---\npublish: false\n---\n# 公开内容快照\n\n本目录由 npm run export:content 生成，请在独立 Vault 中编辑笔记，再重新导出。\n');
    // A complete replacement also removes withdrawn notes and their old attachments.
    fs.rmSync(target,{recursive:true,force:true});fs.renameSync(stage,target);
  } finally {if(fs.existsSync(stage))fs.rmSync(stage,{recursive:true,force:true});}
  return {notes:vault.notes.length,bases:vault.bases.length,assets:vault.assets.length};
}

if(process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const vault=await prepareAssets();
  const result=await exportVault(vault,path.resolve('content'));
  console.log('公开快照已更新：',result);
}
