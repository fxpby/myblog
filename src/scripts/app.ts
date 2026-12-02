const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]!));
import { bindLocalGraphs } from './local-graph';
import { withBase } from '../lib/paths.mjs';
const basePath = import.meta.env.BASE_URL;
bindLocalGraphs();
const navMenus = [...document.querySelectorAll<HTMLElement>('[data-nav-menu]')];
for (const menu of navMenus) {
  const toggle=menu.querySelector<HTMLButtonElement>('[data-nav-toggle]')!;
  const panel=menu.querySelector<HTMLElement>('[data-nav-panel]')!;
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  const setOpen=(open:boolean)=>{
    clearTimeout(closeTimer);
    if (open) {
      for (const other of navMenus) {
        if (other !== menu) {
          other.querySelector<HTMLElement>('[data-nav-panel]')!.hidden = true;
          other.querySelector<HTMLButtonElement>('[data-nav-toggle]')?.setAttribute('aria-expanded', 'false');
        }
      }
    }
    panel.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
  };
  toggle.addEventListener('click',()=>setOpen(panel.hidden));
  menu.addEventListener('mouseenter',()=>setOpen(true));
  menu.addEventListener('mouseleave',()=>{ closeTimer = setTimeout(() => setOpen(false), 140); });
  menu.addEventListener('focusout',(event)=>{if(!menu.contains(event.relatedTarget as Node))setOpen(false);});
  menu.addEventListener('keydown',(event)=>{if(event.key==='Escape'){setOpen(false);toggle.focus();}if(event.key==='ArrowDown'&&event.target===toggle){event.preventDefault();setOpen(true);panel.querySelector<HTMLAnchorElement>('a')?.focus();}});
  document.addEventListener('pointerdown',(event)=>{if(!menu.contains(event.target as Node))setOpen(false);});
}
const journal=document.querySelector<HTMLElement>('[data-journal]');
if(journal){
  const buttons=[...journal.querySelectorAll<HTMLButtonElement>('[data-journal-kind]')];
  const choose=(kind:string)=>{
    if(!buttons.some((button)=>button.dataset.journalKind===kind))kind='all';
    buttons.forEach((button)=>button.setAttribute('aria-pressed',String(button.dataset.journalKind===kind)));
    let count=0;
    journal.querySelectorAll<HTMLElement>('[data-journal-item]').forEach((item)=>{item.hidden=kind!=='all'&&item.dataset.kind!==kind;if(!item.hidden)count++;});
    journal.querySelectorAll<HTMLElement>('[data-journal-group]').forEach((group)=>{group.hidden=!group.querySelector('[data-journal-item]:not([hidden])');});
    journal.querySelector<HTMLElement>('[data-journal-empty]')!.hidden=count>0;
    const url=new URL(location.href);if(kind==='all')url.searchParams.delete('kind');else url.searchParams.set('kind',kind);history.replaceState(null,'',url);
  };
  buttons.forEach((button)=>button.addEventListener('click',()=>choose(button.dataset.journalKind!)));
  choose(new URL(location.href).searchParams.get('kind') || 'all');
}
const labels: Record<string,string> = { note:'知识笔记', meal:'餐食', drink:'饮品', book:'书籍', movie:'影视', essay:'随笔', status:'动态', daily:'日记', monthly:'月度回顾', yearly:'年度回顾' };

document.querySelector('[data-menu-toggle]')?.addEventListener('click', (event) => {
  const button = event.currentTarget as HTMLButtonElement;
  const menu = document.querySelector('[data-mobile-nav]') as HTMLElement;
  menu.hidden = !menu.hidden; button.setAttribute('aria-expanded', String(!menu.hidden));
});
document.querySelector('[data-file-toggle]')?.addEventListener('click', (event) => {
  const button = event.currentTarget as HTMLButtonElement; const sidebar = document.querySelector('[data-file-tree]');
  const open = sidebar?.classList.toggle('is-open'); button.setAttribute('aria-expanded', String(Boolean(open)));
});

