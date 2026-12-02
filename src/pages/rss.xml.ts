import { getVault } from '../lib/vault.mjs';
import { escape } from '../lib/utils.mjs';
import { site } from '../../site.config.mjs';
import { withBase } from '../lib/paths.mjs';
export function GET() {
  const notes = getVault().notes.filter((note) => ['note','essay','status','daily','monthly','yearly'].includes(note.kind)).sort((a,b) => String(b.data.date || b.calendar?.period || '').localeCompare(String(a.data.date || a.calendar?.period || ''))).slice(0,30);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${escape(site.title)}</title><link>${escape(new URL(withBase('/',site.base),site.url))}</link><description>${escape(site.description)}</description>${notes.map((note) => `<item><title>${escape(note.title)}</title><link>${escape(new URL(withBase(note.href,site.base),site.url))}</link><guid>${escape(new URL(withBase(note.href,site.base),site.url))}</guid><description>${escape(note.summary)}</description>${note.data.date && !isNaN(Date.parse(note.data.date)) ? `<pubDate>${new Date(note.data.date).toUTCString()}</pubDate>` : ''}</item>`).join('')}</channel></rss>`, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
