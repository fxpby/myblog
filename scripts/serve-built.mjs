/** Dependency-free local server for the included static preview. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve('dist');const port=Number(process.env.PORT || 4321);
if(!fs.existsSync(path.join(root,'index.html'))){ console.error('没有找到 dist，请先运行 npm run build。');process.exit(1); }
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.xml':'application/xml; charset=utf-8','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2','.woff':'font/woff','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
const server=http.createServer((request,response)=>{
  try{
    const url=new URL(request.url || '/','http://localhost');
    const relative=decodeURIComponent(url.pathname);
    let file=path.resolve(root,'.'+relative);
    if(file!==root&&!file.startsWith(root+path.sep)){response.writeHead(403);response.end();return;}
    if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
    const found=fs.existsSync(file)&&fs.statSync(file).isFile();
    if(!found)file=path.join(root,'404.html');
    response.writeHead(found?200:404,{'Content-Type':mime[path.extname(file)] || 'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});
    if(request.method==='HEAD')response.end();else fs.createReadStream(file).pipe(response);
  }catch{response.writeHead(400);response.end('Invalid request');}
});
server.on('error',(error)=>{console.error(error.code==='EADDRINUSE'?`端口 ${port} 已被使用，可先关闭其他预览服务，或设置 PORT。`:error.message);process.exit(1);});
server.listen(port,'127.0.0.1',()=>console.log(`拾间预览已启动：http://127.0.0.1:${port}/\n按 Ctrl+C 停止。`));
