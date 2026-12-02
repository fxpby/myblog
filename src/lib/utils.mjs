export const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const encodePath = (value) => value.split('/').map(encodeURIComponent).join('/');
export const statusLabels = { reading: '在读', finished: '已读', wishlist: '想读', abandoned: '弃读', watching: '在看', watched: '看过' };
export const kindLabels = { note: '知识笔记', essay: '随笔', status: '动态', book: '书籍', movie: '影视', meal: '餐食', drink: '饮品', daily:'公开日记', monthly:'月度回顾', yearly:'年度回顾' };
export const dateText = (value) => typeof value === 'string' && value.trim() ? value.slice(0, 10).replaceAll('-', '.') : '日期未记录';
export function recordDate(note) {
  const { date, time, created } = note.data;
  // Event/publication dates take precedence over the historical creation timestamp.
  // The separate event time applies only to an explicit date, never to created.
  if (typeof date !== 'string' || !date.trim()) return typeof created === 'string' ? created.trim() : '';
  if (note.kind !== 'status' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof time !== 'string') return date;
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time)) return date;
  return `${date}T${time.length === 5 ? time + ':00' : time}+08:00`;
}
export const yearOf = (note) => String(note.data.finished || note.data.watched || note.data.date || '').slice(0, 4).match(/^\d{4}$/)?.[0] || 'undated';
export const array = (value) => value == null ? [] : Array.isArray(value) ? value : [value];
export const textOf = (node) => node.value ?? (node.children || []).map(textOf).join('');
