import { getVault } from '../lib/vault.mjs';
import { site } from '../../site.config.mjs';
import { withBase } from '../lib/paths.mjs';
export function GET() {
  const records = getVault().notes.map((note) => ({ id: note.id, title: note.title, href: withBase(note.href, site.base), summary: note.summary, kind: note.kind, tags: note.tags, keywords: [note.data.author, note.data.director, ...[].concat(note.data.dishes || []), ...[].concat(note.data.categories || []), ...[].concat(note.data.recipe_categories || [])].filter(Boolean).map((value) => String(value).replace(/!?\[\[[^\]]+\]\]/g,'')) }));
  return new Response(JSON.stringify(records), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
