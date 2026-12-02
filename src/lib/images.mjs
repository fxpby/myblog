import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { imageConfig } from '../../image.config.mjs';
import { applyImageMap } from './image-map.mjs';

const cacheRoot=path.resolve('.cache/vault-images');
const raster=/\.(?:jpe?g|png|webp|avif)$/i;
const variantName=/^[a-f0-9]{24}-\d+\.webp$/;
const hash=value=>createHash('sha256').update(value).digest('hex').slice(0,24);
const stamp=file=>{if(/^https:\/\//.test(file))return file;const stat=fs.statSync(file);return `${stat.size}:${stat.mtimeMs}`;};
const catalogFile=root=>path.join(cacheRoot,'catalogs',hash(fs.realpathSync(root))+'.json');
const webUrl=variant=>variant.url || '/_vault/_images/'+variant.name;
function writeJson(file,value){fs.mkdirSync(path.dirname(file),{recursive:true});const temp=file+'.'+randomUUID()+'.tmp';fs.writeFileSync(temp,JSON.stringify(value,null,2)+'\n');fs.renameSync(temp,file);}

export function readSnapshotImages(root) {
  const file=path.join(root,'.vault-media.json');
  if(!fs.existsSync(file))return new Map();
  const manifest=JSON.parse(fs.readFileSync(file,'utf8'));
  if(manifest.version!==1 || !manifest.images || typeof manifest.images!=='object')throw new Error('公开图片清单格式无效');
  const realRoot=fs.realpathSync(root);const images=new Map();
  if(fs.existsSync(path.join(root,'.vault-media')) && fs.lstatSync(path.join(root,'.vault-media')).isSymbolicLink())throw new Error('图片清单不能使用符号链接目录');
  for(const [alias,entry] of Object.entries(manifest.images)){
    if(!raster.test(alias) || alias.startsWith('/') || alias.includes('\\') || alias.includes(':') || alias.includes('\0') || alias.split('/').some(part=>part==='..'||part.startsWith('.')))throw new Error('公开图片别名无效');
    if(!Array.isArray(entry.variants) || !entry.variants.length)throw new Error(`图片缺少尺寸：${alias}`);
    const variants=entry.variants.map(variant=>{
      if(!variantName.test(variant.name) || !Number.isInteger(variant.width) || variant.width<1 || !Number.isInteger(variant.height) || variant.height<1)throw new Error(`图片尺寸清单无效：${alias}`);
      if(variant.url){
        const url=new URL(variant.url);
        if(url.protocol!=='https:' || url.username || url.password)throw new Error('图片清单只能使用无凭据的 HTTPS 链接');
        return {...variant};
      }
      const source=path.join(root,'.vault-media',variant.name);
      if(fs.lstatSync(source).isSymbolicLink() || !fs.realpathSync(source).startsWith(realRoot+path.sep))throw new Error('图片清单不能越过快照目录');
      return {...variant,source,bytes:fs.statSync(source).size};
    }).sort((a,b)=>a.width-b.width);
    images.set(alias,{originalBytes:entry.originalBytes,variants,source:variants.at(-1).source || variants.at(-1).url});
  }
  return images;
}

export function preparedImages(root,assets) {
  const result=new Map(assets.filter(asset=>asset.image).map(asset=>[asset.path,asset.image]));
  const file=catalogFile(root);
  if(!fs.existsSync(file))return result;
  const catalog=JSON.parse(fs.readFileSync(file,'utf8'));
  for(const asset of assets){
    const entry=catalog[asset.path];
    if(result.has(asset.path) || !entry || entry.source!==asset.source || entry.stamp!==stamp(asset.source))continue;
    if(entry.image.variants.every(variant=>variant.url || fs.existsSync(variant.source)))result.set(asset.path,entry.image);
  }
  return result;
}

async function optimize(asset) {
  if(asset.image)return asset.image; // Exported variants are reused without recompression.
  if(!raster.test(asset.path))return null;
  const input=fs.readFileSync(asset.source);const metadata=await sharp(input).metadata();
  if((metadata.pages || 1)>1)return null; // Preserve animation.
  const key=hash(Buffer.concat([Buffer.from(JSON.stringify({imageConfig,sharp:sharp.versions.sharp})),input]));
  const metadataFile=path.join(cacheRoot,'variants',key+'.json');
  if(fs.existsSync(metadataFile)){
    const cached=JSON.parse(fs.readFileSync(metadataFile,'utf8'));
    if(cached.variants.every(variant=>fs.existsSync(variant.source)))return cached;
  }
  const maxEdge=Math.max(metadata.width,metadata.height);
  const sizes=[...new Set(imageConfig.sizes.map(size=>Math.min(size,maxEdge)))];
  const variants=[];
  for(const size of sizes){
    const name=`${key}-${size}.webp`;const source=path.join(cacheRoot,'variants',name);
    fs.mkdirSync(path.dirname(source),{recursive:true});const temporary=source+'.'+randomUUID()+'.tmp';
    const info=await sharp(input).autoOrient().resize({width:size,height:size,fit:'inside',withoutEnlargement:true}).webp({quality:imageConfig.quality,effort:4}).toFile(temporary);
    fs.renameSync(temporary,source);
    variants.push({name,source,width:info.width,height:info.height,bytes:info.size});
  }
  const image={originalBytes:input.length,variants:variants.sort((a,b)=>a.width-b.width)};
  writeJson(metadataFile,image);return image;
}

export async function writeMediaAssets(assets,target,{snapshot=false,beforeCopy,mappingFile}={}) {
  const images=new Map();let cursor=0;
  await Promise.all(Array.from({length:Math.min(imageConfig.concurrency,assets.length)},async()=>{
    while(cursor<assets.length){const asset=assets[cursor++];const image=await optimize(asset);if(image)images.set(asset.path,image);}
  }));
  if(beforeCopy)await beforeCopy(images);
  if(mappingFile!==false)applyImageMap(images,mappingFile);
  const copied=new Set();const exported={version:1,images:{}};
  const stats={images:images.size,originalBytes:0,optimizedBytes:0,variants:0};
  for(const asset of assets){
    const image=images.get(asset.path);
    if(!image){const to=path.join(target,asset.path);fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(asset.source,to);continue;}
    stats.originalBytes+=image.originalBytes || 0;
    for(const variant of image.variants){
      if(copied.has(variant.name))continue;
      if(!variant.url){
        const to=path.join(target,snapshot?'.vault-media':'_images',variant.name);
        fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(variant.source,to);
      }
      copied.add(variant.name);stats.optimizedBytes+=variant.bytes;stats.variants++;
    }
    exported.images[asset.path]={originalBytes:image.originalBytes,variants:image.variants.map(({name,width,height,bytes,url})=>({name,width,height,bytes,...(url?{url}:{})}))};
  }
  if(snapshot && images.size)writeJson(path.join(target,'.vault-media.json'),exported);
  return {images,stats};
}

export function savePreparedImages(root,assets,images) {
  writeJson(catalogFile(root),Object.fromEntries(assets.filter(asset=>images.has(asset.path)).map(asset=>[asset.path,{source:asset.source,stamp:stamp(asset.source),image:images.get(asset.path)}])));
}

export function imageSource(image,kind='body') {
  const max=kind==='card'?960:1920;
  const variants=image.variants.filter(variant=>Math.max(variant.width,variant.height)<=max);
  if(!variants.length)variants.push(image.variants[0]);
  const selected=kind==='card'?variants[0]:variants.at(-1);
  return {src:webUrl(selected),width:selected.width,height:selected.height,srcset:variants.map(variant=>`${webUrl(variant)} ${variant.width}w`).join(', ')};
}

export const fullImageUrl=image=>webUrl(image.variants.at(-1));
