const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const out=path.resolve(process.argv[2]);
 const site=JSON.parse(fs.readFileSync(path.join(out,'cueva.json'),'utf8'));
 const dest=path.join(out,'Cuevas.html');
 fs.writeFileSync(dest,fs.readFileSync('tools/cavern-map.html','utf8').replace('DATA_HERE',JSON.stringify(site)).replace('salva 29 bloques','salva '+(site.site.top-site.site.y)+' bloques'));
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await b.newPage({viewport:{width:1152,height:910}});
  let errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(require('url').pathToFileURL(dest).href);
  if(errors.length)throw Error(errors[0]);
  for(const week of [1,2]){
   await page.getByText('Semana '+week,{exact:true}).click();
   if(await page.locator('#vein').isVisible()!==(week===2))throw Error('Visibility');
   await page.screenshot({path:path.join(out,'Cuevas-'+week+'.png'),fullPage:true});
  }
  await page.setViewportSize({width:360,height:820});
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Ancho móvil');
  console.log('Map OK');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
