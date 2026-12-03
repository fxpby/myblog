import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadVault } from '../src/lib/vault.mjs';
import { buildKnowledge, readingContext } from '../src/lib/navigation.mjs';
import { readingPager } from '../src/lib/reading-navigation.mjs';

const fixture = loadVault(path.resolve('tests/fixtures/vault'), JSON.parse(fs.readFileSync('tests/fixtures/publish.config.json', 'utf8')));
const makeNote = (file, data = {}, kind = 'note') => ({
  path: file, title: path.posix.basename(file, '.md'), kind, data, href: `/notes/${encodeURIComponent(file)}/`, links: [], backlinks: [],
  file: { folder: path.posix.dirname(file), basename: path.posix.basename(file, '.md') },
});
const makeVault = (notes) => ({ notes, bases: [], byFile: new Map(notes.map((note) => [note.path, note])) });
const models = (vault) => buildKnowledge(vault, [{ slug: 'test', title: '测试主题', roots: ['Knowledge/Test'], kinds: ['note'] }], {});

test('chapter links follow the public directory sequence, with correct first and last boundaries', () => {
  const notes = ['00-浏览器导览', '01-事件循环', '02-任务队列'].map((basename) => fixture.notes.find((note) => note.file.basename === basename));
  const first = readingPager(notes[0], fixture), middle = readingPager(notes[1], fixture), last = readingPager(notes[2], fixture);
  assert.equal(first.previous, null); assert.equal(first.next, notes[1]);
  assert.equal(middle.previous, notes[0]); assert.equal(middle.next, notes[2]);
  assert.equal(last.previous, notes[1]); assert.equal(last.next, null);
  assert.equal(middle.total, 3); assert.equal(middle.position, 2);
});

test('small parent columns include their introduction and ordered subcolumns, without leaving the parent', () => {
  const root = 'Knowledge/Test/guide';
  const intro = makeNote(`${root}/00-overview.md`, { order: 99 });
  const one = makeNote(`${root}/chapter/01.md`, { order: 0 });
  const two = makeNote(`${root}/chapter/02.md`, { order: 1 });
  const ten = makeNote(`${root}/chapter/10.md`, { order: 1 });
  const sibling = makeNote(`${root}/other/01.md`);
  const outside = makeNote('Knowledge/Test/unrelated/01.md');
  const vault = makeVault([outside, ten, two, sibling, intro, one]);
  const topicModels = models(vault);
  const pager = (note) => readingPager(note, vault, readingContext(note, vault, topicModels));
  assert.equal(pager(one).previous, intro);
  assert.equal(pager(two).previous, one); assert.equal(pager(two).next, ten);
  assert.equal(pager(ten).next, sibling);
  assert.equal(pager(sibling).next, null);
  assert.equal(pager(two).total, 5);
});

test('parent expansion stops above 60 articles and does not expand into the topic root', () => {
  for (const count of [60, 61]) {
    const one = makeNote('Knowledge/Test/guide/chapter/01.md');
    const two = makeNote('Knowledge/Test/guide/chapter/02.md');
    const others = Array.from({ length: count - 2 }, (_, i) => makeNote(`Knowledge/Test/guide/other/${i}.md`));
    const vault = makeVault([one, two, ...others]);
    const pager = readingPager(two, vault, readingContext(two, vault, models(vault)));
    assert.equal(pager.total, count === 60 ? 60 : 2);
    assert.equal(Boolean(pager.next), count === 60);
  }
  const one = makeNote('Knowledge/Test/first/01.md'), two = makeNote('Knowledge/Test/second/01.md');
  const vault = makeVault([one, two]);
  const pager = readingPager(one, vault, readingContext(one, vault, models(vault)));
  assert.equal(pager.previous, null); assert.equal(pager.next, null);
});

test('unmapped notes use same-directory peers rather than unrelated backlinks', () => {
  const one = makeNote('Elsewhere/01.md'), two = makeNote('Elsewhere/02.md'), other = makeNote('Other/03.md');
  one.links = [other.path]; other.backlinks = [one.path];
  const vault = makeVault([other, two, one]);
  assert.equal(readingPager(one, vault).next, two);
  assert.equal(readingPager(other, vault).previous, null);
  assert.equal(readingPager(other, vault).next, null);
});

test('kitchen pagination retains collection order and excludes unpublished context entries', () => {
  const meals = fixture.notes.filter((note) => note.kind === 'meal');
  const hidden = { ...meals[0], path: 'Private/hidden.md', title: 'PRIVATE_PAGER_SENTINEL' };
  const pager = readingPager(meals[1], fixture, { title: '简单食堂', topic: null, notes: [hidden, meals[0], meals[1], meals[2]] });
  assert.equal(pager.previous, meals[0]); assert.equal(pager.next, meals[2]); assert.equal(pager.total, 3);
});

test('journal pagination retains chronological collection order and isolates record kinds', () => {
  const older = makeNote('Status/old.md', { date: '2026-11-01' }, 'status');
  const newer = makeNote('Status/new.md', { date: '2026-11-03' }, 'status');
  const current = makeNote('Status/current.md', { date: '2026-11-02' }, 'status');
  const essay = makeNote('Essays/essay.md', { date: '2026-11-02' }, 'essay');
  const pager = readingPager(current, makeVault([older, essay, current, newer]));
  assert.equal(pager.previous, newer); assert.equal(pager.next, older); assert.equal(pager.total, 3);
});
