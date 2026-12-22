// Build-time codecs live outside the website; originals are never overwritten.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const dependencies=process.env.BCF_MEDIA_TOOLS||path.join(process.env.TEMP,'bcf-performance-tools','node_modules');
const sharp=require(path.join(dependencies,'sharp')),ffmpeg=require(path.join(dependencies,'ffmpeg-static')),probe=require(path.join(dependencies,'ffprobe-static')).path;
const root=path.resolve(__dirname,'..'),out=path.join(root,'assets','optimized');fs.mkdirSync(out,{recursive:true});
const processVideo=JSON.parse(fs.readFileSync(path.join(root,'content/process-interaction.json'))).video;
const manifestPath=path.join(root,'content','media-manifest.json');const old=fs.existsSync(manifestPath)?JSON.parse(fs.readFileSync(manifestPath)):{};const manifest={images:{},videos:{}};
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(d=>d.isDirectory()&&!['optimized','.git','checks','node_modules'].includes(d.name)?files(path.join(dir,d.name)):d.isFile()?[path.join(dir,d.name)]:[]);}
const sources=[...files(path.join(root,'pages')),...files(path.join(root,'partials')),...files(path.join(root,'content')),...fs.readdirSync(root).filter(n=>/\.(css|js)$/.test(n)).map(n=>path.join(root,n))].filter(f=>!f.endsWith('media-manifest.json')).map(f=>fs.readFileSync(f,'utf8')).join('\n');
const assets=files(path.join(root,'assets')).filter(f=>/\.(png|jpe?g|webp|mp4)$/i.test(f)&&sources.includes(path.basename(f)));
function name(file){const relative=path.relative(root,file).replaceAll('\\','/');const hash=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0,12);return {relative,hash,stem:path.basename(file,path.extname(file)).toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,65)+'-'+hash};}
async function image(file){const {relative,hash,stem}=name(file);
 const m=await sharp(file).metadata();const portrait=/kirby|gunawardene|haththotuwa|kurumbalapitiya|portrait|founder|director/i.test(relative);const widths=[128,256,480,768,1280,1920].filter(w=>w<m.width&&(!portrait||w<=768));widths.push(Math.min(m.width,portrait?768:1920));
 if(!portrait&&m.width>1920)widths.push(Math.min(m.width,3840));
 const previous=old.images?.[relative]?.hash===hash?old.images[relative]:null;
 const variants=previous?.variants.filter(v=>fs.existsSync(path.join(root,v.webp))&&fs.existsSync(path.join(root,v.avif)))||[];
 if([...new Set(widths)].every(width=>variants.some(v=>v.width===width))){manifest.images[relative]=previous;return;}
 for(const width of [...new Set(widths)]){if(variants.some(v=>v.width===width))continue;const base=`assets/optimized/${stem}-${width}`;await sharp(file).rotate().resize({width,withoutEnlargement:true}).webp({quality:84,effort:5}).toFile(path.join(root,base+'.webp'));await sharp(file).rotate().resize({width,withoutEnlargement:true}).avif({quality:57,effort:4}).toFile(path.join(root,base+'.avif'));variants.push({width,webp:base+'.webp',avif:base+'.avif'});}
 variants.sort((a,b)=>a.width-b.width);
 manifest.images[relative]={hash,width:m.width,height:m.height,bytes:fs.statSync(file).size,variants};console.log('Image',relative,variants.length);
}
function video(file){const {relative,hash,stem}=name(file);const interactive=relative===processVideo;
 if(old.videos?.[relative]?.hash===hash&&(!interactive||old.videos[relative].encoding==='seek-v2')&&old.videos[relative].variants.every(v=>fs.existsSync(path.join(root,v.src)))){manifest.videos[relative]=old.videos[relative];return;}
 const info=JSON.parse(execFileSync(probe,['-v','quiet','-print_format','json','-show_streams','-show_format',file]));const stream=info.streams.find(s=>s.codec_type==='video'),variants=[];
 for(const height of (interactive?[240,360,480]:[360,480,720,1080]).filter(h=>h<=stream.height)){
  const src=`assets/optimized/${stem}${interactive?'-seek-v2':''}-${height}.mp4`;
  const max=interactive?(height<=240?'250k':height<=360?'450k':'750k'):(height<=360?'550k':height<=480?'900k':height<=720?'1800k':'3200k');
  const audio=interactive?['-an']:['-map','0:a?','-c:a','aac','-b:a','96k'];
  const seeking=interactive?['-r','24','-g','12','-keyint_min','12','-sc_threshold','0']:[];
  execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-i',file,'-map','0:v:0',...audio,'-vf',`scale=-2:${height}`,'-c:v','libx264','-preset','slow','-crf',interactive?'27':'24','-maxrate',max,'-bufsize',interactive?max:height<=480?'1800k':'3600k','-pix_fmt','yuv420p','-threads','2',...seeking,'-movflags','+faststart',path.join(root,src)],{timeout:600000});
  variants.push({height,src,bytes:fs.statSync(path.join(root,src)).size});console.log('Video',relative,height);
 }
 manifest.videos[relative]={hash,width:stream.width,height:stream.height,duration:Number(info.format.duration),bytes:fs.statSync(file).size,variants};
 if(interactive)manifest.videos[relative].encoding='seek-v2';
}
(async()=>{const images=assets.filter(f=>!f.endsWith('.mp4'));let index=0;await Promise.all(Array.from({length:2},async()=>{while(index<images.length)await image(images[index++]);}));for(const file of assets.filter(f=>f.endsWith('.mp4')))video(file);fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');console.log('Optimized',Object.keys(manifest.images).length,'images,',Object.keys(manifest.videos).length,'videos');})().catch(e=>{console.error(e);process.exitCode=1});
