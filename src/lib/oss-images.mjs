import fs from 'node:fs';
import path from 'node:path';
import { readImageMap, saveImageMap, imageMapFile } from './image-map.mjs';

export function readOssConfig(file=path.resolve('oss.json')) {
  let raw;
  try{raw=JSON.parse(fs.readFileSync(file,'utf8'));}catch{throw new Error('无法读取有效的 oss.json，请在本地检查 JSON 格式');}
  const value=raw.aliyun || raw;
  for(const key of ['accessKeyId','accessKeySecret','bucket'])if(typeof value[key]!=='string' || !value[key].trim())throw new Error(`OSS 配置缺少 ${key}`);
  const region=String(value.region || value.area || '').trim();
  if(!/^oss-[a-z0-9-]+$/.test(region))throw new Error('OSS area/region 应为 oss-cn-beijing 这样的地域标识');
  if(!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(value.bucket))throw new Error('OSS bucket 格式无效');
  const prefix=String(value.path || 'blog-vault').replace(/^\/+|\/+$/g,'')+'/web-images';
  if(prefix.includes('\\') || prefix.includes('\0') || prefix.split('/').includes('..') || /[?#]/.test(prefix))throw new Error('OSS path 必须是对象前缀');
  const baseUrl=String(value.customUrl || `https://${value.bucket}.${region}.aliyuncs.com`).replace(/\/+$/,'');
  const url=new URL(baseUrl);
  if(url.protocol!=='https:' || url.username || url.password || url.search || url.hash)throw new Error('OSS customUrl 应为无凭据的 HTTPS 域名');
  return {accessKeyId:value.accessKeyId,accessKeySecret:value.accessKeySecret,bucket:value.bucket,region,prefix,baseUrl};
}

export async function syncOssImages(images,{config=readOssConfig(),mappingFile=imageMapFile(),client,fetchImpl=fetch,referer='https://serendipityhaven.com'}={}) {
  const map=readImageMap(mappingFile);const stats={uploaded:0,reused:0};
  const scope=`${config.bucket}/${config.region}/${config.prefix}/${config.baseUrl}`;
  if(!client){
    const {default:OSS}=await import('ali-oss');
    client=new OSS({accessKeyId:config.accessKeyId,accessKeySecret:config.accessKeySecret,bucket:config.bucket,region:config.region,endpoint:`https://${config.region}.aliyuncs.com`,authorizationV4:true,secure:true,timeout:30000});
  }
  const variants=[...new Map([...images.values()].flatMap(image=>image.variants).map(variant=>[variant.name,variant])).values()];
  for(const variant of variants){
    const key=config.prefix+'/'+variant.name;
    const url=config.baseUrl+'/'+key.split('/').map(encodeURIComponent).join('/');
    const previous=map.objects[variant.name];
    if(previous?.scope===scope && previous.url===url && previous.bytes===variant.bytes){
      variant.url=url;stats.reused++;continue;
    }
    try{
      let exists=false;
      try{
        const result=await client.head(key);
        const size=Number(result.res.headers['content-length']);
        if(size!==variant.bytes)throw new Error('远端同名对象大小不同，拒绝覆盖');
        exists=true;
      }catch(error){if(error.status!==404 && error.code!=='NoSuchKey')throw error;}
      if(!exists){
        if(!variant.source)throw new Error('需要完整 Vault 或本地压缩缓存才能上传缺少的图片');
        await client.put(key,variant.source,{headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=31536000, immutable','x-oss-object-acl':'public-read','x-oss-forbid-overwrite':'true'}});
      }
      const response=await fetchImpl(url,{method:'HEAD',headers:{Referer:referer},redirect:'error',signal:AbortSignal.timeout(20000)});
      if(!response.ok || Number(response.headers.get('content-length'))!==variant.bytes)throw new Error(`图片匿名访问检查失败，HTTP ${response.status}`);
      map.objects[variant.name]={scope,key,url,width:variant.width,height:variant.height,bytes:variant.bytes};
      saveImageMap(map,mappingFile);variant.url=url;
      if(exists)stats.reused++;else stats.uploaded++;
    }catch(error){
      // SDK errors can contain signed request headers. Never forward the raw error.
      const reason=error.code || (error.status?`HTTP ${error.status}`:'请求或公开访问检查失败');
      throw new Error(`OSS 图片同步失败：${variant.name}（${reason}）。已成功的映射已保存，可修复配置后重试。`);
    }
  }
  // Apply URLs to all aliases of the same content.
  for(const image of images.values())for(const variant of image.variants)variant.url=map.objects[variant.name]?.url || variant.url;
  return stats;
}
