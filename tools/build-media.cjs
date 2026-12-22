// Static HTML/media delivery transform. No packages are needed for normal builds.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),manifest=JSON.parse(fs.readFileSync(path.join(root,'content/media-manifest.json'))),check=process.argv.includes('--check');
const hash=text=>crypto.createHash('sha256').update(text).digest('hex').slice(0,12);
const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;');
const local=source=>decodeURIComponent(source.split(/[?#]/)[0].replace(/^(\.\.\/|\.\/|\/)+/,''));
function emit(stem,extension,text){const name=`assets/optimized/${stem}-${hash(text)}.${extension}`,file=path.join(root,name);if(!fs.existsSync(file)){if(check)throw Error('Missing generated bundle: '+name);fs.writeFileSync(file,text);}return '/'+name;}
function urlSet(entry,width){const v=entry.variants.find(v=>v.width>=width)||entry.variants.at(-1);return `image-set(url('./${path.basename(v.avif)}') type('image/avif'),url('./${path.basename(v.webp)}') type('image/webp'))`;}
let html=fs.readFileSync(process.argv[2],'utf8'),home=process.argv[3]==='home';const usedImages={},usedVideos={};
const cssFiles=[...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m=>local(m[1]));
const backgrounds=new Map();let css='picture[data-bcf-image]{display:contents}picture[data-bcf-image]>source{display:none}img{height:auto}\n';
for(const file of cssFiles){let source=fs.readFileSync(path.join(root,file),'utf8');
 // Retain the specificity and cascade of existing direct-child image rules.
 source=source.replace(/([^{}]+)\{/g,(all,selector)=>{if(selector.trim().startsWith('@')||!/>\s*img\b/.test(selector))return all;return selector+','+selector.replace(/>\s*img\b/g,'> :where(picture) > img')+'{';});
 source=source.replace(/url\(['"]?([^)'"\n]+)['"]?\)/g,(all,url)=>{const entry=manifest.images[local(url)];if(!entry)return all;const variable='--bcf-'+entry.hash;backgrounds.set(variable,entry);return `var(${variable})`;});css+=source+'\n';
}
for(const [width,media]of [[1920,''],[768,'@media(max-width:760px)'],[1280,'@media(min-width:761px) and (max-width:1280px)']]){
 css+=(media?media+'{':'')+':root{'+[...backgrounds].map(([key,e])=>`${key}:${urlSet(e,e===manifest.images['assets/hero.png']&&width===768?1280:width)};`).join('')+'}'+(media?'}':'')+'\n';
}
// Dense mobile screens need the original hero detail, not a stretched 480px photo.
css+='@media(max-width:760px) and (min-resolution:1.5dppx){:root{'+[...backgrounds].filter(([,e])=>e===manifest.images['assets/hero.png']).map(([key,e])=>`${key}:${urlSet(e,1920)};`).join('')+'}}\n';
css+='@media(prefers-reduced-data:reduce){:root{'+[...backgrounds].map(([key,e])=>`${key}:${urlSet(e,480)};`).join('')+'}}\n';
css+=':root.media-save-data{'+[...backgrounds].map(([key,e])=>`${key}:${urlSet(e,480)};`).join('')+'}\n';
// Preserve gradients and every other background layer while deferring photos.
css+='html.media-enabled .media-background-pending{'+[...backgrounds].map(([key])=>`${key}:linear-gradient(transparent,transparent);`).join('')+'}\n';
const cssUrl=emit(home?'site-home':'site','css',css);
html=html.replace(/<link rel="stylesheet" href="[^"]+">/g,'');html=html.replace('</head>',`<link rel="stylesheet" href="${cssUrl}"></head>`);
html=html.replace(/<img\b([^>]*?)\bsrc="([^"]+)"([^>]*)>/g,(tag,before,source,after,offset)=>{
 const entry=manifest.images[local(source)];if(!entry)return tag;usedImages[local(source)]=entry;
 const classes=(tag.match(/class="([^"]+)"/)||[])[1]||'';let sizes='(max-width: 760px) calc(100vw - 40px), (max-width: 1200px) 50vw, 640px';
 if(/logo|bcf-mark/.test(classes+' '+source))sizes='160px';
 else if(/resource-tab-image/.test(classes))sizes='72px';
 else if(/leader|partner-portrait|member-image/.test(classes))sizes='(max-width: 760px) 104px, 136px';
 else if(/cause-photo-image/.test(classes))sizes='(max-width: 760px) max(560px, calc(100vw - 48px)), 720px';
 else if(/technology-step-image/.test(classes))sizes='(max-width: 760px) max(160px, calc((100vw - 80px) * .6)), (max-width: 1100px) 320px, 384px';
 else if(/tech-stage-image/.test(classes))sizes='(max-width: 1024px) max(570px, calc(100vw - 48px)), (max-width: 1200px) 50vw, 570px';
 else if(/hero|banner|showcase|home-contact-image/.test(classes)||/hero|banner|showcase/.test(html.slice(0,offset).match(/<section\b[^>]*>/g)?.at(-1)||''))sizes='(max-width: 760px) 900px, 100vw';
 let attrs=before+after;attrs=attrs.replace(/\s(?:width|height|srcset|sizes|loading|decoding)="[^"]*"/g,'');
 const critical=/fetchpriority="high"/.test(tag)||/class="[^"]*logo/.test(tag)||(!/loading="lazy"/.test(tag)&&/hero/.test(classes));
 const variants=entry.variants;const fallback=variants.find(v=>v.width>=768)||variants.at(-1);const srcset=format=>variants.map(v=>`/${v[format]} ${v.width}w`).join(', ');
 // Large content photos need more pixels than thumbnails, even on slow links.
 const smallWidth=/cause-photo-image|home-contact-image/.test(classes)?768:480;
 const small=variants.filter(v=>v.width<=smallWidth).at(-1)||variants[0];
 return `<picture data-bcf-image><source media="(prefers-reduced-data: reduce)" type="image/avif" srcset="/${small.avif}"><source media="(prefers-reduced-data: reduce)" type="image/webp" srcset="/${small.webp}"><source type="image/avif" srcset="${srcset('avif')}" sizes="${sizes}" data-small-src="/${small.avif}"><source type="image/webp" srcset="${srcset('webp')}" sizes="${sizes}" data-small-src="/${small.webp}"><img${attrs} src="/${fallback.webp}" srcset="${srcset('webp')}" sizes="${sizes}" width="${entry.width}" height="${entry.height}" loading="${critical?'eager':'lazy'}" decoding="async" data-small-src="/${small.webp}" data-original="${escape(source)}"></picture>`;
});
html=html.replace(/<video\b[^>]*>/g,tag=>{
 const source=tag.match(/\bsrc="([^"]+)"/)?.[1];if(!source||!manifest.videos[local(source)])return tag;usedVideos[local(source)]=manifest.videos[local(source)];
 return tag.replace(/\ssrc="[^"]+"/,'').replace(/\spreload="[^"]+"/,'').replace(/\sautoplay\b/,' data-autoplay').replace(/\sposter="([^"]+)"/,(_,src)=>{const entry=manifest.images[local(src)];if(!entry)return ` poster="${src}"`;usedImages[local(src)]=entry;const v=entry.variants.find(v=>v.width>=768)||entry.variants.at(-1);return ` poster="/${v.webp}"`;}).replace('>',` data-media="${escape(source)}" preload="none">`);
});
if(home){const config=JSON.parse(fs.readFileSync(path.join(root,'content/process-interaction.json')));if(config.video)usedVideos[local(config.video)]=manifest.videos[local(config.video)];config.stages.forEach(stage=>stage.images.forEach(src=>{if(manifest.images[local(src)])usedImages[local(src)]=manifest.images[local(src)];}));}
html=html.replace(/class="([^"]*\b(?:partnership-intro|circular-process wide)\b[^"]*)"/g,'class="$1 media-background-pending" data-defer-background');
html=html.replace('</title>','</title><script>'+fs.readFileSync(path.join(root,'media-bootstrap.js'),'utf8')+'</script>');
html=html.replace(/<script src="[^\"]+" defer><\/script>/g,'');
let js=fs.readFileSync(path.join(root,'media-runtime.js'),'utf8')+'\n;'+fs.readFileSync(path.join(root,'script.js'),'utf8');if(home)js+='\n;'+fs.readFileSync(path.join(root,'circular-process.js'),'utf8');
const jsUrl=emit(home?'site-home':'site','js',js);
const data={base:'__BCF_BASE__',images:usedImages,videos:usedVideos};
html=html.replace('</head>',`<script id="bcf-media-data" type="application/json">${JSON.stringify(data).replace(/</g,'\\u003c')}</script><script src="${jsUrl}" defer></script></head>`);
// Keep the existing direct-file and subdirectory preview support.
const prefix=home||process.argv[3]==='404'?'./':'../';html=html.replace(/\b(href|src|srcset|poster)="([^"]+)"/g,(all,attr,value)=>`${attr}="${value.replace(/(^|,\s*)\//g,'$1'+prefix)}"`);
html=html.replace(/\b(data-small-src|data-original)="\/([^"]+)"/g,(_,attr,value)=>`${attr}="${prefix}${value}"`);
html=html.replace('"__BCF_BASE__"',JSON.stringify(prefix));fs.writeFileSync(process.argv[2],html);
