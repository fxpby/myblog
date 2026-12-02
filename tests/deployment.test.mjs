import test from 'node:test';
import assert from 'node:assert/strict';
import { parse } from 'parse5';
import { normalizeBase, withBase, withoutBase } from '../src/lib/paths.mjs';
import { htmlWithBase } from '../src/lib/html-base.mjs';

test('deployment bases respect path boundaries and never prefix external or fragment URLs', () => {
  assert.equal(normalizeBase('/myblog'), '/myblog/');
  for (const value of ['https://evil.example', '//evil.example', '/a/../b', '/a?b']) assert.throws(() => normalizeBase(value));
  for (const value of ['https://cdn.example/a.webp', '//cdn.example/a', '#heading', 'mailto:me@example.com', 'relative.md']) assert.equal(withBase(value, '/myblog/'), value);
  assert.equal(withBase('/notes/a/?view=1#h', '/myblog/'), '/myblog/notes/a/?view=1#h');
  assert.equal(withBase('/myblog/notes/a/', '/myblog/'), '/myblog/notes/a/');
  assert.equal(withBase('/myblogger/', '/myblog/'), '/myblog/myblogger/');
  assert.equal(withoutBase('/myblog/knowledge/', '/myblog/'), '/knowledge/');
  assert.equal(withoutBase('/myblogger/', '/myblog/'), '/myblogger/');
});

test('Pages HTML rewrites navigation, srcset, islands and redirects without modifying code examples', () => {
  const html = '<!doctype html><html><head><meta http-equiv="refresh" content="0;url=/notes/a/"></head><body><a href="/notes/a/?q=1&amp;x=2" title="a > b">A</a><img src="/_vault/a.webp" srcset="/_vault/s.webp 480w, https://oss.example/l.webp 960w"><astro-island component-url="/myblog/_astro/component.js"></astro-island><script>const example = `<a href="/example/">Example</a>`;</script><pre>&lt;a href="/example/"&gt;</pre></body></html>';
  const result = htmlWithBase(html, '/myblog/');
  assert.ok(result.includes('href="/myblog/notes/a/?q=1&amp;x=2"'));
  assert.ok(result.includes('src="/myblog/_vault/a.webp"'));
  assert.ok(result.includes('srcset="/myblog/_vault/s.webp 480w, https://oss.example/l.webp 960w"'));
  assert.ok(result.includes('content="0;url=/myblog/notes/a/"'));
  assert.ok(result.includes('component-url="/myblog/_astro/component.js"'));
  assert.ok(!result.includes('/myblog/myblog/'));
  assert.ok(result.includes('const example = `<a href="/example/">Example</a>`;'));
  const document = parse(result);
  assert.equal(document.childNodes[0].nodeName, '#documentType');
  assert.equal(htmlWithBase(html, '/'), html);
});
