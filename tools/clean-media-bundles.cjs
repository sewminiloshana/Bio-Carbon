// Remove only stale generated text bundles, never source media or renditions.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');const pages=['index.html','404.html',...['about','technology','products','projects','partnerships','contact','privacy'].map(p=>p+'/index.html')].map(p=>fs.readFileSync(path.join(root,p),'utf8')).join('\n');
const dir=path.join(root,'assets','optimized');let count=0;for(const name of fs.readdirSync(dir)){if(/^site(?:-home)?-[a-f0-9]+\.(?:css|js)$/.test(name)&&!pages.includes(name)){fs.unlinkSync(path.join(dir,name));count++;}}console.log('Removed',count,'stale generated bundles');
