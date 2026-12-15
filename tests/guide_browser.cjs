// Verify the exported, standalone guide, including touch layouts. No game client required.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=path.resolve(process.argv[2]),url=require('node:url').pathToFileURL(path.join(out,'Guia.html')).href;
const photo=(p,name)=>p.screenshot({path:path.join(out,name+'.png')});
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'msedge',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const errors=[],results={};
 try{
  for(const mobile of [false,true]){
   const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:915},hasTouch:mobile});
   p.setDefaultTimeout(5500);
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url);await p.waitForSelector('nav button');
   const press=l=>mobile?l.tap():l.click();
   const term=t=>press(p.locator('.prose .term').filter({hasText:t}).first());
   const title=async t=>assert.equal(await p.locator('#focus h2').innerText(),t);
   const back=()=>press(p.locator('#focus .history'));
   await press(p.getByRole('button',{name:'Forja astral',exact:true}));
   await press(p.locator('[data-id="warland_meteor:fragment"]'));
   await title('Fragmento astral');await photo(p,mobile?'Fragmento-movil':'Fragmento');
   await term('núcleos del meteorito');await title('Núcleo del meteorito');
   await term('meteorito astral');await title('Meteorito astral');await back();await title('Núcleo del meteorito');await back();
   await title('Fragmento astral');await term('lingote de Luz');await title('Lingote de Luz');
   const slot=key=>press(p.locator('#diagram [data-slot="'+key+'"]'));
   await slot('input');await slot('g4_static');
   assert.equal(await p.locator('#diagram').getAttribute('data-id'),'warland_meteor:raw_light_ingot');
   await slot('back');await slot('back');
   await term('lingote de Oscuridad');await title('Lingote de Oscuridad');
   await slot('input');await slot('g4_static');
   assert.equal(await p.locator('#diagram').getAttribute('data-id'),'warland_meteor:raw_dark_ingot');
   await slot('g0');
   assert.equal(await p.locator('#diagram').getAttribute('data-id'),'warland_meteor:fragment');
   await slot('back');await slot('back');await slot('back');
   await title('Fragmento astral');
   if(mobile)await press(p.locator('.mobileBack'));
   await p.locator('#search').fill('Ciempiés astral');
   await press(p.locator('[data-id="warland_meteor:astral_centipede"]'));
   await term('fragmentos quitinosos');await title('Fragmento quitinoso');await back();await title('Ciempiés Astral');
   assert.equal(await p.locator('#search').inputValue(),'Ciempiés astral');
   if(!mobile){
    await press(p.getByRole('button',{name:'Ver en 3D'}));await p.waitForSelector('#scene canvas');await press(p.getByRole('button',{name:'Ver ficha',exact:true}));
   }
   await p.goto(url+'?prueba#warland_meteor:fragment');await title('Fragmento astral');
   results[mobile?'touch':'desktop']=await p.evaluate(()=>{
    const totals={cards:rows.length,terms:0,links:0,cells:0,recipes:0},problems=[];
    for(const r of rows){
     active=r;show(r,true);
     if(document.querySelector('.prose').textContent!==r.body)problems.push(r.id+' text');
     const elements=[...document.querySelectorAll('#focus [data-ref]')];
     if(r.links.some(id=>!elements.some(el=>el.dataset.ref===id)))problems.push(r.id+' missing');
     if(document.querySelector('#focus article button')||r.id.startsWith('minecraft:'))problems.push(r.id+' unwanted control');
     for(const el of elements){
      if(el.tagName!=='A'||!getComputedStyle(el).textDecorationLine.includes('underline')||!find(el.dataset.ref)||el.dataset.ref===r.id||typeof el.onclick!=='function')problems.push(r.id+' broken '+el.dataset.ref);
     }
     if(document.querySelector('#focus').scrollWidth>document.querySelector('#focus').clientWidth+1)problems.push(r.id+' horizontal overflow');
     totals.terms+=document.querySelectorAll('.term').length;
     totals.links+=r.links.length;
     totals.cells+=data.diagrams[r.id]?.cells.filter(c=>c.view==='build').length||0;
     if(r.steps?.length)totals.recipes++;
    }
    return {...totals,problems};
   });
   if(mobile)results.touch.actions=await p.evaluate(()=>{
    let count=0;
    for(const row of rows){
     section=row.chapter;render(row);document.body.classList.add('reading');
     for(const dest of row.links){
      const control=Array.from(document.querySelectorAll('#focus [data-ref]')).find(n=>n.dataset.ref===dest);
      if(!control)throw Error(row.id+' -> '+dest);
      control.click();if(sheet.open)closeDiagram();
      if(document.querySelector('#focus h2').textContent!==find(dest).title)throw Error('target '+dest);
      document.querySelector('.history').click();
      if(document.querySelector('#focus h2').textContent!==row.title)throw Error('back '+row.title);
      count++;
     }
    }
    return {jumps:count,back:count}
   });
   await p.close();
  }
  console.log(JSON.stringify({results,errors}).slice(0,1100));
  assert.deepEqual(errors,[]);for(const r of Object.values(results))assert.deepEqual(r.problems,[]);
  fs.writeFileSync(path.join(out,'navegacion.json'),JSON.stringify({results,errors},null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
