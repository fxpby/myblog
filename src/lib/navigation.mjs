import path from 'node:path';
import { encodePath, array, recordDate } from './utils.mjs';
import { knowledgeTopics, folderLabels } from '../../navigation.config.mjs';
import legacyFolders from '../../legacy-folders.config.json' with {type:'json'};
import { kitchen } from '../../kitchen.config.mjs';
import { kitchenBase, kitchenNotes } from './kitchen.mjs';

const inside = (file, root) => file === root || file.startsWith(root + '/');
export function compareNotes(a,b) {
  const intro = (note) => /^(?:index|_index|00(?:[\s._-]|$))/i.test(note.file.basename);
  if (intro(a) !== intro(b)) return intro(a) ? -1 : 1;
  const aOrder = Number.isFinite(a.data.order) ? a.data.order : Infinity;
  const bOrder = Number.isFinite(b.data.order) ? b.data.order : Infinity;
  if (aOrder !== bOrder) return aOrder - bOrder;
  return a.file.basename.localeCompare(b.file.basename,'zh-CN',{numeric:true}) || a.path.localeCompare(b.path);
}

export function buildKnowledge(vault, configs = knowledgeTopics, aliases = folderLabels) {
  if(new Set(configs.map((topic)=>topic.slug)).size!==configs.length) throw new Error('知识主题 slug 重复');
  return configs.map((topic) => {
    if(!/^[a-z0-9-]+$/.test(topic.slug)) throw new Error('主题 slug 需要小写字母、数字或连字符');
    const roots=(topic.roots || []).map((root)=>root.replace(/\/$/,''));
    const notes=vault.notes.filter((note) => (topic.kinds || ['note']).includes(note.kind) && (roots.some((root)=>inside(note.path,root)) || array(note.data.topics).some((value)=>value===topic.slug || value===topic.title)));
    const folders=new Map();
    const ensure=(relative) => {
      if(folders.has(relative))return folders.get(relative);
      const name=relative ? relative.split('/').at(-1) : topic.title;
      const legacy=roots.map(root=>legacyFolders[root.replace(/^Atlas\/Notes\//,'')+'/'+relative]).find(Boolean);
      const folder={ path:relative, title:relative ? legacy?.label || aliases[relative] || aliases[name] || name : topic.title, order:legacy?.position, href:`/knowledge/${topic.slug}/`+(relative?encodePath(relative)+'/':''), notes:[], children:[], totalNotes:0, intro:null };
      folders.set(relative,folder);
      if(relative){ const parent=path.posix.dirname(relative);ensure(parent==='.'?'':parent).children.push(folder); }
      return folder;
    };
    ensure('');
    for(const note of notes){
      const source=roots.filter((root)=>inside(note.path,root)).sort((a,b)=>b.length-a.length)[0];
      const relative=source ? note.path.slice(source.length+1) : note.file.basename+'.md';
      const dir=path.posix.dirname(relative);ensure(dir==='.'?'':dir).notes.push(note);
    }
    const count=(folder)=>{
      folder.notes.sort(compareNotes);
      folder.children.sort((a,b)=>(a.order ?? Infinity)-(b.order ?? Infinity) || a.title.localeCompare(b.title,'zh-CN',{numeric:true}));
      folder.totalNotes=folder.notes.length+folder.children.reduce((sum,child)=>sum+count(child),0);
      folder.intro=folder.notes.find((note)=>/^(?:index|_index|00(?:[\s._-]|$))/i.test(note.file.basename)) || null;
      return folder.totalNotes;
    };
    count(folders.get(''));
    return {...topic, href:`/knowledge/${topic.slug}/`, notes, folders, root:folders.get('')};
  });
}

export function readingContext(note, vault, models = buildKnowledge(vault)) {
  const candidates=models.filter((topic)=>topic.notes.some((item)=>item.path===note.path));
  const topic=candidates.find((item)=>item.slug===note.data.nav_topic) || candidates[0];
  if(topic){
    const folder=[...topic.folders.values()].find((folder)=>folder.notes.some((item)=>item.path===note.path));
    const crumbs=[{title:'知识库',href:'/knowledge/'},{title:topic.title,href:topic.href}];
    if(folder?.path){const parts=folder.path.split('/');parts.forEach((_,i)=>{const target=topic.folders.get(parts.slice(0,i+1).join('/'));crumbs.push({title:target.title,href:target.href});});}
    return {title:topic.title,href:topic.href,topic,folder,crumbs,notes:topic.notes};
  }
  if(kitchen.kinds.includes(note.kind)){
    const href=kitchenBase(vault)?.href || kitchen.href;
    return {title:kitchen.title,href,topic:null,crumbs:[{title:kitchen.title,href}],notes:kitchenNotes(vault)};
  }
  const contexts={book:['书架','/library/books/'],movie:['影视','/library/movies/'],essay:['随笔','/essays/'],status:['动态','/status/'],daily:['公开日记','/journal/?kind=daily'],monthly:['月度回顾','/journal/?kind=monthly'],yearly:['年度回顾','/journal/?kind=yearly']};
  const [title,href]=contexts[note.kind] || ['关联笔记','/notes/'];
  const notes=contexts[note.kind] ? vault.notes.filter((candidate)=>candidate.kind===note.kind) : [...new Set([...note.links,...note.backlinks])].map((key)=>vault.byFile.get(key)).filter(Boolean);
  return {title,href,topic:null,crumbs:[{title,href}],notes};
}

export function calendarPeriod(file, data = {}) {
  const match=file.match(/(?:^|\/)Calendar\/(Daily|Monthly|Yearly)\/(?:.*\/)?([^/]+)\.md$/i);
  if(!match)return null;
  const kinds={daily:'daily',monthly:'monthly',yearly:'yearly'};const kind=kinds[match[1].toLowerCase()];
  const pattern=kind==='daily'?/^\d{4}-\d{2}-\d{2}$/ : kind==='monthly'?/^\d{4}-\d{2}$/ : /^\d{4}$/;
  const supplied=typeof data.period==='string'?data.period:match[2];
  const period=pattern.test(supplied)?supplied:null;
  if(period){
    const year=Number(period.slice(0,4)),month=Number(period.slice(5,7)),day=Number(period.slice(8,10));
    if((kind!=='yearly'&&(month<1||month>12)) || (kind==='daily'&&(day<1||day>new Date(Date.UTC(year,month,0)).getUTCDate()))) return null;
  }
  return {kind,period};
}

export function journalEntries(vault) {
  const kinds=['status','essay','daily','monthly','yearly'];
  return vault.notes.filter((note)=>kinds.includes(note.kind)).map((note)=>{
    const period=note.calendar?.period;
    const date=recordDate(note) || null;
    const sortKey=date || period || '';
    const label=period ? note.calendar.kind==='yearly'?`${period} 年` : note.calendar.kind==='monthly'?`${period.slice(0,4)} 年 ${Number(period.slice(5))} 月` : period.replaceAll('-','.') : date ? date.slice(0,10).replaceAll('-','.') : '日期未记录';
    return {note,period,sortKey,label,year:(date||period||'').slice(0,4)||'日期未记录'};
  }).sort((a,b)=>b.sortKey.localeCompare(a.sortKey)||a.note.title.localeCompare(b.note.title,'zh-CN'));
}
