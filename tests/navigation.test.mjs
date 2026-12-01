import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadVault } from '../src/lib/vault.mjs';
import { buildKnowledge,readingContext,calendarPeriod,journalEntries } from '../src/lib/navigation.mjs';
import { recordDate } from '../src/lib/utils.mjs';
const vault=loadVault(path.resolve('tests/fixtures/vault'),JSON.parse(fs.readFileSync('tests/fixtures/publish.config.json','utf8')));

test('separate Obsidian date and time order same-day statuses while retaining old timestamps',()=>{
  const early={kind:'status',title:'A',data:{date:'2026-11-30',time:'08:20'},calendar:null};
  const late={kind:'status',title:'Z',data:{date:'2026-11-30',time:'21:45:30'},calendar:null};
  assert.equal(recordDate(early),'2026-11-30T08:20:00+08:00');
  assert.deepEqual(journalEntries({notes:[early,late]}).map(entry=>entry.note.title),['Z','A']);
  assert.equal(recordDate({...late,data:{date:'2026-11-30T22:00:00+08:00',time:'01:00'}}),'2026-11-30T22:00:00+08:00');
  assert.equal(recordDate({...late,data:{date:'2026-11-30',time:'25:00'}}),'2026-11-30');
  assert.equal(recordDate({...late,kind:'daily'}),'2026-11-30');
});

test('knowledge folder pages have scoped hierarchies, recursive totals, intros and natural sequence',()=>{
  const topic=buildKnowledge(vault).find((topic)=>topic.slug==='programming');
  assert.equal(topic.root.totalNotes,3);
  assert.deepEqual(topic.root.children.map((folder)=>folder.title),['浏览器']);
  const folder=topic.folders.get('browser');
  assert.equal(folder.href,'/knowledge/programming/browser/');
  assert.equal(folder.intro.title,'浏览器专栏导览');
  assert.deepEqual(folder.notes.map((note)=>note.file.basename),['00-浏览器导览','01-事件循环','02-任务队列']);
});
test('several physical roots can form one website topic while unrelated records stay out',()=>{
  const topic=buildKnowledge(vault,[{slug:'combined',title:'联合主题',roots:['Knowledge/开始使用','Knowledge/编程','Efforts'],kinds:['note']}])[0];
  assert.equal(topic.notes.some((note)=>note.kind==='meal'),false);
  assert.ok(topic.notes.some((note)=>note.path.startsWith('Knowledge/编程/')));
  assert.ok(topic.notes.some((note)=>note.path.startsWith('Knowledge/开始使用/')));
  assert.equal([...topic.folders.keys()].some((key)=>key.startsWith('Knowledge/')),false);
});
test('topic attributes provide another entry without relocating a note, and directory matches are exact',()=>{
  const source=vault.notes.find((note)=>note.kind==='note');
  const note={...source,path:'Elsewhere/a.md',data:{...source.data,topics:['programming']}};
  const topic=buildKnowledge({notes:[note]})[0];
  assert.equal(topic.notes.length,1);assert.equal(topic.root.notes[0],note);
  const wrong={...source,path:'Knowledge/编程备份/a.md',data:{}};
  assert.equal(buildKnowledge({notes:[wrong]})[0].notes.length,0);
});
test('reading contexts hide organizational ancestors and keep meals separate from knowledge trees',()=>{
  const note=vault.notes.find((note)=>note.title==='事件循环（演示）');
  const context=readingContext(note,vault);
  assert.deepEqual(context.crumbs.map((crumb)=>crumb.title),['知识库','编程','浏览器']);
  assert.equal(context.notes.every((item)=>item.path.startsWith('Knowledge/编程/')),true);
  const meal=readingContext(vault.notes.find((note)=>note.kind==='meal'),vault);
  assert.equal(meal.topic,null);assert.equal(meal.notes.length,3);assert.equal(meal.crumbs[0].title,'两人食堂');
});
test('public URLs and preview identities do not mirror physical Vault folders',()=>{
  for(const note of vault.notes){
    if(!note.data.slug)assert.equal(note.slug.includes('/'),false);
    assert.match(note.id,/^[a-f0-9]{16}$/);
    assert.equal(note.id.includes('Calendar'),false);
  }
});
test('Calendar periods remain daily/monthly/yearly, without inventing days for reviews',()=>{
  assert.deepEqual(calendarPeriod('Calendar/Daily/2024-02-29.md'),{kind:'daily',period:'2024-02-29'});
  assert.equal(calendarPeriod('Calendar/Daily/2026-02-29.md'),null);
  assert.equal(calendarPeriod('Calendar/Monthly/2026-13.md'),null);
  const entries=journalEntries(vault);
  assert.equal(entries.find((item)=>item.note.kind==='monthly').label,'2026 年 11 月');
  assert.equal(entries.find((item)=>item.note.kind==='yearly').label,'2025 年');
  assert.equal(entries.find((item)=>item.note.kind==='monthly').period,'2026-11');
});
test('Calendar does not opt into publication merely because its path or date is recognized',()=>{
  assert.equal(vault.notes.filter((note)=>note.calendar).length,3);
  assert.equal(vault.notes.some((note)=>note.path==='Calendar/Daily/2026-11-28.md'),false);
  assert.equal(journalEntries(vault).some((item)=>item.note.body.includes('CALENDAR_PRIVATE_SENTINEL')),false);
});
