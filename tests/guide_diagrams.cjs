// Render RP layout over the user's earlier Minecraft backdrop only in the study.
const {chromium}=require('playwright'),fs=require('fs'),assert=require('assert/strict'),path=require('path');
const dir=path.resolve(process.argv[2]),url=require('url').pathToFileURL(dir+'/Guia.html').href;
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'msedge'}),errors=[],summary=[];
 try{
 for(const touch of [false,true]){
  const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1536,height:864},hasTouch:touch});
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,160))});
  page.setDefaultTimeout(4000);
  await page.goto(url+'#warland_meteor:light_ingot');
  await page.waitForSelector('dialog[open]');
  const press=async key=>{
   const b=page.locator('#diagram [data-slot="'+key+'"]');
   await (touch?b.tap():b.click());await page.mouse.move(1,1)
  };
  const proof=async(name,id)=>{
   const panel=page.locator('dialog[open]');assert.equal(await panel.getAttribute('data-id'),id);
   assert.equal(await panel.innerText(),'');
   assert(await panel.evaluate(d=>Array.from(d.querySelectorAll('img')).every(im=>im.complete&&im.naturalWidth>0)));
   if(!touch&&process.argv[3]){
    const bg=fs.readFileSync(process.argv[3]).toString('base64');
    const style=await page.addStyleTag({content:'#diagram{width:68vw;box-shadow:none}#diagram::backdrop{background:center / cover no-repeat url(data:image/jpeg;base64,'+bg+')}#diagram button:focus-visible{box-shadow:none;background:none}'});
    await page.waitForTimeout(160);await page.screenshot({path:dir+'/'+name+'.png'});await style.evaluate(n=>n.remove());
   }
   if(touch&&name==='Mezcla')await page.screenshot({path:dir+'/Movil.png'})
  };
  await proof('Horno','warland_meteor:light_ingot');
  await press('input');await proof('Mezcla','warland_meteor:raw_light_ingot');
  assert.equal(await page.locator('#diagram [data-slot=g4_static]').getAttribute('data-item'),'minecraft:echo_shard');
  assert.equal(await page.locator('#diagram button[data-slot=g4_static]').count(),0);
  await press('g4_static');
  assert.equal(await page.locator('#diagram').getAttribute('data-id'),'warland_meteor:raw_light_ingot');
  await press('g0');await proof('Mineria','warland_meteor:fragment');
  await press('back');await press('back');await press('station');await press('fuel');
  assert.equal(await page.locator('#diagram').getAttribute('data-id'),'warland_meteor:light_ingot');
  await press('out');
  await page.goto(url+'?otro#warland_meteor:dark_ingot');await press('input');await proof('Oscuridad','warland_meteor:raw_dark_ingot');
  await press('out');assert.equal(await page.locator('#focus h2').textContent(),'Mezcla de Oscuridad');
  const result=await page.evaluate(()=>{
   let visits=0,clicks=0,programmed=0,problems=[];
   for(const [id,d] of Object.entries(diagrams)){
    openDiagram(id);visits++;
    const box=sheet.getBoundingClientRect();
    if(box.x<0||box.y<0||box.right>innerWidth+1||box.bottom>innerHeight+1||sheet.textContent.trim())problems.push(id);
    if(id.startsWith('minecraft:')||sheet.querySelector('button[data-item^="minecraft:"]'))problems.push('vanilla '+id);
    for(const c of d.cells.filter(c=>c.id?.startsWith('minecraft:'))){
     const display=sheet.querySelector('[data-item="'+c.id+'"]');
     if(!display||display.tagName!=='SPAN'||c.view!=='fixed')problems.push(id+' '+c.id);
    }
    for(const c of d.cells.filter(c=>c.view==='build')){
     const btn=sheet.querySelector('[data-slot="'+c.role+'"]'),r=btn.getBoundingClientRect();
     if(r.width<15||r.height<15||r.left<box.left||r.right>box.right+.5||r.top<box.top||r.bottom>box.bottom+.5)problems.push(id+'/'+c.role);
     if(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)!==btn)problems.push('overlap '+id+' '+c.role);
     btn.click();if(sheet.dataset.id!==c.id)problems.push('jump '+c.id);
     sheet.querySelector('[data-slot=back]').click();if(sheet.dataset.id!==id)problems.push('back '+c.id);
     clicks++;if(!id.startsWith('minecraft:')&&['g','input'].includes(c.role.replace(/\d/g,'')))programmed++;
    }
   }
   return {problems,visits,clicks,programmed}
  });
  assert.deepEqual(result.problems,[]);summary.push({touch,...result});await page.close()
 }
 assert.deepEqual(errors,[]);
 console.log(summary);
 fs.writeFileSync(dir+'/diagrams.json',JSON.stringify({summary,errors,clientVerified:false},null,2))
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,530));process.exitCode=1})
