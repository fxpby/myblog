import { prepareAssets } from '../src/lib/vault.mjs';

try {
  const vault=await prepareAssets({upload:!process.argv.includes('--dry-run')});
  console.log(JSON.stringify({notes:vault.notes.length,assets:vault.assets.length,images:vault.imageStats,oss:vault.ossStats || null},null,2));
}catch(error){console.error(error.message);process.exitCode=1;}