for (const root of document.querySelectorAll<HTMLElement>('[data-base]')) {
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-view]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-panel]')];
  const query = root.querySelector<HTMLInputElement>('[data-collection-search]')!;
  const year = root.querySelector<HTMLSelectElement>('[data-year]')!;
  const standalone = !root.classList.contains('base-embedded');
  const filter = () => {
    const search = query.value.toLocaleLowerCase().trim();
    for (const panel of panels) {
      let visible = 0;
      for (const item of panel.querySelectorAll<HTMLElement>('[data-result]')) {
        const match = (!search || (item.dataset.search || '').includes(search)) && (year.value === 'all' || item.dataset.year === year.value);
        item.hidden = !match; if (match) visible++;
      }
      const count = panel.querySelector('[data-visible-count]'); if (count) count.textContent = String(visible);
      for (const group of panel.querySelectorAll<HTMLElement>('[data-result-group]')) group.hidden = !group.querySelector('[data-result]:not([hidden])');
      const empty = panel.querySelector<HTMLElement>('.filtered-empty');
      if (empty) empty.hidden = !(panel.querySelector('[data-result]') && visible === 0);
    }
    if (standalone) {
      const url = new URL(location.href);
      if (query.value) url.searchParams.set('q',query.value); else url.searchParams.delete('q');
      if (year.value !== 'all') url.searchParams.set('year',year.value); else url.searchParams.delete('year');
      history.replaceState(null,'',url);
    }
  };
  const activate = (index: number, update = true) => {
    tabs.forEach((tab, i) => { tab.setAttribute('aria-selected',String(i === index)); tab.tabIndex = i === index ? 0 : -1; });
    panels.forEach((panel,i) => panel.hidden = i !== index);
    if (standalone && update) { const url = new URL(location.href); url.searchParams.set('view',tabs[index].dataset.viewName || ''); history.replaceState(null,'',url); }
    filter();
  };
  tabs.forEach((tab,index) => {
    tab.addEventListener('click',() => activate(index));
    tab.addEventListener('keydown',(event) => {
      let next: number | undefined;
      if (event.key === 'ArrowRight') next = (index+1)%tabs.length;
      if (event.key === 'ArrowLeft') next = (index+tabs.length-1)%tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length-1;
      if (next !== undefined) { event.preventDefault(); activate(next); tabs[next].focus(); }
    });
  });
  if (standalone) {
    const url = new URL(location.href);
    query.value = url.searchParams.get('q') || '';
    const requestedYear = url.searchParams.get('year');
    if ([...year.options].some((option) => option.value === requestedYear)) year.value = requestedYear!;
    const requestedView = tabs.findIndex((tab) => tab.dataset.viewName === url.searchParams.get('view'));
    if (requestedView >= 0) activate(requestedView,false);
  }
  query.addEventListener('input',filter); year.addEventListener('change',filter); filter();
}

