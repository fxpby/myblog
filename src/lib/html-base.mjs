import { parse, serialize } from 'parse5';
import { normalizeBase, withBase } from './paths.mjs';

const urlAttributes = new Set(['href', 'src', 'action', 'poster', 'component-url', 'renderer-url', 'before-hydration-url']);
export function htmlWithBase(html, base) {
  if (normalizeBase(base) === '/') return html;
  const document = parse(html);
  function visit(node) {
    for (const attribute of node.attrs || []) {
      if (urlAttributes.has(attribute.name)) attribute.value = withBase(attribute.value, base);
      if (attribute.name === 'srcset') attribute.value = attribute.value.replace(/(^|,\s*)(\/(?!\/)[^\s,]+)/g, (_, separator, url) => separator + withBase(url, base));
      if (node.tagName === 'meta' && node.attrs.some((attr) => attr.name === 'http-equiv' && attr.value.toLowerCase() === 'refresh') && attribute.name === 'content') {
        attribute.value = attribute.value.replace(/(\burl\s*=\s*)(\/(?!\/)[^\s]+)/i, (_, before, url) => before + withBase(url, base));
      }
    }
    for (const child of node.childNodes || []) visit(child);
    if (node.content) visit(node.content);
  }
  visit(document);
  return serialize(document);
}
