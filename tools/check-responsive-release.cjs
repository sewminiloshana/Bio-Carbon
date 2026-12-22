// Run the existing interaction/layout suite across phone, tablet and wide screens.
const fs=require('node:fs'),path=require('node:path'),{execFile}=require('node:child_process');
const puppeteer=require(path.join(process.env.TEMP,'bcf-performance-tools/node_modules/puppeteer-core'));
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await puppeteer.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-gpu','--no-first-run','--remote-debugging-port=9233'],userDataDir:path.join(process.env.TEMP,'bcf-responsive-release-qa')});
 try{
  await browser.newPage();
  const interactions=process.argv.includes('--interactions-only');
  const env={...process.env,QA_ORIGIN:process.env.QA_ORIGIN||'http://127.0.0.1:4174',CDP_PORT:'9233',QA_INTERACTIONS_ONLY:interactions?'1':'',QA_WIDTHS:'320,360,375,390,414,430,540,600,760,768,820,834,912,1024,1100,1280,1366,1440,1920,2560,3840',QA_OUTPUT:path.join(root,interactions?'checks/responsive/release-interactions':'checks/responsive/release')};
  await new Promise((resolve,reject)=>execFile(process.execPath,[path.join(root,'checks/responsive-qa.cjs'),'after'],{env,timeout:240000,maxBuffer:5*1024*1024},(error,stdout,stderr)=>{process.stdout.write(stdout);process.stderr.write(stderr);error?reject(error):resolve();}));
 }finally{await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1});
