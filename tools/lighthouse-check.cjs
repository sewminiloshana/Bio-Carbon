// Isolated Lighthouse lab reports; not field Core Web Vitals.
const fs=require('node:fs'),path=require('node:path');
const tools=process.env.BCF_MEDIA_TOOLS||path.join(process.env.TEMP,'bcf-performance-tools','node_modules');
const lighthouse=require(path.join(tools,'lighthouse')).default,{launch}=require(path.join(tools,'chrome-launcher'));
const phase=process.argv[2]||'after',origin=process.env.QA_ORIGIN||'http://127.0.0.1:4174';
const dir=path.join(__dirname,'..','checks','performance',phase,'lighthouse');fs.mkdirSync(dir,{recursive:true});
const routes=['/','/about/','/technology/','/products/','/projects/','/partnerships/','/contact/','/privacy/'];
(async()=>{const scores=[];for(const desktop of [false,true])for(const route of routes){
 const chrome=await launch({chromePath:'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',chromeFlags:['--headless=new','--disable-gpu','--no-first-run','--disable-extensions'],logLevel:'silent'});
 try{const settings=desktop?{formFactor:'desktop',screenEmulation:{mobile:false,width:1440,height:900,deviceScaleFactor:1,disabled:false},throttling:{rttMs:40,throughputKbps:10240,cpuSlowdownMultiplier:1}}:{};
 const result=await lighthouse(origin+route,{port:chrome.port,onlyCategories:['performance'],output:['html','json'],logLevel:'error',...settings});
 const name=(route.replaceAll('/','')||'home')+'-'+(desktop?'desktop':'mobile');fs.writeFileSync(path.join(dir,name+'.html'),result.report[0]);fs.writeFileSync(path.join(dir,name+'.json'),result.report[1]);
 const audit=id=>result.lhr.audits[id]?.numericValue;const row={route,desktop,score:Math.round(result.lhr.categories.performance.score*100),fcp:audit('first-contentful-paint'),lcp:audit('largest-contentful-paint'),cls:audit('cumulative-layout-shift'),tbt:audit('total-blocking-time'),speedIndex:audit('speed-index')};scores.push(row);fs.writeFileSync(path.join(dir,'scores.json'),JSON.stringify(scores,null,2));console.log(phase,name,JSON.stringify(row));
 }finally{await chrome.kill();}
}})().catch(e=>{console.error(e);process.exitCode=1});
