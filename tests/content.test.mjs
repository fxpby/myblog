import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { loadVault, validatePolicy, shouldPublish, splitMarkdown, relativePath } from '../src/lib/vault.mjs';
import { queryBase, compileFilter, compileExpression } from '../src/lib/expressions.mjs';
import { renderBase } from '../src/lib/base-view.mjs';
import { renderMarkdown } from '../src/lib/markdown.mjs';
const fixtureRoot = path.resolve('tests/fixtures/vault');
const policy = JSON.parse(fs.readFileSync('tests/fixtures/publish.config.json','utf8'));
const vault = loadVault(fixtureRoot,policy);
const kitchen = vault.bases.find((base) => base.path.endsWith('两人食堂.base'));
const reading = vault.bases.find((base) => base.path.endsWith('Books in progress.base'));

test('the original kitchen Base has seven views with the expected real sample matches', () => {
  assert.deepEqual(kitchen.config.views.map((view) => [view.name,queryBase(kitchen.config,view,vault.notes).length]), [
    ['餐食画廊',3],['时间线',3],['菜谱细分',3],['粉面灵感',1],['汤锅灵感',0],['轻食灵感',1],['待确认',3],
  ]);
  assert.equal(queryBase(kitchen.config,kitchen.config.views[3],vault.notes)[0].data.maker,'Honey');
});
test('multi-property sorting distinguishes the two meals on the same date', () => {
  const result=queryBase(kitchen.config,kitchen.config.views[1],vault.notes);
  assert.deepEqual(result.map((note) => note.data.time),['11:32','11:25','18:10']);
  assert.deepEqual(queryBase(kitchen.config,kitchen.config.views[6],vault.notes).map((note) => note.data.time),['18:10','11:25','11:32']);
});
test('the unchanged reading Base filters by exact source directory, kind and status', () => {
  const result=queryBase(reading.config,reading.config.views[0],vault.notes);
  assert.equal(result.length,2);
  assert.ok(result.every((note) => note.path.startsWith('Atlas/Sources/Books/') && note.data.status==='reading'));
});
test('table order, display names, widths, empty views and missing photographs render honestly', () => {
  const html=renderBase(kitchen,vault);
  for(const text of ['餐食','主厨','看图菜名','min-width:280px','原图未提供','当前视图没有匹配的公开笔记']) assert.ok(html.includes(text));
  assert.equal(html.includes('<img'),false);
});
test('frontmatter links contribute backlinks to the kitchen hub', () => {
  const hub=vault.notes.find((note) => note.file.basename==='🍽️两人食堂');
  assert.equal(hub.backlinks.filter((p) => vault.byFile.get(p).kind==='meal').length,3);
});
test('ordinary Markdown relative links, aliases and heading targets resolve to one public index', () => {
  const welcome=vault.notes.find((note) => note.title==='欢迎来到数字花园');
  const linked=vault.resolveMarkdownNote('./选择性发布.md',welcome);
  assert.equal(linked.note.title,'选择性发布');
  assert.ok(welcome.links.includes(linked.note.path));
  assert.equal(vault.resolveNote('花园指南',linked.note).note.path,welcome.path);
  assert.ok(vault.resolveNote('用 Markdown 组织生活#属性和正文',welcome).href.endsWith('#'+encodeURIComponent('属性和正文')));
});
test('excluded and opted-out notes never enter the public dataset even if requested by a link', () => {
  assert.equal(vault.notes.some((note) => note.path.startsWith('Private/') || note.path.endsWith('尚未公开.md')),false);
  assert.equal(vault.resolveNote('只有本地知道',vault.notes[0]),null);
  assert.equal(JSON.stringify(vault.notes.map((note) => [note.title,note.links,note.backlinks])).includes('PRIVATE_SENTINEL'),false);
});
test('private target labels and paths are not rendered into HTML', async () => {
  const welcome=vault.notes.find((note) => note.title==='欢迎来到数字花园');
  const html=await renderMarkdown(welcome.body,welcome,vault);
  assert.equal(html.includes('只有本地知道'),false);
  assert.ok(html.includes('未公开笔记'));
  assert.ok(html.includes('class="callout'));
  assert.ok(html.includes('class="shiki'));
  assert.ok(html.includes('data-mermaid'));
});
test('a Base embed uses the original collection and supports selecting its view', async () => {
  const hub=vault.notes.find((note) => note.file.basename==='🍽️两人食堂');
  const html=await renderMarkdown(hub.body,hub,vault);
  assert.ok(html.includes('餐食画廊'));
  assert.ok(html.includes('时间线'));
  const selected=await renderMarkdown('![[两人食堂.base#粉面灵感]]',hub,vault);
  assert.match(selected,/aria-selected="true"[^>]*>粉面灵感/);
});
test('filters handle nested or/not, qualified properties, arrays, empty values and booleans', () => {
  const meal=vault.notes.find((note) => note.data.maker==='Honey');
  assert.equal(compileFilter({and:['note.maker == "Honey"',{or:['recipe_categories.contains("汤面")','meal == "晚餐"']},{not:['recipe_status == "已确认"']}]})(meal),true);
  assert.equal(compileExpression('honey_vote.isEmpty() && !false')(meal),true);
  assert.equal(compileExpression('file.inFolder("Efforts/Areas/两人食堂/餐食档案备份")')(meal),false);
});
test('unsupported or executable expressions fail before querying, including an empty dataset', () => {
  for(const expression of ['process.exit()','constructor.constructor("return 1")()','note.__proto__','this.file.name == "x"','formula.foo.contains("x")','kind === "book"']) {
    assert.throws(() => queryBase({filters:expression},{type:'cards'},[]));
  }
  assert.throws(() => queryBase({},{type:'board'},[]));
  assert.throws(() => compileFilter({and:[],or:[]}));
  const html=renderBase({config:{views:[{type:'cards',name:'错误',filters:'unknownFunction()'}]}},vault);
  assert.ok(html.includes('这个视图暂时无法显示'));
  assert.equal(html.includes('collection-card'),false);
});
test('publication is private by default, directory matching is precise, and exclusion wins', () => {
  const p=validatePolicy({includeDirs:['Public'],excludeDirs:['Public/Secret']});
  assert.equal(shouldPublish('Other/n.md',{},p),false);
  assert.equal(shouldPublish('Other/n.md',{publish:true},p),true);
  assert.equal(shouldPublish('Public/n.md',{},p),true);
  assert.equal(shouldPublish('PublicCopy/n.md',{},p),false);
  assert.equal(shouldPublish('Public/Secret/n.md',{publish:true},p),false);
  for(const data of [{publish:false},{private:true,publish:true},{draft:true,publish:true}]) assert.equal(shouldPublish('Public/n.md',data,p),false);
  assert.throws(() => shouldPublish('Public/n.md',{publish:'false'},p));
  assert.throws(() => validatePolicy({excludeDir:['x']}));
  for(const input of ['/etc/data.md','../x.md','C:\\x.md','https://example.com/a']) assert.throws(() => relativePath(input));
});
test('only referenced authorized attachments are exported; symlinks and private images are ignored', () => {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'garden-test-'));
  try {
    fs.mkdirSync(path.join(root,'Public'),{recursive:true}); fs.mkdirSync(path.join(root,'Assets')); fs.mkdirSync(path.join(root,'Private'));
    fs.writeFileSync(path.join(root,'Public','a.md'),'---\ncover: "[[Assets/cover.svg]]"\n---\n# A\n![[Private/photo.svg]]');
    fs.writeFileSync(path.join(root,'Private','secret.md'),'---\npublish: true\n---\n# Private');
    for(const file of ['cover.svg','unused.svg']) fs.writeFileSync(path.join(root,'Assets',file),'<svg/>');
    fs.writeFileSync(path.join(root,'Private','photo.svg'),'<svg/>');
    fs.symlinkSync(path.join(root,'Private','secret.md'),path.join(root,'Public','escape.md'));
    const loaded=loadVault(root,{includeDirs:['Public'],excludeDirs:['Private'],assetDirs:['Assets']});
    assert.equal(loaded.notes.length,1); assert.deepEqual(loaded.assets.map((asset) => asset.path),['Assets/cover.svg']);
    assert.ok(loaded.resolveAsset('[[Assets/cover.svg]]',loaded.notes[0]));
    assert.equal(loaded.resolveAsset('Assets/unused.svg',loaded.notes[0]),null);
    fs.unlinkSync(path.join(root,'Public','a.md'));
    assert.deepEqual(loadVault(root,{includeDirs:['Public'],excludeDirs:['Private'],assetDirs:['Assets']}).assets,[]);
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
});
test('duplicate public slugs fail and ambiguous basename links never choose an arbitrary target', () => {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'garden-test-'));
  try {
    for(const dir of ['A','B','C']) fs.mkdirSync(path.join(root,dir));
    fs.writeFileSync(path.join(root,'A','x.md'),'# First');fs.writeFileSync(path.join(root,'B','x.md'),'# Second');fs.writeFileSync(path.join(root,'C','index.md'),'# Source\n[[x]]');
    const loaded=loadVault(root,{includeDirs:['.']});const source=loaded.notes.find((note) => note.title==='Source');
    assert.equal(loaded.resolveNote('x',source),null);
    assert.equal(source.links.length,0);
    fs.writeFileSync(path.join(root,'A','one.md'),'---\nslug: same\n---\n# One');fs.writeFileSync(path.join(root,'B','two.md'),'---\nslug: same\n---\n# Two');
    assert.throws(() => loadVault(root,{includeDirs:['.']}),/公开 URL 重复/);
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
});
test('HTML in authored Markdown is escaped, while unsafe links never become executable URLs', async () => {
  const note=vault.notes[0];
  const html=await renderMarkdown('<script>alert(1)</script>\n\n[x](javascript:alert(1))',note,vault);
  assert.equal(html.includes('<script>'),false);assert.equal(html.includes('href="javascript:'),false);
});
test('frontmatter parser retains the sample property names, lists and time strings', () => {
  const sample=vault.notes.find((note) => note.kind==='meal');
  assert.equal(typeof sample.data.time,'string');assert.ok(Array.isArray(sample.data.recipe_categories));
  assert.equal(sample.data.recipe_status,'待确认');
  assert.deepEqual(splitMarkdown('# plain'),{data:{},body:'# plain'});
});
test('collection property cells and search attributes do not disclose unpublished link targets', () => {
  const source=vault.notes[0];
  const copy={...source,data:{...source.data,related:'[[只有本地知道]]',custom:'[[只有本地知道]]'}};
  const html=renderBase({config:{views:[{name:'属性',type:'table',order:['file.name','related','custom']}]}},{...vault,notes:[copy]});
  assert.equal(html.includes('只有本地知道'),false);
  assert.ok(html.includes('未公开笔记'));
});
