import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { site } from '../site.config.mjs';
import { kitchen } from '../kitchen.config.mjs';

const root=fs.realpathSync(site.vaultDir);
if(!fs.existsSync(path.join(root,'.obsidian')))throw new Error('VAULT_DIR 必须指向完整 Vault');
const kit=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../vault-kit');
const oldName='两人食堂';
const oldBase=`Atlas/Bases/${oldName}.base`;
const moves=[
  [`Efforts/Areas/${oldName}`,kitchen.root],
  [`x/Attachments/${oldName}`,`x/Attachments/${kitchen.title}`],
].filter(([from])=>fs.existsSync(path.join(root,from)));
for(const [from,to] of moves)if(fs.existsSync(path.join(root,to)))throw new Error(`新旧目录同时存在，先核对内容：${from} / ${to}`);
const files=new Map([
  [kitchen.basePath,fs.readFileSync(path.join(kit,'bases',kitchen.title+'.base'),'utf8')],
  [kitchen.root+'/食堂指南.md',fs.readFileSync(path.join(kit,'食堂指南.md'),'utf8')],
  ...['餐食','饮品'].map(type=>[`x/Templates/TEMPLATE-${type}档案.md`,fs.readFileSync(path.join(kit,'templates',`TEMPLATE-${type}档案.md`),'utf8')]),
]);
for(const rel of ['Home.md','README.md','写作指南.md']){
  const file=path.join(root,rel);
  if(!fs.existsSync(file))continue;
  let content=fs.readFileSync(file,'utf8').replaceAll(oldName,kitchen.title).replaceAll('二人食堂',kitchen.title);
  const link=`[[${kitchen.root}/食堂指南|食堂使用指南]]`;
  if(rel==='Home.md' && !content.includes(link))content=content.replace('## 集合\n','## 集合\n- '+link+'\n');
  if(rel==='README.md' && !content.includes(link))content+='\n## 简单食堂\n\n'+link+'：餐食与饮品的目录、属性、照片和发布方法。\n';
  files.set(rel,content);
}
const typesFile='.obsidian/types.json';
const types=JSON.parse(fs.readFileSync(path.join(root,typesFile),'utf8'));
for(const key of ['honey_vote','me_vote','maker','meal_type','recipe_categories'])delete types.types[key];
Object.assign(types.types,{favorite:'checkbox',servings:'number',duration:'number',recipe_status:'text',categories:'multitext'});
files.set(typesFile,JSON.stringify(types,null,2)+'\n');

// Preserve any existing records while updating their links after the directory move.
for(const [from,to] of moves){
  function walk(dir){
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
      const abs=path.join(dir,entry.name);
      if(entry.isSymbolicLink())throw new Error('迁移目录中包含符号链接，请先核对');
      if(entry.isDirectory())walk(abs);
      else if(entry.name.endsWith('.md')){
        const rel=path.relative(path.join(root,from),abs);
        files.set(path.join(to,rel),fs.readFileSync(abs,'utf8').replaceAll(oldName,kitchen.title));
      }
    }
  }
  walk(path.join(root,from));
}
const changes=[...files].map(([rel,after])=>{
  let original=path.join(root,rel);
  const move=moves.find(([,to])=>rel.startsWith(to+'/'));
  if(move)original=path.join(root,move[0],rel.slice(move[1].length+1));
  const before=fs.existsSync(original)?fs.readFileSync(original,'utf8'):null;
  return {rel,original,before,after};
}).filter(change=>change.before!==change.after);
const removeOld=fs.existsSync(path.join(root,oldBase));
console.log(`Vault: ${root}`);
for(const [from,to] of moves)console.log(`迁移目录 ${from} → ${to}`);
for(const change of changes)console.log(`${change.before===null?'新增':'更新'} ${change.rel}`);
if(removeOld)console.log(`替换旧 Base ${oldBase}`);
if(!process.argv.includes('--apply')){
  console.log('当前为预览；--apply 会先备份，再应用改动。');
}else if(changes.length || moves.length || removeOld){
  // Reject writes through any Vault-internal symlink before creating the backup.
  for(const rel of [...files.keys(),...moves.flat(),oldBase,'_Migration/kitchen-backups']){
    for(let current=path.join(root,rel);current!==root;current=path.dirname(current)){
      try{if(fs.lstatSync(current).isSymbolicLink())throw new Error(`拒绝写入符号链接：${rel}`);}
      catch(error){if(error.code!=='ENOENT')throw error;}
    }
  }
  const backup=path.join(root,'_Migration/kitchen-backups','simple-kitchen-'+randomUUID().slice(0,8));
  fs.mkdirSync(backup,{recursive:true});
  for(const change of changes){
    if(change.before===null)continue;
    const target=path.join(backup,path.relative(root,change.original));
    fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,change.before);
  }
  if(removeOld){const target=path.join(backup,oldBase);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(root,oldBase),target);}
  fs.writeFileSync(path.join(backup,'manifest.json'),JSON.stringify({moves,files:changes.map(change=>change.rel),removed:removeOld?[oldBase]:[]},null,2));
  for(const change of changes){
    const current=fs.existsSync(change.original)?fs.readFileSync(change.original,'utf8'):null;
    if(current!==change.before)throw new Error(`文件在准备期间发生变化：${change.rel}`);
  }
  for(const [from,to] of moves){fs.mkdirSync(path.dirname(path.join(root,to)),{recursive:true});fs.renameSync(path.join(root,from),path.join(root,to));}
  for(const change of changes){const file=path.join(root,change.rel);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,change.after);}
  if(removeOld)fs.unlinkSync(path.join(root,oldBase));
  for(const rel of [kitchen.root+'/餐食档案',kitchen.root+'/饮品档案','x/Attachments/'+kitchen.title])fs.mkdirSync(path.join(root,rel),{recursive:true});
  console.log('已完成；原文件备份：'+backup);
}
