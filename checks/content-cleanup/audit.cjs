const fs=require('fs');
const norm=s=>s.replace(/<br\s*\/?\s*>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&#(?:8599|8594);|&rarr;/g,'').replace(/&rsquo;/g,"'").replace(/\s+/g,' ').trim();
const report={};
for(const file of fs.readdirSync('pages').filter(p=>p.endsWith('.html'))){
 const s=fs.readFileSync('pages/'+file,'utf8');const originalPath='checks/content-cleanup/original/'+file;
 const original=fs.existsSync(originalPath)?norm(fs.readFileSync(originalPath,'utf8')):'';
 const blocks=[...s.matchAll(/<(h[1-3]|p|dd|li|figcaption)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(m=>({tag:m[1],text:norm(m[2])}));
 report[file]={duplicates:blocks.filter((b,i)=>b.text.length>35&&blocks.findIndex(a=>a.text===b.text)<i),notVerbatimInArchive:blocks.filter(b=>b.text.length>35&&!original.includes(b.text))};
}
fs.writeFileSync('checks/content-cleanup/audit.json',JSON.stringify(report,null,2));
for(const [p,r] of Object.entries(report))console.log(p,'DUPLICATES:',JSON.stringify(r.duplicates),'NOT VERBATIM:',JSON.stringify(r.notVerbatimInArchive));
