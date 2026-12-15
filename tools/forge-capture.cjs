const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const out=path.resolve(process.argv[2]);
(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
const p=await b.newPage({viewport:{width:1440,height:884}}),errors=[];
p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
await p.goto(require('url').pathToFileURL(path.join(out,'Armaduras.html')).href);
await p.waitForFunction(()=>window.ready,null,{timeout:16000});
const snap=async file=>p.screenshot({path:path.join(out,file+'.png')});
await snap('Triptico');
for(const [i,file] of ['Brasa','Eco','Corona'].entries()){
 await p.locator('.open').nth(i).click();if(!await p.locator('aside .cost img').count())throw Error(file);
 if(i===1){await p.click('#side');await snap('Perfil-Eco');await p.click('#front');}
 await snap(file);await p.click('#home');
}
await p.click('#back');await snap('Espalda');
await p.click('#front');await snap('Frente');
if(errors.length)throw Error(errors[0]);console.log('Studio OK');
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
