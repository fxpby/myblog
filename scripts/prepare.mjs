import { prepareAssets } from '../src/lib/vault.mjs';
const vault = prepareAssets();
console.log(`[vault] ${vault.notes.length} 篇公开笔记 · ${vault.bases.length} 个 Bases 集合 · ${vault.assets.length} 个引用附件`);
if (process.argv.includes('--inspect')) {
  console.log('公开笔记：'); vault.notes.forEach((note) => console.log(`  ${note.path}`));
  console.log('集合：'); vault.bases.forEach((base) => console.log(`  ${base.path}`));
  console.log('本地诊断：', vault.diagnostics);
}
