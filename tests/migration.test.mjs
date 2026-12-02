import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadVault } from '../src/lib/vault.mjs';
import { renderMarkdown } from '../src/lib/markdown.mjs';
import { exportVault } from '../scripts/export-content.mjs';

test('external source, legacy URLs, publication and clean exports work together',async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'blog-migration-'));
  const root=path.join(temp,'vault');const target=path.join(temp,'export');
  const write=(rel,text)=>{const file=path.join(root,rel);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,text);};
  try {
    write('Atlas/Notes/coding/one.md','---\ntitle: Public\npublish: true\nslug: coding/one\nlegacy_path: coding/one\nrelated: "[[Secret]]"\n---\n[[Other]] [[Secret|Hidden alias]] [secret](../../Secret.md)\n![[Assets/used.svg]] ![[Assets/private.svg]]\n[tool](/tools/workout-cycle/)\n[Secret label][private-ref]\n\n[private-ref]: ./Secret.md');
    write('Atlas/Notes/coding/two.md','---\ntitle: Other\npublish: true\n---\n# Other');
    write('Atlas/Notes/coding/Secret.md','---\ntitle: Secret\npublish: false\n---\nPRIVATE_CONTENT_731');
    write('Assets/used.svg','<svg/>');write('Assets/private.svg','<svg>private</svg>');
    // The unpublished asset is not authorized even when referenced.
    const policy={includeDirs:[],excludeDirs:['Assets/private.svg'],assetDirs:['Assets']};
    const vault=loadVault(root,policy);const note=vault.notes.find(n=>n.title==='Public');
    assert.equal(vault.notes.length,2);
    assert.equal(vault.resolveNote('coding/one',note).note,note);
    const html=await renderMarkdown('[old](/coding/one) [tool](/tools/workout-cycle/)',note,vault);
    assert.match(html,/href="\/notes\/coding\/one\/"/);
    assert.match(html,/href="\/tools\/workout-cycle\/"/);
    const referenceHtml=await renderMarkdown(note.body,note,vault);
    assert.equal(referenceHtml.includes('Secret label'),false);
    await exportVault(vault,target);
    const source=fs.readFileSync(path.join(target,note.path),'utf8');
    for(const secret of ['Secret','Hidden alias','PRIVATE_CONTENT_731','private.svg','private-ref'])assert.equal(source.includes(secret),false);
    assert.equal(fs.existsSync(path.join(target,'Assets/used.svg')),true);
    assert.equal(fs.existsSync(path.join(target,'Assets/private.svg')),false);
    assert.equal(loadVault(target,policy).notes.length,2);
    fs.unlinkSync(path.join(root,note.path));
    await exportVault(loadVault(root,policy),target);
    assert.equal(fs.existsSync(path.join(target,note.path)),false);
    assert.equal(fs.existsSync(path.join(target,'Assets/used.svg')),false);
    await assert.rejects(()=>exportVault(vault,path.join(root,'export')),/分离/);
  } finally {fs.rmSync(temp,{recursive:true,force:true});}
});

test('migration manifest accounts for all old published notes and each converted MDX',()=>{
  const report=JSON.parse(fs.readFileSync('docs/迁移清单.json','utf8'));
  assert.equal(report.notes.length,288);
  assert.equal(new Set(report.notes.map(note=>note.target)).size,288);
  assert.equal(report.mdx.length,3);
  assert.equal(report.deduplicated.length,1);
  const policy=JSON.parse(fs.readFileSync('publish.config.json','utf8'));
  const vault=loadVault(path.resolve('content'),policy);
  // Future deliberate withdrawals must not fail an otherwise valid content build.
  for(const note of vault.notes)assert.equal(note.data.publish,true);
  assert.equal(vault.notes.some(note=>note.data.demo),false);
  assert.equal(vault.notes.some(note=>note.path.startsWith('_Migration/')),false);
});
