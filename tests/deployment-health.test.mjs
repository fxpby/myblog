import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDeployment } from '../scripts/check-deployment.mjs';
import { site } from '../site.config.mjs';

const notes = [{ href: '/notes/coding/html/attrs/', title: 'HTML 属性和 DOM 属性关系' }];
const options = { origin: 'https://blog.example', base: '/', notes, attempts: 1 };
const html = (title = notes[0].title) => `<!doctype html><html><head><title>${title} · ${site.title}</title></head><body><article data-pagefind-body>正文</article></body></html>`;
const response = (body, status = 200, type = 'text/html') => new Response(body, { status, headers: { 'content-type': type } });

test('live health check detects the Express router error despite a successful artifact upload', async () => {
  await assert.rejects(() => checkDeployment({ ...options, fetchImpl: async (url) => url.pathname === '/' ? response(html()) : response('{"message":"Router not found for request GET /coding/html/attrs/"}', 404, 'application/json') }), /线上 HTTP 状态异常/);
});

test('live health check rejects API JSON and a homepage fallback even when HTTP status is 200', async () => {
  for (const fake of [() => response('{}', 200, 'application/json'), () => response(html('首页'))]) {
    await assert.rejects(() => checkDeployment({ ...options, fetchImpl: async (url) => url.pathname === '/' ? response(html()) : fake() }));
  }
});

test('live health check uses the deployment base and accepts actual note HTML', async () => {
  const requested = [];
  const result = await checkDeployment({ ...options, base: '/myblog/', fetchImpl: async (url) => { requested.push(url.pathname); return response(html()); } });
  assert.deepEqual(requested, ['/myblog/', '/myblog/notes/coding/html/attrs/']);
  assert.equal(result.length, 2);
});
