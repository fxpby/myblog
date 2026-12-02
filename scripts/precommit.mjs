#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

// Resolve the project before loading dotenv/site.config, including direct invocation.
const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('用法：npm run precommit [-- --no-upload]\n同步独立 Vault → content/，检查一致性，运行测试，以快照构建并检查输出。\n--no-upload：只复用已有 OSS 映射，未上传图片使用本地优化副本。\n不会执行 git add、commit、push 或部署。');
  process.exit(0);
}
if (args.some((arg) => arg !== '--no-upload')) {
  console.error('未知参数；使用 --help 查看说明。');
  process.exit(1);
}

function run(title, command, commandArgs, env = process.env) {
  console.log(`\n[precommit] ${title}`);
  const result = spawnSync(command, commandArgs, { cwd: root, env, stdio: 'inherit' });
  if (result.error || result.status !== 0) throw new Error(`${title}失败${result.error ? `：${result.error.message}` : `（退出码 ${result.status ?? result.signal}）`}`);
}

try {
  const { site } = await import('../site.config.mjs');
  const source = fs.realpathSync(site.vaultDir);
  const snapshot = path.join(fs.realpathSync(root), 'content');
  const obsidian = path.join(source, '.obsidian');
  if (source === snapshot || source.startsWith(snapshot + path.sep) || snapshot.startsWith(source + path.sep) || !fs.existsSync(obsidian) || !fs.statSync(obsidian).isDirectory()) {
    throw new Error('请在 .env 中设置 VAULT_DIR，指向独立 Obsidian Vault；不能使用 content/ 作为写作源。');
  }
  console.log(`[precommit] 写作源：${source}\n[precommit] 公开快照：${snapshot}`);
  const authoringEnv = { ...process.env, VAULT_DIR: source, PUBLISH_POLICY: site.policyFile };
  if (args.includes('--no-upload')) authoringEnv.OSS_UPLOAD = '0';
  // All build/output steps explicitly use the public snapshot, as remote builds do.
  const snapshotEnv = { ...authoringEnv, VAULT_DIR: snapshot, OSS_UPLOAD: '0' };
  run('同步公开笔记、Bases 和图片', 'npm', ['run', 'export:content'], authoringEnv);
  run('核对公开快照', 'npm', ['run', 'check:content'], authoringEnv);
  run('运行测试', 'npm', ['test'], snapshotEnv);
  run('仅使用公开快照构建网站', 'npm', ['run', 'build'], snapshotEnv);
  run('检查页面、搜索与内部链接', 'npm', ['run', 'check:output'], snapshotEnv);
  // Catch edits made in Obsidian while the build was running.
  run('再次确认 Vault 与快照一致', 'npm', ['run', 'check:content'], authoringEnv);
  run('检查 Git 差异格式', 'git', ['diff', '--check']);
  console.log('\n[precommit] 全部通过。请检查 git status 和 git diff，再自行暂存、提交。若继续编辑 Vault，请重新运行本脚本。');
} catch (error) {
  console.error(`\n[precommit] 已停止：${error.message}`);
  process.exitCode = 1;
}
