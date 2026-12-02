import { prepareAssets } from '../src/lib/vault.mjs';
const vault = await prepareAssets();
console.log(`[vault] ${vault.notes.length} 篇公开笔记 · ${vault.bases.length} 个 Bases 集合 · ${vault.assets.length} 个引用附件`);
if(vault.imageStats.images){const s=vault.imageStats;console.log(`[images] ${s.images} 张图片 · ${(s.originalBytes/1048576).toFixed(2)} MiB 原图 → ${(s.optimizedBytes/1048576).toFixed(2)} MiB / ${s.variants} 个 WebP 尺寸版本`);}
if(vault.ossStats)console.log(`[oss] 上传 ${vault.ossStats.uploaded} 个尺寸版本 · 复用 ${vault.ossStats.reused} 个已上传对象`);
if (process.argv.includes('--inspect')) {
  console.log('公开笔记：'); vault.notes.forEach((note) => console.log(`  ${note.path}`));
  console.log('集合：'); vault.bases.forEach((base) => console.log(`  ${base.path}`));
  console.log('本地诊断：', vault.diagnostics);
}
