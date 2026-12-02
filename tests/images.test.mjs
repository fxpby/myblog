import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { loadVault } from '../src/lib/vault.mjs';
import { writeMediaAssets, savePreparedImages } from '../src/lib/images.mjs';
import { renderMarkdown } from '../src/lib/markdown.mjs';
import { renderBase } from '../src/lib/base-view.mjs';
import { exportVault } from '../scripts/export-content.mjs';
import { syncOssImages } from '../src/lib/oss-images.mjs';

const digest=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
test('renaming an image reuses content variants while editing its pixels creates new versions',async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'image-fingerprint-'));
  try{
    const first=path.join(temp,'first.jpg');const renamed=path.join(temp,'renamed.jpg');
    await sharp({create:{width:80,height:60,channels:3,background:'#884422'}}).jpeg().toFile(first);
    fs.copyFileSync(first,renamed);
    const a=await writeMediaAssets([{path:'Assets/first.jpg',source:first}],path.join(temp,'one'),{mappingFile:false});
    const b=await writeMediaAssets([{path:'Assets/renamed.jpg',source:renamed}],path.join(temp,'two'),{mappingFile:false});
    assert.equal(a.images.get('Assets/first.jpg').variants[0].name,b.images.get('Assets/renamed.jpg').variants[0].name);
    await sharp({create:{width:80,height:60,channels:3,background:'#224488'}}).jpeg().toFile(renamed);
    const c=await writeMediaAssets([{path:'Assets/renamed.jpg',source:renamed}],path.join(temp,'three'),{mappingFile:false});
    assert.notEqual(a.images.get('Assets/first.jpg').variants[0].name,c.images.get('Assets/renamed.jpg').variants[0].name);
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});

test('optimized images preserve originals, orientation and links through a fresh exported build',async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'vault-images-'));const root=path.join(temp,'vault');
  const write=(rel,text)=>{const file=path.join(root,rel);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,text);return file;};
  const policy={includeDirs:['Public'],excludeDirs:['Assets/private.jpg'],assetDirs:['Assets']};
  try{
    const photo=write('Assets/photo.jpg','');
    await sharp({create:{width:2400,height:1600,channels:3,background:'#a56734'}}).withMetadata({orientation:6}).jpeg({quality:95}).toFile(photo);
    const small=write('Assets/small.png','');await sharp({create:{width:90,height:60,channels:4,background:'#11223388'}}).png().toFile(small);
    write('Assets/private.jpg',fs.readFileSync(photo));
    write('Public/meal.md','---\ntitle: A meal\ncover: "[[Assets/photo.jpg]]"\nkind: meal\n---\n![[photo.jpg|320]]\n![Small](../Assets/small.png)\n![[Assets/private.jpg]]');
    const original=digest(photo);let vault=loadVault(root,policy);
    assert.equal(vault.assets.length,2);
    const web=path.join(temp,'web');fs.mkdirSync(web);
    const prepared=await writeMediaAssets(vault.assets,web,{mappingFile:false});
    savePreparedImages(root,vault.assets,prepared.images);vault=loadVault(root,policy);
    const note=vault.notes[0];const image=vault.resolveImage('[[Assets/photo.jpg]]',note);
    assert.equal(image.width,1280);assert.equal(image.height,1920);
    assert.ok(image.src.endsWith('.webp'));assert.ok(image.srcset.includes('320w'));
    assert.equal(fs.existsSync(path.join(web,'Assets/photo.jpg')),false);
    assert.equal(digest(photo),original);
    const smallImage=prepared.images.get('Assets/small.png');assert.equal(smallImage.variants.length,1);assert.equal(smallImage.variants[0].width,90);
    const metadata=await sharp(prepared.images.get('Assets/photo.jpg').variants.at(-1).source).metadata();
    assert.equal(metadata.orientation,undefined);assert.equal(metadata.format,'webp');
    const html=await renderMarkdown(note.body,note,vault);
    for(const text of ['srcset=','sizes=','width="1280"','height="1920"','max-width:min(100%,320px)'])assert.ok(html.includes(text),text);
    assert.equal(html.includes('private.jpg'),false);
    const cards=renderBase({config:{views:[{type:'cards',name:'All',image:'cover'}]}},vault);
    assert.ok(cards.includes('srcset='));assert.equal(cards.includes('1920w'),false);
    const output=path.join(temp,'snapshot');await exportVault(vault,output);
    assert.equal(fs.existsSync(path.join(output,'Assets/photo.jpg')),false);
    assert.equal(fs.existsSync(path.join(output,'.vault-media.json')),true);
    const restored=loadVault(output,policy);
    assert.ok(restored.resolveAsset('photo.jpg',restored.notes[0]).endsWith('.webp'));
    const second=path.join(temp,'second');fs.mkdirSync(second);
    const reused=await writeMediaAssets(restored.assets,second,{mappingFile:false});
    assert.deepEqual([...reused.images.values()].flatMap(i=>i.variants.map(v=>v.name)).sort(),[...prepared.images.values()].flatMap(i=>i.variants.map(v=>v.name)).sort());
    assert.equal(digest(photo),original);
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});

