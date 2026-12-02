import 'dotenv/config';
import path from 'node:path';
import { kitchen } from './kitchen.config.mjs';
import { normalizeBase } from './src/lib/paths.mjs';
// npm scripts run from the project root; import.meta.url changes in Astro's server bundle.
const root = process.cwd();
export const site = {
  root,
  title: '邂逅大大小小陆',
  subtitle: '写下所知，也留下生活。',
  description: '一个用 Markdown 生长的数字花园。知识、阅读、生活与那些值得留下的小事。',
  url: process.env.SITE_URL || 'https://serendipityhaven.com',
  base: normalizeBase(process.env.BASE_PATH || '/'),
  vaultDir: path.resolve(root, process.env.VAULT_DIR || 'content'),
  policyFile: path.resolve(root, process.env.PUBLISH_POLICY || 'publish.config.json'),
  collections: {
    [kitchen.basePath]: { slug: kitchen.slug, title: kitchen.title, description: kitchen.description, icon: 'meal' },
    'Atlas/Bases/Books in progress.base': { slug: 'reading', title: '正在阅读', description: '直接读取你提供的 Books in progress.base。', icon: 'book' },
  },
};
