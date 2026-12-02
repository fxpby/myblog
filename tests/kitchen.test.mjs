import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadVault, splitMarkdown } from '../src/lib/vault.mjs';
import { queryBase } from '../src/lib/expressions.mjs';
import { renderBase } from '../src/lib/base-view.mjs';
import { readingContext } from '../src/lib/navigation.mjs';
import { kitchenBase, kitchenNotes } from '../src/lib/kitchen.mjs';
import { kitchen } from '../kitchen.config.mjs';
import { primaryNavigation, knowledgeTopics } from '../navigation.config.mjs';
import { exportVault } from '../scripts/export-content.mjs';

test('simple kitchen shares meals and drinks across Base views, navigation, reading and export',async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'simple-kitchen-'));
  const root=path.join(temp,'vault');const output=path.join(temp,'public');
  const write=(rel,text)=>{const file=path.join(root,rel);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,text);};
  const policy={includeDirs:[kitchen.basePath],excludeDirs:['Private'],assetDirs:['x/Attachments']};
  const config={[kitchen.basePath]:{slug:kitchen.slug,title:kitchen.title}};
  try{
    write(kitchen.basePath,fs.readFileSync('vault-kit/bases/简单食堂.base','utf8'));
    write(kitchen.root+'/餐食档案/noodles.md','---\ntitle: Noodles\nkind: meal\npublish: true\ndate: "2026-12-01"\ntime: "12:00"\ncategories: [面食, 快手]\nfavorite: true\nrecipe_status: 已整理\ncover: "[[x/Attachments/简单食堂/cover.svg]]"\n---\nA public meal.');
    write(kitchen.root+'/餐食档案/eggs.md','---\ntitle: Eggs\nkind: meal\npublish: true\ndate: "2026-12-01"\ntime: "09:00"\nrecipe_status: 待整理\n---\nAnother public meal.');
    write(kitchen.root+'/饮品档案/coffee.md','---\ntitle: Coffee\nkind: drink\npublish: true\ndate: "2026-12-01"\ntime: "15:00"\ncategories: [咖啡, 冰饮]\nrecipe_status: 待整理\n---\nA public drink.');
    write(kitchen.root+'/餐食档案/private.md','---\nkind: meal\npublish: false\n---\nKITCHEN_PRIVATE_SENTINEL_1926');
    write('Elsewhere/meal.md','---\nkind: meal\npublish: true\n---\nOutside kitchen.');
    write('Books/unrelated.md','---\nkind: book\npublish: true\ndate: "1999-01-01"\n---\nUnrelated year.');
    write('x/Attachments/简单食堂/cover.svg','<svg xmlns="http://www.w3.org/2000/svg"/>');
    const vault=loadVault(root,policy,config);const base=kitchenBase(vault);
    assert.equal(base.href,'/collections/kitchen/');
    assert.deepEqual(base.config.views.map(view=>[view.name,queryBase(base.config,view,vault.notes).length]),[
      ['全部',3],['餐食',2],['饮品',1],['时间线',3],['常做常喝',1],['待整理',2],
    ]);
    assert.deepEqual(queryBase(base.config,base.config.views[3],vault.notes).map(note=>note.title),['Coffee','Noodles','Eggs']);
    assert.equal(kitchenNotes(vault).length,3);
    const html=renderBase(base,vault);
    assert.ok(html.includes('value="2026"'));
    assert.equal(html.includes('value="1999"'),false);
    assert.ok(html.includes('/_vault/x/Attachments/'));
    for(const text of ['KITCHEN_PRIVATE_SENTINEL_1926','honey_vote','me_vote','主厨','两人食堂','>drink<'])assert.equal(html.includes(text),false);
    const nav=primaryNavigation(vault);
    assert.ok(nav.flatMap(item=>item.items).some(item=>item.label==='简单食堂' && item.href===base.href));
    for(const item of nav.flatMap(item=>item.items).filter(item=>item.href.startsWith('/knowledge/'))){
      assert.ok(knowledgeTopics.some(topic=>item.href===`/knowledge/${topic.slug}/`));
    }
    for(const kind of kitchen.kinds){
      const context=readingContext(vault.notes.find(note=>note.kind===kind),vault);
      assert.equal(context.title,'简单食堂');assert.equal(context.href,base.href);
      assert.equal(context.notes.length,3);
      assert.equal(context.notes.some(note=>note.path.startsWith('Elsewhere/')),false);
    }
    await exportVault(vault,output);
    const exported=loadVault(output,policy,config);
    assert.equal(kitchenNotes(exported).length,3);
    assert.equal(fs.existsSync(path.join(output,kitchen.root,'餐食档案/private.md')),false);
    assert.equal(exported.assets.length,1);
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});

test('meal and drink templates use core variables, single headers and opt-in publication',()=>{
  for(const [type,kind] of [['餐食','meal'],['饮品','drink']]){
    const raw=fs.readFileSync(`vault-kit/templates/TEMPLATE-${type}档案.md`,'utf8');
    assert.equal((raw.match(/^---$/gm)||[]).length,2);
    const vars={'date:YYYY-MM-DD':'2026-12-01','time:HH:mm:ss':'12:30:00','date:YYYYMMDD':'20261201','time:HHmmss':'123000'};
    const rendered=raw.replace(/\{\{([^}]+)\}\}/g,(_,name)=>{assert.ok(name in vars,name);return vars[name];});
    const {data}=splitMarkdown(rendered);
    assert.equal(data.kind,kind);assert.equal(data.publish,false);assert.equal(data.servings,1);
    assert.equal(data.favorite,false);assert.ok(Array.isArray(data.categories));
    assert.equal(data.slug,`${kind}-20261201-123000`);
    for(const text of ['<%','maker','honey_vote','me_vote','meal_type','两人食堂'])assert.equal(raw.includes(text),false);
  }
});
