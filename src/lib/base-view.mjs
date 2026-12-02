import { queryBase, propertyValue } from './expressions.mjs';
import { escape as e, array, statusLabels, kindLabels, yearOf } from './utils.mjs';
import { imageHtml } from './image-html.mjs';

export const propertyLabel = (base, key) => base.properties?.[key]?.displayName || base.properties?.['note.' + key.replace(/^note\./, '')]?.displayName || ({ 'file.name': '名称', 'file.basename': '名称', date: '日期', author: '作者', status: '状态', rating: '评分', director: '导演' })[key] || key.replace(/^note\./, '');
let sequence = 0;
export function displayValue(value, property = '', note, vault) {
  if (value == null || value === '') return '<span class="muted">—</span>';
  if (property.replace(/^note\./, '') === 'kind') return e(kindLabels[value] || value);
  if (property.replace(/^note\./, '') === 'favorite') return value === true ? '是' : '否';
  if (Array.isArray(value)) return value.map((item) => `<span class="tag">${displayValue(item, '', note, vault)}</span>`).join(' ');
  if (typeof value === 'string' && value.includes('[[') && vault && note) {
    let result = ''; let last = 0;
    for (const match of value.matchAll(/!?\[\[([^\]]+)\]\]/g)) {
      result += e(value.slice(last, match.index));
      const resolved = vault.resolveNote(match[1].split('|')[0], note);
      result += resolved ? `<a href="${e(resolved.href)}">${e(resolved.note.title)}</a>` : '<span class="muted">未公开笔记</span>';
      last = match.index + match[0].length;
    }
    return result + e(value.slice(last));
  }
  if (property.replace(/^note\./, '') === 'status') return `<span class="tag status-${e(value)}">${e(statusLabels[value] || value)}</span>`;
  if (property.replace(/^note\./, '') === 'rating') return typeof value === 'number' ? `<span class="rating" aria-label="评分 ${e(value)}">${'★'.repeat(Math.max(0, Math.min(5, Math.round(value))))}</span>` : e(value);
  return e(value);
}

