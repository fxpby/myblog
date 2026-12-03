import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { parse } from 'parse5';
import { getVault } from '../src/lib/vault.mjs';
import { readingPager } from '../src/lib/reading-navigation.mjs';
import { site } from '../site.config.mjs';
import { withBase, withoutBase } from '../src/lib/paths.mjs';
const root=path.resolve('dist');
const files=[];
function walk(dir){ for(const item of fs.readdirSync(dir,{withFileTypes:true})){ const file=path.join(dir,item.name);if(item.isDirectory())walk(file);else files.push(file); } }
assert.ok(fs.existsSync(root),'请先运行 npm run build');walk(root);
const html=files.filter((file)=>file.endsWith('.html'));
const errors=[];
for(const file of html){
  const source=fs.readFileSync(file,'utf8');
  const elements=[...source.matchAll(/<(?:a|img|script|link|source|video|audio|iframe)\b[^>]*>/g)].map(match=>match[0]).join('\n');
  for(const match of elements.matchAll(/(?:href|src)="([^"]+)"/g)){
    const value=match[1].replaceAll('&amp;','&');if(!value.startsWith('/')||value.startsWith('//'))continue;
    const url=new URL(value,'http://localhost');
    let destination;
    const localPath=withoutBase(url.pathname,site.base);
    if(site.base!=='/' && localPath===url.pathname){errors.push(`${path.relative(root,file)}: URL outside BASE_PATH ${value}`);continue;}
    try{destination=path.join(root,decodeURIComponent(localPath));}catch{errors.push(`${file}: invalid URL`);continue;}
    if(fs.existsSync(destination)&&fs.statSync(destination).isDirectory())destination=path.join(destination,'index.html');
    if(!fs.existsSync(destination)){errors.push(`${path.relative(root,file)}: ${value}`);continue;}
    if(url.hash&&destination.endsWith('.html')){
      const id=decodeURIComponent(url.hash.slice(1));const text=fs.readFileSync(destination,'utf8');
      if(!text.includes(`id="${id}"`))errors.push(`${path.relative(root,file)}: missing anchor ${value}`);
    }
  }
  assert.equal(source.includes('PRIVATE_SENTINEL_DO_NOT_EXPORT_87341'),false);
  assert.equal(source.includes('OPT_OUT_SENTINEL_DO_NOT_EXPORT_87341'),false);
  assert.equal(source.includes('只有本地知道'),false);
  assert.equal(source.includes('CALENDAR_PRIVATE_SENTINEL_58492'),false);
  for(const match of source.matchAll(/data-note-preview="([^"]+)"/g))assert.match(match[1],/^[a-f0-9]{16}$/,'预览身份不应携带源路径');
}
assert.deepEqual(errors,[],'生成页面存在失效内部链接');
const search=JSON.parse(fs.readFileSync(path.join(root,'search.json'),'utf8'));
assert.equal(search.length,getVault().notes.length);
assert.equal(JSON.stringify(search).includes('只有本地知道'),false);
assert.ok(search.every((record)=>record.id && !Object.hasOwn(record,'path')));
assert.deepEqual(search.map(record=>record.href).sort(),getVault().notes.map(note=>withBase(note.href,site.base)).sort(),'搜索结果必须使用当前部署路径');
const guide=getVault().notes.find((note)=>note.title==='浏览器专栏导览');
if(guide){
  const file=path.join(root,decodeURIComponent(guide.href),'index.html');
  const source=fs.readFileSync(file,'utf8');
  for(const kind of ['in','out','both'])assert.ok(source.includes(`lg-node is-${kind}`),`图谱缺少 ${kind} 关系`);
  assert.ok(source.includes('stroke-dasharray="3 3"'));
  assert.ok(source.includes('data-lg-caption'));
  assert.ok(source.includes('data-lg-title="任务队列（演示）"'));
}
assert.ok(fs.existsSync(path.join(root,'pagefind','pagefind.js')));
const vault=getVault();
for(const note of vault.notes){
  const source=fs.readFileSync(path.join(root,decodeURIComponent(note.href),'index.html'),'utf8');
  const links=[];let pagerIgnored=false;
  function visit(node,inPager=false){
    const attrs=Object.fromEntries((node.attrs||[]).map(attr=>[attr.name,attr.value]));
    const currentPager=inPager || Object.hasOwn(attrs,'data-reading-pager');
    if(Object.hasOwn(attrs,'data-reading-pager'))pagerIgnored=Object.hasOwn(attrs,'data-pagefind-ignore');
    if(currentPager && node.tagName==='a')links.push({rel:attrs.rel,href:attrs.href});
    for(const child of node.childNodes||[])visit(child,currentPager);
  }
  visit(parse(source));
  const pager=readingPager(note,vault);
  const expected=[['prev',pager.previous],['next',pager.next]].filter(([,target])=>target).map(([rel,target])=>({rel,href:withBase(target.href,site.base)}));
  assert.deepEqual(links,expected,`${note.path}：上一篇/下一篇与公开专栏顺序不一致`);
  if(expected.length)assert.ok(pagerIgnored,'相邻文章标题不应进入当前文章的搜索正文');
}
console.log(`Output checked: ${html.length} HTML pages, ${search.length} public search records, reading navigation, internal links and privacy sentinels passed.`);
