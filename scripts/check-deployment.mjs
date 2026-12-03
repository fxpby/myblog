import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'parse5';
import { site } from '../site.config.mjs';
import { getVault } from '../src/lib/vault.mjs';
import { withBase } from '../src/lib/paths.mjs';

function pageTitle(html) {
  let title = '';
  const text = (node) => node.value ?? (node.childNodes || []).map(text).join('');
  function visit(node) {
    if (node.tagName === 'title') title = text(node);
    else for (const child of node.childNodes || []) visit(child);
  }
  visit(parse(html));
  return title;
}

export async function checkDeployment({ origin = site.url, base = site.base, notes, fetchImpl = fetch, attempts = 3, retryMs = 1500 } = {}) {
  const selected = notes ?? getVault().notes.filter((note) => note.kind === 'note').slice(0, 3);
  assert.ok(selected.length, '需要至少一篇公开笔记用于线上检查');
  const checks = [
    { href: withBase('/', base) },
    ...selected.map((note) => ({ href: withBase(note.href, base), title: `${note.title} · ${site.title}` })),
  ];
  const results = [];
  for (const check of checks) {
    const url = new URL(check.href, origin); let lastError;
    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        const response = await fetchImpl(url, { redirect: 'error', headers: { 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(12000) });
        assert.equal(response.status, 200, `${check.href}：线上 HTTP 状态异常`);
        assert.ok(response.headers.get('content-type')?.includes('text/html'), `${check.href}：应返回 HTML，可能被反向代理到了 API`);
        const html = await response.text();
        if (check.title) {
          assert.equal(pageTitle(html), check.title, `${check.href}：返回的不是预期笔记，检查 Nginx 路由或首页回退规则`);
          assert.ok(html.includes('data-pagefind-body'), `${check.href}：缺少笔记正文`);
        }
        results.push({ path: check.href, status: response.status }); lastError = null; break;
      } catch (error) {
        lastError = error;
        if (attempt + 1 < attempts) await new Promise((resolve) => setTimeout(resolve, retryMs));
      }
    }
    if (lastError) throw lastError;
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { console.log('线上部署检查通过：', await checkDeployment()); }
  catch (error) { console.error('线上部署检查失败：', error.message); process.exitCode = 1; }
}
