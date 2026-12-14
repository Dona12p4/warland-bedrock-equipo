import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findLandSite,terrainReader,probeBody,manualGround} from '../src/bedrock/ColossusPlacement.js';
import {landCandidates,summonSites} from '../src/core/ColossusSummon.js';

const source={x:.5,y:64,z:.5},face={dx:0,dz:1};
const empty=()=>false;
function forest(over=()=>({}),biome=()=> 'minecraft:jungle'){
  const calls={block:0,top:0,chunk:0,players:0};
  const sample=(x,y,z)=>{
    calls.block++;
    const type=over(x,z)[y-63]??(y<=63?'dirt':'air');
    return {x,y,z,typeId:'minecraft:'+type,isWaterlogged:type==='wet',isLiquid:['water','lava'].includes(type),isAir:type==='air',
      getComponent:k=>k==='minecraft:inventory'&&type==='custom_inventory'?{}:undefined,
      above:(n=1)=>sample(x,y+n,z),below:(n=1)=>sample(x,y-n,z)};
  };
  return {calls,heightRange:{min:-64,max:320},getBiome:p=>({id:biome(p)}),
    isChunkLoaded(){calls.chunk++;return true;},getPlayers(){calls.players++;return [];},
    getTopmostBlock({x,z}){calls.top++;return sample(x,63+Math.max(0,...Object.keys(over(x,z)).map(Number)),z);}};
}
function scenario(){
  let now=0;
  return {excluded:empty,current:()=>true,load:async()=>{now++;},wait:async()=>{now++;},
    tick:()=>now,diagnostics(s){this.stats=s;}};
}
test('Copa a 5, 7, 23, 24, 30 y 63 · la marcha solo pide 3,8 de altura; el salto comprueba el arco completo',()=>{
  for(const high of [5,7,23,24,30,63]){
    const d=forest(()=>({[high]:'jungle_leaves',1:'vine'})),probe=probeBody('gorilla',terrainReader('gorilla',d),empty);
    assert.equal(probe(.5,.5,face).y,64);
    const tops=d.calls.top;
    assert.equal('reason'in probe(.5,.5,face,0,35/16),high===5);
    assert.equal(tops,25);assert.equal(d.calls.top,tops);
    assert.ok(d.calls.chunk<=4);
  }
});
test('Columna no destructiva · hojas sólidas, tronco, bambú, agua, inventarios y límite de descenso',()=>{
  for(const [n,block,why] of [[4,'jungle_leaves','obstáculo'],[64,'oak_leaves','suelo no apto'],[1,'jungle_log','suelo no apto'],
    [1,'bamboo','suelo no apto'],[1,'wet','agua o lava'],[1,'water','agua o lava'],[1,'lava','agua o lava'],
    [1,'chest','protección'],[1,'custom_inventory','protección'],[1,'barrel','protección']]){
    const d=forest(()=>({[n]:block}));
    assert.equal(manualGround(d,0,0,3.8).reason,why,block);assert.ok(d.calls.block<=65);
  }
  assert.equal(manualGround(forest(()=>({1:'vine'})),0,0,3.8).y,64);
  assert.equal(manualGround(forest(()=>({'-1':'chest'})),0,0,3.8,undefined,true).reason,'protección');
});
test('El primer candidato sigue siendo el habitual, las columnas se comparten y hay salida en las tres especies',async()=>{
  for(const kind of ['gorilla','geode_colossus','astral_centipede']){
    const d=forest(),ctx=scenario();
    const site=await findLandSite(d,kind,source,face,false,ctx);
    assert.deepEqual([site.x,site.z,site.y,site.dx,site.dz],[.5,12.5,64,0,1]);
    assert.equal(ctx.stats.exit,3);assert.equal(ctx.stats.loads,1);assert.equal(ctx.stats.centers,1);
    assert.ok(ctx.stats.maxReads<=4096);
    assert.equal(d.calls.top,ctx.stats.columns);
  }
});
test('El claro entre radios se encuentra sin exigir terreno plano en toda la selva',async()=>{
  const ctx=scenario(),d=forest((x,z)=>x>=-2&&x<=2&&z>=16&&z<=23?{30:'jungle_leaves',1:'vine'}:{1:'jungle_log'});
  const usual=[...summonSites(source,face)];
  const candidates=[...landCandidates(source,face,false)];
  assert.deepEqual(candidates.slice(0,24),usual);
  const result=await findLandSite(d,'gorilla',source,face,false,ctx);
  assert.equal(result.x,.5);assert.equal(result.z,18.5);
  assert.equal(ctx.stats.loads,1);assert.ok(ctx.stats.ticks<=52&&ctx.stats.maxReads<=4096);
  assert.ok(ctx.stats.centers>24);
});
test('El cuerpo cabe pero no tiene salida · se busca otra orientación o se rechaza',async()=>{
  const ctx=scenario(),d=forest((x,z)=>Math.abs(x)<=2&&z>=10&&z<=14?{}:{1:'bamboo'});
  await assert.rejects(findLandSite(d,'gorilla',source,face,false,ctx),/Sin sitio seguro/);
  assert.ok(ctx.stats.refusals['sin salida']>=1);assert.equal(ctx.stats.exit,0);
  const open=forest((x,z)=>Math.abs(x)<=2&&z>=7&&z<=14?{}:{1:'bamboo'});
  const turned=await findLandSite(open,'gorilla',source,face,false,scenario());
  assert.ok(turned.dz<-.99);
});
test('Remoto · se lee el bioma del centro final y el corredor largo no bloquea la marcha',async()=>{
  const ctx=scenario(),d=forest((x,z)=>z>18?{1:'jungle_log'}:{},p=>p.z<10?'minecraft:plains':'minecraft:savanna');
  const site=await findLandSite(d,'geode_colossus',source,face,true,ctx);
  assert.ok(site.z>=10);assert.ok(ctx.stats.refusals.bioma>0);
  assert.ok(ctx.stats.ticks<=20&&ctx.stats.loads===1);
  assert.ok(d.calls.top<300);
});
test('No se reutiliza un claro invalidado durante la carga o la cancelación',async()=>{
  for(const reason of ['cambio','jugador','bioma','cancelado','protección']){
    const ctx=scenario();let changed=false;
    const d=forest(()=>changed&&reason==='cambio'?{1:'chest'}:{},()=>changed&&reason==='bioma'?'minecraft:plains':'minecraft:jungle');
    d.getPlayers=()=>changed&&reason==='jugador'?[{}]:[];
    ctx.current=()=>!changed||reason!=='cancelado';
    ctx.excluded=()=>changed&&reason==='protección';
    ctx.load=async()=>{changed=true;};
    await assert.rejects(findLandSite(d,'gorilla',source,face,true,ctx),reason==='cancelado'?/cancelada/:/Sin salida segura/);
    assert.equal(ctx.stats.exit,0);assert.ok(ctx.stats.ticks<=20);
  }
});
