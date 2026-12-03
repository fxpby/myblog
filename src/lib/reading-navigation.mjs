import path from 'node:path';
import { compareNotes, journalEntries, readingContext } from './navigation.mjs';
import { kitchen } from '../../kitchen.config.mjs';

// Like my-brain's ArticleLayout: the current column, optionally its small parent,
// then the column's own notes followed by its ordered child columns.
function flattenColumn(folder) {
  return [...folder.notes, ...folder.children.flatMap(flattenColumn)];
}

export function readingPager(note, vault, context = readingContext(note, vault)) {
  let sequence; let scope = context.title;
  if (context.topic) {
    let folder = context.folder || [...context.topic.folders.values()].find((folder) => folder.notes.some((item) => item.path === note.path));
    if (folder?.path) {
      const parentPath = path.posix.dirname(folder.path);
      const parent = parentPath !== '.' ? context.topic.folders.get(parentPath) : null;
      // Keep the sequence inside a column, rather than expanding into a whole topic.
      if (parent && parent.totalNotes <= 60) folder = parent;
    }
    sequence = folder ? flattenColumn(folder) : [];
    scope = folder?.title || scope;
  } else if (kitchen.kinds.includes(note.kind)) {
    sequence = context.notes;
  } else if (['essay', 'status', 'daily', 'monthly', 'yearly'].includes(note.kind)) {
    sequence = journalEntries(vault).filter((entry) => entry.note.kind === note.kind).map((entry) => entry.note);
  } else if (['book', 'movie'].includes(note.kind)) {
    sequence = [...context.notes].sort(compareNotes);
  } else {
    // Related links may cross topics; they are not a chapter sequence.
    sequence = vault.notes.filter((item) => item.kind === note.kind && item.file.folder === note.file.folder).sort(compareNotes);
    scope = path.posix.basename(note.file.folder) || scope;
  }
  const publicPaths = new Set(vault.notes.map((item) => item.path));
  const seen = new Set();
  sequence = sequence.filter((item) => {
    if (!publicPaths.has(item.path) || seen.has(item.path)) return false;
    seen.add(item.path);
    return true;
  });
  const index = sequence.findIndex((item) => item.path === note.path);
  return {
    previous: index > 0 ? sequence[index - 1] : null,
    next: index >= 0 ? sequence[index + 1] || null : null,
    scope,
    position: index >= 0 ? index + 1 : 0,
    total: sequence.length,
  };
}