const browser = document.querySelector('[data-note-browser]');
if (browser) {
  const input = browser.querySelector<HTMLInputElement>('[data-note-query]')!;
  input.value = new URL(location.href).searchParams.get('q') || '';
  const filter = () => {
    let count = 0;
    for (const item of browser.querySelectorAll<HTMLElement>('[data-note-item]')) { item.hidden = !(item.dataset.search || '').includes(input.value.trim().toLowerCase()); if (!item.hidden) count++; }
    browser.querySelector('[data-note-count]')!.textContent = `${count} 篇笔记`;
    (browser.querySelector('[data-note-empty]') as HTMLElement).hidden = count > 0;
  };
  input.addEventListener('input',filter); filter();
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy-code]')) button.addEventListener('click',async () => {
  const source = button.closest('.code-wrap')?.querySelector('code')?.textContent || '';
  try { await navigator.clipboard.writeText(source); button.textContent = '已复制'; }
  catch { button.textContent = '复制失败，请手动选择'; }
  setTimeout(() => button.textContent = '复制',1800);
});
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-status-expand]')) {
  const body = button.previousElementSibling as HTMLElement;
  if (body.scrollHeight > 280) {
    body.classList.add('is-long'); button.hidden = false;
    button.addEventListener('click',() => { const open = body.classList.toggle('is-expanded'); button.setAttribute('aria-expanded',String(open)); button.textContent = open ? '收起' : '展开全文'; });
  }
}
if ('IntersectionObserver' in window) {
  const tocLinks = [...document.querySelectorAll<HTMLAnchorElement>('.toc a')];
  const observer = new IntersectionObserver((entries) => {
    const visible = entries.find((entry) => entry.isIntersecting);
    if (visible) tocLinks.forEach((link) => link.classList.toggle('active', decodeURIComponent(link.hash.slice(1)) === visible.target.id));
  }, { rootMargin: '-100px 0px -60% 0px' });
  for (const link of tocLinks) { const target = document.getElementById(decodeURIComponent(link.hash.slice(1))); if (target) observer.observe(target); }
}

type SearchRecord = { id: string; title: string; href: string; summary: string; kind: string; tags: string[]; keywords: string[] };
let recordsPromise: Promise<SearchRecord[]>;
const records = () => recordsPromise ||= fetch(withBase('/search.json', basePath)).then((response) => { if (!response.ok) throw new Error('搜索索引不可用'); return response.json(); });
const dialog = document.getElementById('search-dialog') as HTMLDialogElement;
const searchInput = document.getElementById('global-search') as HTMLInputElement;
const searchKind = document.getElementById('search-kind') as HTMLSelectElement;
const results = document.getElementById('search-results')!;
let searchGeneration = 0; let pagefindPromise: Promise<any>; let previousFocus: HTMLElement | null;
const openSearch = () => { previousFocus = document.activeElement as HTMLElement; if (!dialog.open) dialog.showModal(); searchInput.focus(); };
document.querySelector('[data-open-search]')?.addEventListener('click',openSearch);
document.querySelector('[data-close-search]')?.addEventListener('click',() => dialog.close());
dialog.addEventListener('close',() => previousFocus?.focus());
dialog.addEventListener('click',(event) => { if (event.target === dialog) { const box=dialog.getBoundingClientRect(); if (event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) dialog.close(); } });
document.addEventListener('keydown',(event) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openSearch(); } });

async function search() {
  const generation = ++searchGeneration; const query = searchInput.value.trim(); const kind = searchKind.value;
  if (!query) { results.innerHTML = '<p class="search-hint">输入关键词开始搜索。按 Esc 关闭。</p>'; return; }
  results.innerHTML = '<p class="search-hint">正在寻找…</p>';
  try {
    const all = await records(); let found: SearchRecord[] = [];
    if (!import.meta.env.DEV) {
      try {
        const moduleUrl = withBase('/pagefind/pagefind.js', basePath);
        pagefindPromise ||= import(/* @vite-ignore */ moduleUrl).then(async (module) => { await module.options({ baseUrl: basePath }); return module; });
        const pagefind = await pagefindPromise;
        const matches = await pagefind.search(query,kind === 'all' ? {} : { filters: { kind } });
        const data = await Promise.all(matches.results.slice(0,18).map((match: any) => match.data()));
        found = data.map((match: any) => all.find((record) => record.href === new URL(match.url,location.origin).pathname)).filter(Boolean);
      } catch { /* Public metadata index remains available when Pagefind is not built. */ }
    }
    if (!found.length) {
      const keywords = query.toLocaleLowerCase().split(/\s+/);
      found = all.filter((record) => (kind === 'all' || record.kind === kind) && keywords.every((term) => [record.title,record.summary,...record.tags,...record.keywords].join(' ').toLocaleLowerCase().includes(term))).slice(0,18);
    }
    if (generation !== searchGeneration) return;
    results.innerHTML = found.length ? found.map((record) => `<a class="search-result" href="${escape(record.href)}"><span class="search-kind">${escape(labels[record.kind] || '笔记')}</span><strong>${escape(record.title)}</strong><p>${escape(record.summary)}</p></a>`).join('') : '<p class="search-hint">没有找到相关的公开记录。</p>';
  } catch { if (generation === searchGeneration) results.innerHTML = '<p class="search-hint">索引暂时无法读取，请刷新后重试。</p>'; }
}
let searchTimer: ReturnType<typeof setTimeout>;
searchInput.addEventListener('input',() => { clearTimeout(searchTimer); searchTimer=setTimeout(search,100); });
searchKind.addEventListener('change',search);
dialog.addEventListener('keydown',(event) => {
  if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
  const links=[...results.querySelectorAll<HTMLAnchorElement>('a')]; if (!links.length) return;
  event.preventDefault(); const index=links.indexOf(document.activeElement as HTMLAnchorElement);
  links[event.key==='ArrowDown' ? (index+1)%links.length : index < 0 ? links.length-1 : (index-1+links.length)%links.length].focus();
});

