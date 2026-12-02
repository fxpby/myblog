import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { loadVault } from '../src/lib/vault.mjs';
import { publicMarkdown, publicProperties } from './export-content.mjs';
import { site } from '../site.config.mjs';

// Compare the published view, accounting for the exporter's link sanitization.
export function checkContent(sourceRoot, snapshotRoot, policy, collections = {}) {
  assert.notEqual(fs.realpathSync(sourceRoot), fs.realpathSync(snapshotRoot), '需要将独立 Vault 与 content/ 比较');
  const source = loadVault(sourceRoot, policy, collections);
  const snapshot = loadVault(snapshotRoot, policy, collections);
  const sourcePaths = new Set(source.notes.map((note) => note.path));
  const snapshotPaths = new Set(snapshot.notes.map((note) => note.path));
  const missing = [...sourcePaths].filter((file) => !snapshotPaths.has(file));
  const stale = [...snapshotPaths].filter((file) => !sourcePaths.has(file));
  if (missing.length || stale.length) throw new Error(`公开笔记清单不同，请重新导出：快照缺少 ${missing.length} 篇、多出 ${stale.length} 篇。`);
  for (const note of source.notes) {
    const exported = snapshot.byFile.get(note.path);
    assert.deepEqual(exported.data, publicProperties(note, source), `${note.path}：属性未同步`);
    assert.equal(exported.body, publicMarkdown(note.body, note, source), `${note.path}：正文未同步`);
  }
  assert.deepEqual(snapshot.bases.map((base) => base.path).sort(), source.bases.map((base) => base.path).sort(), 'Bases 清单未同步');
  for (const base of source.bases) {
    assert.equal(fs.readFileSync(path.join(snapshotRoot, base.path), 'utf8'), fs.readFileSync(path.join(sourceRoot, base.path), 'utf8'), `${base.path}：Base 配置未同步`);
  }
  return {
    notes: snapshot.notes.length,
    kitchen: snapshot.notes.filter((note) => ['meal', 'drink'].includes(note.kind)).length,
    created: snapshot.notes.filter((note) => note.data.created).length,
    bases: snapshot.bases.length,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const policy = JSON.parse(fs.readFileSync(site.policyFile, 'utf8'));
  console.log('公开快照与 Vault 一致：', checkContent(site.vaultDir, path.join(site.root, 'content'), policy, site.collections));
}
