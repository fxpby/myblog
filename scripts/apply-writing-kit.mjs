import fs from 'node:fs';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { site } from '../site.config.mjs';

const kit=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../vault-kit');
const root=fs.realpathSync(site.vaultDir);
if(!fs.existsSync(path.join(root,'.obsidian')))throw new Error('VAULT_DIR 必须指向完整 Obsidian Vault，不能是公开快照');
const files=new Map();
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
const json=value=>JSON.stringify(value,null,2)+'\n';
const hash=value=>createHash('sha256').update(value).digest('hex');
for(const name of fs.readdirSync(path.join(kit,'templates'))){
  if(name.endsWith('.md'))files.set('x/Templates/'+name,fs.readFileSync(path.join(kit,'templates',name),'utf8'));
}
files.set('写作指南.md',fs.readFileSync(path.join(kit,'写作指南.md'),'utf8'));
const shortcuts=[
  '- [[写作指南|写作与发布指南]]',
  '- 模板：[[x/Templates/TEMPLATE-Status|动态]] · [[x/Templates/TEMPLATE-Essay|随笔]] · [[x/Templates/TEMPLATE-Daily|日记]] · [[x/Templates/TEMPLATE-Monthly|月报]] · [[x/Templates/TEMPLATE-Yearly|年报]]',
].join('\n');
let home=read('Home.md');
if(!home.includes('[[写作指南|写作与发布指南]]')){
  home=home.includes('## 写作与记录\n')?home.replace('## 写作与记录\n','## 写作与记录\n'+shortcuts+'\n'):home+'\n## 写作与记录\n'+shortcuts+'\n';
}
files.set('Home.md',home);
let readme=read('README.md');
readme=readme.replace('x/Templates 中已有模板按需引用，Templater 语法需自行启用对应插件。','动态、随笔、日记、月报和年报模板使用 Obsidian 核心插件；其余旧模板若含 Templater 语法，需另行启用对应插件。');
if(!readme.includes('[[写作指南]]'))readme+='\n## 开始写作\n\n请先阅读 [[写作指南]]。核心 Templates 已指向 x/Templates；每日笔记自动使用 TEMPLATE-Daily。其他类型在对应目录建文件后，通过命令面板插入模板。\n';
files.set('README.md',readme);
const plugins=JSON.parse(read('.obsidian/core-plugins.json'));
for(const name of ['command-palette','templates','daily-notes']){
  if(Array.isArray(plugins)){if(!plugins.includes(name))plugins.push(name);}
  else plugins[name]=true;
}
files.set('.obsidian/core-plugins.json',json(plugins));
const templates=JSON.parse(read('.obsidian/templates.json'));templates.folder='x/Templates';
files.set('.obsidian/templates.json',json(templates));
const daily=JSON.parse(read('.obsidian/daily-notes.json'));
Object.assign(daily,{folder:'Calendar/Daily',format:'YYYY-MM-DD',template:'x/Templates/TEMPLATE-Daily'});
files.set('.obsidian/daily-notes.json',json(daily));
const types=JSON.parse(read('.obsidian/types.json'));
Object.assign(types.types,{kind:'text',time:'text',period:'text',publish:'checkbox',slug:'text',description:'text',title:'text'});
files.set('.obsidian/types.json',json(types));

const changes=[];
for(const [rel,after] of files){
  const file=path.join(root,rel);
  // Do not write through a symlink inside the Vault.
  for(let current=file;current!==root;current=path.dirname(current)){
    if(fs.existsSync(current) && fs.lstatSync(current).isSymbolicLink())throw new Error(`拒绝写入符号链接：${rel}`);
  }
  const before=fs.existsSync(file)?fs.readFileSync(file,'utf8'):null;
  if(before!==after)changes.push({rel,before,after});
}
console.log(`Vault: ${root}`);
console.log(changes.map(change=>`${change.before===null?'新增':'更新'} ${change.rel}`).join('\n') || '写作模板已是最新，无需修改。');
if(!process.argv.includes('--apply')){
  console.log('当前为预览；传入 --apply 后会先备份旧文件，再应用上述改动。');
}else if(changes.length){
  const backup=path.join(root,'_Migration/template-backups','writing-kit-'+randomUUID().slice(0,8));
  fs.mkdirSync(backup,{recursive:true});
  for(const change of changes){
    if(change.before!==null){
      const destination=path.join(backup,change.rel);
      fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,change.before);
    }
  }
  fs.writeFileSync(path.join(backup,'manifest.json'),json(changes.map(change=>({file:change.rel,before:change.before===null?null:hash(change.before),after:hash(change.after)}))));
  // Check for concurrent Obsidian saves before writing any target file.
  for(const change of changes){
    const file=path.join(root,change.rel);const current=fs.existsSync(file)?fs.readFileSync(file,'utf8'):null;
    if(current!==change.before)throw new Error(`文件在准备期间发生变化，请重新预览：${change.rel}`);
  }
  for(const change of changes){
    const file=path.join(root,change.rel);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,change.after);
  }
  console.log(`已应用 ${changes.length} 个文件；原文件备份：${backup}`);
}