function cover(note, vault, view) {
  const raw = propertyValue(note, view.image || 'note.cover'); const image = vault.resolveAsset(raw, note);
  if (image) return imageHtml(raw,note,vault,{kind:'card',alt:note.title,style:`object-fit:${view.imageFit === 'contain' ? 'contain' : 'cover'}`});
  const book = ['book', 'movie'].includes(note.kind);
  return `<div class="cover-placeholder ${book ? 'type-cover' : 'photo-placeholder'} color-${note.title.length % 5}">${book ? `<span class="cover-kicker">${note.kind === 'book' ? 'READING NOTES' : 'FILM JOURNAL'}</span><strong>${e(note.title)}</strong><span>${e(note.data.author || note.data.director || '')}</span>` : '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="10" width="34" height="28" rx="5"/><circle cx="17" cy="20" r="3"/><path d="m9 33 10-9 7 6 5-4 8 8"/></svg><span>原图未提供</span>'}</div>`;
}
function searchable(note) { return [note.title, ...Object.entries(note.data).filter(([key]) => !['cover','up','related','source_files','private','draft','publish'].includes(key)).flatMap(([,value]) => array(value)).filter((v) => ['string', 'number'].includes(typeof v)), ...note.tags].join(' ').replace(/!?\[\[[^\]]+\]\]/g,'').toLowerCase(); }
function renderItems(rows, base, view, vault) {
  const order = view.order || ['file.name'];
  const itemAttrs = (note) => `data-result data-search="${e(searchable(note))}" data-year="${e(yearOf(note))}"`;
  if (view.type === 'table') {
    return `<div class="table-scroll"><table class="base-table"><thead><tr>${order.map((key) => `<th style="min-width:${Math.min(500, Math.max(80, Number(view.columnSize?.[key] || view.columnSize?.['note.' + key] || 120)))}px">${e(propertyLabel(base, key))}</th>`).join('')}</tr></thead><tbody>${rows.map((note) => `<tr ${itemAttrs(note)}>${order.map((key) => `<td>${['file.name', 'file.basename', 'title', 'note.title'].includes(key) ? `<a class="table-title" href="${e(note.href)}" data-note-preview="${e(note.id)}">${e(note.title)}</a>` : displayValue(propertyValue(note, key), key, note, vault)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  if (view.type === 'list') return `<ul class="base-list">${rows.map((note) => `<li ${itemAttrs(note)}><a href="${e(note.href)}">${e(note.title)}</a><span>${e(note.data.date || '')}</span></li>`).join('')}</ul>`;
  const ratio = Number(view.imageAspectRatio) || (rows[0]?.kind === 'book' || rows[0]?.kind === 'movie' ? 0.7 : 1);
  const size = Math.max(100, Math.min(360, Number(view.cardSize) || 220));
  return `<div class="base-grid" style="--card-min:${size}px;--cover-ratio:${Math.max(0.4, Math.min(3, ratio))}">${rows.map((note) => `<article class="collection-card" ${itemAttrs(note)}><a class="cover" href="${e(note.href)}" aria-label="阅读 ${e(note.title)}">${cover(note, vault, view)}</a><div class="card-body"><a class="card-title" href="${e(note.href)}" data-note-preview="${e(note.id)}">${e(note.title)}</a>${order.filter((key) => !['file.name', 'file.basename', 'title', 'note.title', 'note.cover', 'cover'].includes(key)).map((key) => `<div class="card-property"><span class="property-label">${e(propertyLabel(base, key))}</span><span>${displayValue(propertyValue(note, key), key, note, vault)}</span></div>`).join('')}${note.data.demo ? '<span class="demo-label">演示条目</span>' : ''}</div></article>`).join('')}</div>`;
}

export function renderBase(base, vault, options = {}) {
  const id = 'base-' + (++sequence); const views = base.config?.views || []; const panels = []; const tabs = [];
  const requested = options.view; const scopedYears = new Set();
  const initial = Math.max(0, views.findIndex((view) => view.name === requested));
  for (let index = 0; index < views.length; index++) {
    const view = views[index]; let rows = []; let error;
    try { rows = queryBase(base.config, view, vault.notes); rows.forEach(note=>scopedYears.add(yearOf(note))); } catch (err) { error = err.message; }
    tabs.push(`<button type="button" role="tab" id="${id}-tab-${index}" aria-controls="${id}-panel-${index}" aria-selected="${index === initial}" tabindex="${index === initial ? 0 : -1}" data-view="${index}" data-view-name="${e(view.name || '视图 ' + (index + 1))}">${e(view.name || '视图 ' + (index + 1))}<span>${error ? '!' : rows.length}</span></button>`);
    let content;
    if (error) content = `<div class="empty-state query-error"><strong>这个视图暂时无法显示</strong><p>${e(error)}</p><small>没有扩大筛选范围，也没有显示未公开笔记。</small></div>`;
    else if (!rows.length) content = '<div class="empty-state"><span class="empty-symbol">◇</span><strong>这里还留着空位</strong><p>当前视图没有匹配的公开笔记。</p></div>';
    else if (view.groupBy) {
      const property = view.groupBy.property; const groups = new Map();
      for (const note of rows) { const key = propertyValue(note, property); const value = Array.isArray(key) ? key.join('、') : String(key ?? '未分组'); groups.set(value, [...(groups.get(value) || []), note]); }
      const entries = [...groups].sort(([a], [b]) => a.localeCompare(b, 'zh-CN') * (view.groupBy.direction === 'DESC' ? -1 : 1));
      content = entries.map(([name, notes]) => `<section class="result-group" data-result-group><h3>${e(name)} <span>${notes.length}</span></h3>${renderItems(notes, base.config, view, vault)}</section>`).join('');
    } else content = renderItems(rows, base.config, view, vault);
    panels.push(`<section role="tabpanel" id="${id}-panel-${index}" aria-labelledby="${id}-tab-${index}" data-panel="${index}" ${index !== initial ? 'hidden' : ''}><div class="results-meta"><span data-visible-count>${rows.length}</span> 条记录</div>${content}<div class="empty-state filtered-empty" hidden>没有找到符合搜索条件的记录。</div></section>`);
  }
  const years = [...scopedYears].filter(year=>year!=='undated').sort().reverse();
  return `<div class="base-view ${options.embedded ? 'base-embedded' : ''}" data-base data-base-id="${id}"><div class="base-toolbar"><div class="view-tabs" role="tablist" aria-label="集合视图">${tabs.join('')}</div><div class="base-filters"><label class="collection-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><input data-collection-search placeholder="筛选这个集合…" aria-label="搜索当前集合"></label><select data-year aria-label="按记录年份筛选"><option value="all">所有年份</option>${years.map((year) => `<option value="${year}">${year}</option>`).join('')}<option value="undated">日期未记录</option></select></div></div>${panels.join('')}</div>`;
}

export function builtInLibrary(kind) {
  const statuses = kind === 'book' ? [['reading', '在读'], ['finished', '已读'], ['wishlist', '想读'], ['abandoned', '弃读']] : [['watched', '看过'], ['watching', '在看'], ['wishlist', '想看']];
  return {
    title: kind === 'book' ? '书架' : '影视',
    config: {
      filters: `kind == "${kind}"`,
      properties: { author: { displayName: '作者' }, director: { displayName: '导演' }, status: { displayName: '状态' }, rating: { displayName: '评分' } },
      views: [
        { type: 'cards', name: '全部', image: 'note.cover', cardSize: 185, order: ['file.name', kind === 'book' ? 'author' : 'director', 'status', 'rating'], sort: [{ property: 'date', direction: 'DESC' }] },
        ...statuses.map(([status, label]) => ({ type: 'cards', name: label, filters: `status == "${status}"`, image: 'note.cover', cardSize: 185, order: ['file.name', kind === 'book' ? 'author' : 'director', 'rating'], sort: [{ property: 'date', direction: 'DESC' }] })),
      ],
    },
  };
}
