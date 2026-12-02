import { escape as e } from './utils.mjs';

export function imageHtml(raw,note,vault,{kind='body',alt='',className='',style=''}={}) {
  const image=vault.resolveImage?.(raw,note,{kind}) || {src:vault.resolveAsset(raw,note)};
  if(!image?.src)return null;
  const sizes=kind==='card'?'(max-width: 720px) calc((100vw - 50px) / 2), 360px':'(max-width: 720px) calc(100vw - 36px), 840px';
  return `<img src="${e(image.src)}" alt="${e(alt)}" loading="lazy" decoding="async"${image.srcset?` srcset="${e(image.srcset)}" sizes="${sizes}" width="${image.width}" height="${image.height}"`:''}${className?` class="${e(className)}"`:''}${style?` style="${e(style)}"`:''}>`;
}
