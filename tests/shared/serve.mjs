import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root=process.argv[2], port=+process.argv[3];
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.mp3':'audio/mpeg','.wav':'audio/wav','.json':'application/json','.ttf':'font/ttf','.woff2':'font/woff2','.jpg':'image/jpeg','.glb':'model/gltf-binary'};
http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(port);