test('OSS mapping resumes uploads, reuses hashes and works without local images or credentials',async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'oss-images-'));const file=path.join(temp,'map.json');
  try{
    const input=path.join(temp,'input.webp');await sharp({create:{width:40,height:30,channels:3,background:'#5a794a'}}).webp().toFile(input);
    const bytes=fs.statSync(input).size;const name='a'.repeat(24)+'-40.webp';
    const image={originalBytes:5000,variants:[{name,source:input,width:40,height:30,bytes}]};
    const config={bucket:'test-bucket',region:'oss-cn-beijing',prefix:'blog/web-images',baseUrl:'https://test-bucket.oss-cn-beijing.aliyuncs.com',accessKeyId:'TEST_NOT_A_REAL_KEY',accessKeySecret:'TEST_NOT_A_REAL_SECRET'};
    let uploads=0,heads=0,publicReads=0;
    const client={head:async()=>{heads++;throw Object.assign(new Error('missing'),{status:404});},put:async(key,source,options)=>{uploads++;assert.ok(key.endsWith('.webp'));assert.equal(source,input);assert.equal(options.headers['x-oss-forbid-overwrite'],'true');}};
    const fetchImpl=async()=>{publicReads++;return {ok:true,status:200,headers:new Headers({'content-length':String(bytes)})};};
    const images=new Map([['Assets/first.jpg',image]]);
    assert.deepEqual(await syncOssImages(images,{config,mappingFile:file,client,fetchImpl}),{uploaded:1,reused:0});
    assert.deepEqual(await syncOssImages(images,{config,mappingFile:file,client,fetchImpl}),{uploaded:0,reused:1});
    assert.equal(uploads,1);assert.equal(heads,1);assert.equal(publicReads,1);
    const mapping=fs.readFileSync(file,'utf8');assert.equal(mapping.includes(config.accessKeyId),false);assert.equal(mapping.includes(config.accessKeySecret),false);
    const vault=path.join(temp,'vault');fs.mkdirSync(path.join(vault,'Public'),{recursive:true});
    fs.writeFileSync(path.join(vault,'Public/note.md'),'# Public\n![[Assets/first.jpg]]');
    const assetsDir=path.join(vault,'Assets');fs.mkdirSync(assetsDir);fs.copyFileSync(input,path.join(assetsDir,'first.jpg'));
    // A remote-only snapshot keeps the original alias but carries no binary copy.
    const snapshot=path.join(temp,'remote');fs.mkdirSync(snapshot);
    const result=await writeMediaAssets([{path:'Assets/first.jpg',source:input,image}],snapshot,{snapshot:true,mappingFile:false});
    fs.mkdirSync(path.join(snapshot,'Public'));fs.copyFileSync(path.join(vault,'Public/note.md'),path.join(snapshot,'Public/note.md'));
    assert.equal(fs.existsSync(path.join(snapshot,'.vault-media')),false);
    const restored=loadVault(snapshot,{includeDirs:['Public'],assetDirs:['Assets']});
    assert.ok(restored.resolveImage('Assets/first.jpg',restored.notes[0]).src.startsWith('https://test-bucket.'));
    assert.equal(result.stats.images,1);
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
