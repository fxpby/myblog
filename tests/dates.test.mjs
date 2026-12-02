import test from 'node:test';
import assert from 'node:assert/strict';
import { splitMarkdown } from '../src/lib/vault.mjs';
import { dateText, recordDate } from '../src/lib/utils.mjs';

test('Git-created metadata supplies the date displayed for migrated notes', () => {
  const { data } = splitMarkdown('---\ntitle: HTML 属性和 DOM 属性关系\ncreated: "2022-02-26T23:59:37+08:00"\n---\n正文');
  const note = { kind: 'note', data };
  assert.equal(recordDate(note), '2022-02-26T23:59:37+08:00');
  assert.equal(dateText(recordDate(note)), '2022.02.26');
});

test('explicit event dates take precedence, and blank dates allow created fallback', () => {
  const data = { date: '2026-11-30', created: '2022-02-26T23:59:37+08:00', time: '21:30' };
  assert.equal(recordDate({ kind: 'status', data }), '2026-11-30T21:30:00+08:00');
  assert.equal(recordDate({ kind: 'meal', data }), '2026-11-30');
  assert.equal(recordDate({ kind: 'note', data: { ...data, date: '' } }), data.created);
  // A separate event time must not replace the timestamp from Git.
  assert.equal(recordDate({ kind: 'status', data: { ...data, date: undefined } }), data.created);
  assert.equal(dateText(recordDate({ kind: 'note', data: {} })), '日期未记录');
});
