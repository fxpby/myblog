import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadVault } from '../src/lib/vault.mjs';
import { exportVault } from '../scripts/export-content.mjs';
import { checkContent } from '../scripts/check-content.mjs';

test('snapshot checks created dates, kitchen properties and bodies after public-link sanitization', async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-content-check-'));
  const source = path.join(temp, 'vault'); const snapshot = path.join(temp, 'snapshot');
  const policy = { includeDirs: [], excludeDirs: [], assetDirs: [] };
  fs.mkdirSync(source);
  const publicFile = 'meal.md';
  fs.writeFileSync(path.join(source, publicFile), '---\npublish: true\nkind: meal\ncreated: "2022-02-26T23:59:37+08:00"\ndate: "2026-10-01"\nfavorite: true\nrelated: "[[Private|Hidden]]"\n---\n新餐食正文 [[Private|Hidden]]');
  fs.writeFileSync(path.join(source, 'Private.md'), '---\npublish: false\n---\nPRIVATE_SYNC_SENTINEL');
  const sync = () => exportVault(loadVault(source, policy), snapshot);
  try {
    await sync();
    assert.deepEqual(checkContent(source, snapshot, policy), { notes: 1, kitchen: 1, created: 1, bases: 0 });
    assert.equal(fs.existsSync(path.join(snapshot, 'Private.md')), false);
    const file = path.join(snapshot, publicFile); const exported = fs.readFileSync(file, 'utf8');
    assert.equal(exported.includes('Hidden'), false);
    fs.writeFileSync(file, exported.replace('2022-02-26T23:59:37+08:00', '2025-01-01T12:00:00+08:00'));
    assert.throws(() => checkContent(source, snapshot, policy), /属性未同步/);
    fs.writeFileSync(file, exported.replace('新餐食正文', '过期正文'));
    assert.throws(() => checkContent(source, snapshot, policy), /正文未同步/);
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
});

test('re-export removes old paths and withdrawn notes, and detects changed Base definitions', async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-content-withdraw-'));
  const source = path.join(temp, 'vault'); const snapshot = path.join(temp, 'snapshot');
  const policy = { includeDirs: ['Kitchen.base'], excludeDirs: [], assetDirs: [] };
  fs.mkdirSync(source);
  fs.writeFileSync(path.join(source, 'old.md'), '---\npublish: true\nslug: stable-meal\n---\n餐食');
  fs.writeFileSync(path.join(source, 'Kitchen.base'), 'views:\n  - type: table\n    name: 全部\n');
  const sync = () => exportVault(loadVault(source, policy), snapshot);
  try {
    await sync();
    fs.renameSync(path.join(source, 'old.md'), path.join(source, 'new.md'));
    assert.throws(() => checkContent(source, snapshot, policy), /公开笔记清单不同/);
    await sync();
    assert.equal(fs.existsSync(path.join(snapshot, 'old.md')), false);
    assert.equal(checkContent(source, snapshot, policy).notes, 1);
    fs.writeFileSync(path.join(source, 'Kitchen.base'), 'views:\n  - type: table\n    name: 餐食\n');
    assert.throws(() => checkContent(source, snapshot, policy), /Base 配置未同步/);
    fs.writeFileSync(path.join(source, 'new.md'), '---\npublish: false\n---\n已撤回');
    await sync();
    assert.equal(checkContent(source, snapshot, policy).notes, 0);
    assert.equal(fs.existsSync(path.join(snapshot, 'new.md')), false);
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
});
