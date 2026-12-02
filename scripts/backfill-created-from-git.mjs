import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { parse } from 'yaml';
import { site } from '../site.config.mjs';

// Apply reviewed, hash-pinned matches; never infer dates from filenames alone.
const args = process.argv.slice(2);
let apply = false;
let reportPath = path.join(site.root, 'docs/创建日期回填-v1.0.0.json');
while (args.length) {
  const arg = args.shift();
  if (arg === '--apply') apply = true;
  else if (arg === '--report' && args.length && !args[0].startsWith('--')) reportPath = path.resolve(site.root, args.shift());
  else throw new Error('支持 --report <清单路径> 和 --apply；不传 --apply 时只预览');
}
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
if (!/^v\d+\.\d+\.\d+$/.test(report.ref)) throw new Error('清单中的标签名称无效');
const vault = fs.realpathSync(site.vaultDir);
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const creationKeys = ['created', 'created_at', 'createdAt', 'creation_date', 'ctime', '创建时间', '创建日期'];

function vaultPath(relative) {
  if (!relative || path.isAbsolute(relative) || relative.includes('\\') || relative.split('/').some((part) => !part || part === '.' || part === '..')) {
    throw new Error(`无效的 Vault 相对路径：${relative}`);
  }
  let result = vault;
  for (const segment of relative.split('/')) {
    result = path.join(result, segment);
    if (fs.existsSync(result) && fs.lstatSync(result).isSymbolicLink()) throw new Error(`不操作符号链接：${relative}`);
  }
  return result;
}

const pending = [];
const skipped = [];
const targets = new Set();
for (const record of report.records) {
  if (targets.has(record.target)) throw new Error(`重复目标：${record.target}`);
  targets.add(record.target);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+08:00$/.test(record.created) || !Number.isFinite(Date.parse(record.created))) {
    throw new Error(`无效日期：${record.target}`);
  }
  const file = vaultPath(record.target);
  const before = fs.readFileSync(file);
  const raw = before.toString('utf8');
  const frontmatter = raw.match(/^(\uFEFF?---\r?\n)([\s\S]*?)(\r?\n---)(?=\r?\n|$)/);
  if (!frontmatter) throw new Error(`缺少 YAML 属性区：${record.target}`);
  const data = parse(frontmatter[2]);
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(`属性区不是对象：${record.target}`);
  const existing = creationKeys.find((key) => Object.hasOwn(data, key));
  if (existing) {
    skipped.push({ target: record.target, reason: `保留已有 ${existing}` });
    continue;
  }
  if (sha256(before) !== record.beforeSha256) throw new Error(`文件在核对后发生变化，请重新核对：${record.target}`);
  const newline = frontmatter[1].endsWith('\r\n') ? '\r\n' : '\n';
  const insertion = `${newline}created: ${JSON.stringify(record.created)}`;
  const prefix = frontmatter[1] + frontmatter[2];
  const nextRaw = prefix + insertion + raw.slice(prefix.length);
  const nextHeader = nextRaw.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?=\r?\n|$)/);
  assert.deepStrictEqual(parse(nextHeader[1]), { ...data, created: record.created });
  assert.equal(nextRaw.slice(0, prefix.length) + nextRaw.slice(prefix.length + insertion.length), raw);
  pending.push({ relative: record.target, file, before, after: Buffer.from(nextRaw) });
}

// Obsidian uses this registry to display an editable date-and-time property.
const typesFile = vaultPath('.obsidian/types.json');
const typesBefore = fs.readFileSync(typesFile);
const types = JSON.parse(typesBefore.toString('utf8'));
if (!types.types || typeof types.types !== 'object' || Array.isArray(types.types)) throw new Error('Obsidian 属性类型配置无效');
if (types.types.created && types.types.created !== 'datetime') throw new Error('created 已登记为其他属性类型，请先人工核对');
const typesChange = types.types.created !== 'datetime';
const summary = { mode: apply ? 'apply' : 'dry-run', vault, notesToUpdate: pending.length, skipped, registerCreatedDatetime: typesChange };
if (!apply || (!pending.length && !typesChange)) {
  console.log(JSON.stringify(summary, null, 2));
} else {
  const changes = [...pending];
  if (typesChange) {
    types.types.created = 'datetime';
    changes.push({ relative: '.obsidian/types.json', file: typesFile, before: typesBefore, after: Buffer.from(JSON.stringify(types, null, 2) + '\n') });
  }
  // Complete preflight and backups before the first note is changed.
  const backupRelative = `_Migration/created-dates-${report.ref}/${new Date().toISOString().replaceAll(':', '-')}-${randomUUID()}`;
  const backup = vaultPath(backupRelative);
  fs.mkdirSync(backup, { recursive: true });
  for (const change of changes) {
    assert.deepStrictEqual(fs.readFileSync(change.file), change.before, `写入前发生变化：${change.relative}`);
    const destination = path.join(backup, change.relative);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, change.before, { flag: 'wx' });
  }
  fs.copyFileSync(reportPath, path.join(backup, 'provenance.json'), fs.constants.COPYFILE_EXCL);
  fs.writeFileSync(path.join(backup, 'changes.json'), JSON.stringify(changes.map((change) => ({
    target: change.relative, beforeSha256: sha256(change.before), afterSha256: sha256(change.after),
  })), null, 2) + '\n', { flag: 'wx' });
  for (const change of changes) {
    assert.deepStrictEqual(fs.readFileSync(change.file), change.before, `写入时发生变化：${change.relative}`);
    fs.writeFileSync(change.file, change.after);
    assert.deepStrictEqual(fs.readFileSync(change.file), change.after);
  }
  console.log(JSON.stringify({ ...summary, backup }, null, 2));
}
