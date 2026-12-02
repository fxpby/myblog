import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export const imageMapFile=()=>path.resolve('image-map.json');
export function readImageMap(file=imageMapFile()) {
  if(!fs.existsSync(file))return {version:1,objects:{}};
  const map=JSON.parse(fs.readFileSync(file,'utf8'));
  if(map.version!==1 || !map.objects || typeof map.objects!=='object')throw new Error('image-map.json 格式无效');
  return map;
}
export function saveImageMap(map,file=imageMapFile()) {
  const temporary=file+'.'+randomUUID()+'.tmp';
  fs.writeFileSync(temporary,JSON.stringify(map,null,2)+'\n');fs.renameSync(temporary,file);
}
export function applyImageMap(images,file=imageMapFile()) {
  const map=readImageMap(file);
  for(const image of images.values())for(const variant of image.variants){
    const entry=map.objects[variant.name];
    if(entry && entry.bytes===variant.bytes && entry.width===variant.width && entry.height===variant.height){
      const url=new URL(entry.url);
      if(url.protocol!=='https:' || url.username || url.password)throw new Error('图片映射只允许无凭据的 HTTPS 链接');
      variant.url=entry.url;
    }
  }
}
