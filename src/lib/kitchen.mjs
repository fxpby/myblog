import { kitchen } from '../../kitchen.config.mjs';
import { queryBase } from './expressions.mjs';

export function kitchenBase(vault) {
  return vault.bases.find(base=>base.path===kitchen.basePath || base.slug===kitchen.slug);
}

export function kitchenNotes(vault) {
  const base=kitchenBase(vault);
  return base ? queryBase(base.config,{type:'list'},vault.notes) : vault.notes.filter(note=>kitchen.kinds.includes(note.kind));
}