const popover=document.getElementById('note-popover')!; let hoverTarget: HTMLElement | null = null; let hoverTimer: ReturnType<typeof setTimeout>;
document.addEventListener('pointerover',(event) => {
  const target=(event.target as HTMLElement).closest<HTMLElement>('[data-note-preview]'); if (!target || !matchMedia('(hover:hover)').matches) return;
  hoverTarget=target; clearTimeout(hoverTimer);
  hoverTimer=setTimeout(async () => {
    try {
      const record=(await records()).find((item) => item.id===target.dataset.notePreview);
      if (!record || hoverTarget!==target) return;
      popover.innerHTML=`<span>${escape(labels[record.kind] || '笔记')}</span><strong>${escape(record.title)}</strong><p>${escape(record.summary)}</p>`;
      const box=target.getBoundingClientRect(); popover.hidden=false;
      popover.style.left=Math.max(12,Math.min(box.left,innerWidth-306))+'px';
      popover.style.top=Math.max(10,Math.min(box.bottom+9,innerHeight-popover.offsetHeight-15))+'px';
    } catch {}
  },350);
});
document.addEventListener('pointerout',(event) => { const target=(event.target as HTMLElement).closest('[data-note-preview]'); if (target && !target.contains(event.relatedTarget as Node)) { hoverTarget=null; clearTimeout(hoverTimer); popover.hidden=true; } });
window.addEventListener('scroll',() => { popover.hidden=true; hoverTarget=null; },{passive:true});

const diagrams=[...document.querySelectorAll<HTMLElement>('[data-mermaid]')];
if (diagrams.length) {
  let mermaidModule: any;
  const rendered = new Set<HTMLElement>();
  const getTheme = () => document.documentElement.classList.contains('dark') ? 'dark' : 'neutral';
  const render=async (element: HTMLElement) => {
    try {
      if (!element.dataset.mermaidSource) element.dataset.mermaidSource = element.textContent || '';
      mermaidModule ||= (await import('mermaid')).default;
      mermaidModule.initialize({ startOnLoad:false, securityLevel:'strict', theme:getTheme(), fontFamily:'system-ui' });
      element.removeAttribute('data-processed');
      element.textContent = element.dataset.mermaidSource;
      await mermaidModule.run({ nodes:[element], suppressErrors:true });
      rendered.add(element);
    } catch { element.closest('figure')?.querySelector('figcaption')?.replaceChildren(document.createTextNode('图示未能渲染，保留源码供阅读。')); }
  };
  const observer=new IntersectionObserver((entries) => { for (const entry of entries) if(entry.isIntersecting){ observer.unobserve(entry.target); render(entry.target as HTMLElement); } },{rootMargin:'200px'});
  diagrams.forEach((diagram) => observer.observe(diagram));
  window.addEventListener('site-theme-change', () => {
    for (const diagram of rendered) render(diagram);
  });
}
