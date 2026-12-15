// Check the standalone reader on portrait, landscape, tablets and desktop.
const fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const out=path.resolve(process.argv[2]),url=require('url').pathToFileURL(path.join(out,'Guia.html')).href;
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 const sizes=[[320,568],[360,800],[393,852],[412,915],[568,320],[667,375],[844,390],[768,1024],[1024,768],[1280,720],[1920,1080],[2560,1080]];
 const report=[],failures=[];
 try{
  const p=await browser.newPage({hasTouch:true});
  p.on('pageerror',e=>failures.push(String(e)));
  await p.goto(url);
  for(const [width,height] of sizes){
   await p.setViewportSize({width,height});
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
   const result=await p.evaluate(()=>{
    const problems=[],wide=el=>el.scrollWidth>el.clientWidth+2;
    closeDetail();$('#search').value='';filter='';
    for(let i=0;i<groups.length;i++){
     section=i;render();closeDetail();
     if(wide(document.documentElement))problems.push('grid '+i);
    }
    for(const r of rows){
     active=r;show(r,true);
     const pane=$('#focus'),article=$('article');
     if(!pane.clientWidth||wide(pane)||wide(article)||!article.innerText.includes(r.title))problems.push(r.id);
    }
    const r=find('warland:coraza_eco');section=r.chapter;render(r);active=r;show(r,true);$('#focus').scrollIntoView({block:'nearest'});
    return {cards:rows.length,sections:groups.length,problems};
   });
   if(result.problems.length)failures.push([width,height,result.problems.slice(0,4)]);
   report.push({width,height,...result});
   if(width===360||width===844)await p.screenshot({path:path.join(out,'Eco-'+width+'.png')});
  }
 }finally{await browser.close()}
 fs.writeFileSync(path.join(out,'pantallas.json'),JSON.stringify({report,failures},null,2));
 console.log(JSON.stringify({sizes:report.length,failures}).slice(0,900));if(failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
