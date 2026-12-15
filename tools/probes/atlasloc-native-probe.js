import {world,system,BiomeTypes} from '@minecraft/server';
const wait=n=>new Promise(d=>system.runTimeout(d,n));
system.runTimeout(async()=>{
 const d=world.getDimension('overworld'),checks=[];
 const result=(k,t)=>{
  const passed=k==='api'?t[0]==='function':k==='grid'?t.samples===2209&&t.crossings<85&&t.grid['warland:bosque_amatista']>=1000:Number.isFinite(t?.[0]?.x);
  checks.push({name:k,passed,detail:t});console.warn('[MENU_STEP] '+k+' '+JSON.stringify(t))};
 try{
 result('api',[typeof d.calculateClosestBiomeFromSeed,typeof d.findClosestBiome,BiomeTypes.getAll().map(q=>q.id)]);
 for(const k of ["bosque_amatista", "bosque_otono", "bosque_zafiro", "caverna_palida", "costa_tropical", "oasis_desierto", "oceano_musgo", "playa_palmeras", "ribera_cerezos", "selva_manglares"]){
 await wait(4);
 const start=Date.now(),key='warland:'+k;
 try{
 const r=d.calculateClosestBiomeFromSeed({x:1240,y:k==='caverna_palida'?0:70,z:-1368},key,{boundingSize:{x:4096,y:160,z:4096}});
 result(k,[r,Date.now()-start]);
 }catch(e){result(k,String(e))}
 }
 const area='wl_grid_sample',x=632,z=-1784;
 try{
  d.runCommand('tickingarea add circle '+x+' 80 '+z+' 4 '+area+' true');
  await wait(65);
  const grid={};let crossings=0,samples=0;
  for(let a=x-46;a<=x+46;a+=2){
    let last;
    for(let b=z-46;b<=z+46;b+=2){
      const id=d.getBiome({x:a,y:77,z:b}).id;
      if(last&&id!==last)crossings++;
      last=id;grid[id]=(grid[id]||0)+1;samples++;
    }
    if(a%8===0)await wait(1)
  }
  result('grid',{grid,crossings,samples});
 }finally{d.runCommand('tickingarea remove '+area)}
 console.warn('[MENU_RESULT] '+JSON.stringify({passed:checks.every(c=>c.passed),checks}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
},80);