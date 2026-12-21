// Dependency-free preview with byte ranges, matching static CDN delivery.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),port=Number(process.argv[2]||4173),snapshot=process.argv[3];
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.avif':'image/avif','.webp':'image/webp','.svg':'image/svg+xml','.mp4':'video/mp4','.ico':'image/x-icon'};
http.createServer((req,res)=>{try{
 const url=new URL(req.url,'http://localhost');let name=decodeURIComponent(url.pathname).replace(/^\/+/,''),file=path.resolve(root,name);
 if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403).end();return;}
 if(fs.existsSync(file)&&fs.statSync(file).isDirectory()){if(!url.pathname.endsWith('/')){res.writeHead(301,{Location:url.pathname+'/'+url.search}).end();return;}name=path.join(name,'index.html');}
 if(snapshot&&fs.existsSync(path.join(snapshot,name)))file=path.join(snapshot,name);else file=path.join(root,name);
 if(!fs.existsSync(file)){res.writeHead(404).end('Not found');return;}
 const stat=fs.statSync(file),type=types[path.extname(file).toLowerCase()]||'application/octet-stream';
 const headers={'Content-Type':type,'Accept-Ranges':'bytes','Cache-Control':name.includes('optimized')?'public,max-age=31536000,immutable':'public,max-age=0,must-revalidate'};
 const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
 if(range){const start=Number(range[1]),end=Math.min(Number(range[2]||stat.size-1),stat.size-1);if(start>=stat.size){res.writeHead(416,{'Content-Range':`bytes */${stat.size}`}).end();return;}res.writeHead(206,{...headers,'Content-Range':`bytes ${start}-${end}/${stat.size}`,'Content-Length':end-start+1});fs.createReadStream(file,{start,end}).pipe(res);return;}
 if(/text|javascript|json|svg/.test(type)&&/gzip/.test(req.headers['accept-encoding']||'')){res.writeHead(200,{...headers,'Content-Encoding':'gzip',Vary:'Accept-Encoding'});fs.createReadStream(file).pipe(zlib.createGzip()).pipe(res);}
 else{res.writeHead(200,{...headers,'Content-Length':stat.size});fs.createReadStream(file).pipe(res);}
 }catch(e){res.writeHead(500).end(e.message);}
}).listen(port,'127.0.0.1',()=>console.log(`Preview http://localhost:${port}`));
