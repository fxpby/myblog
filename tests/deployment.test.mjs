import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parse } from 'parse5';
import { parse as parseYaml } from 'yaml';
import { normalizeBase, withBase, withoutBase } from '../src/lib/paths.mjs';
import { htmlWithBase } from '../src/lib/html-base.mjs';

test('Pages publishes the validated artifact to gh-pages with write access limited to the master deployment job', () => {
  const workflow = parseYaml(fs.readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8'));
  assert.equal(workflow.permissions.contents, 'read');
  assert.equal(workflow.env.BASE_PATH, '/myblog/');
  assert.equal(workflow.env.VAULT_DIR, 'content');
  assert.equal(workflow.env.OSS_UPLOAD, '0');
  const { build, deploy } = workflow.jobs;
  assert.equal(deploy.needs, 'build');
  assert.match(deploy.if, /github.ref == 'refs\/heads\/master'/);
  assert.match(deploy.if, /github.event_name != 'pull_request'/);
  assert.deepEqual(deploy.permissions, { contents: 'write' });
  assert.equal(deploy.environment, undefined);
  const upload = build.steps.find((step) => step.uses?.startsWith('actions/upload-artifact@'));
  const download = deploy.steps.find((step) => step.uses?.startsWith('actions/download-artifact@'));
  assert.equal(upload.with.name, download.with.name);
  assert.equal(upload.with.path, 'dist');
  assert.equal(download.with.path, 'dist');
  const publish = deploy.steps.find((step) => step.uses === 'peaceiris/actions-gh-pages@v4');
  assert.equal(publish.with.publish_branch, 'gh-pages');
  assert.equal(publish.with.publish_dir, './dist');
  assert.equal(publish.with.enable_jekyll, false);
  assert.equal(publish.with.github_token, '${{ secrets.GITHUB_TOKEN }}');
  assert.equal([...build.steps, ...deploy.steps].some((step) => /^actions\/(deploy-pages|configure-pages|upload-pages-artifact)@/.test(step.uses || '')), false);
});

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
