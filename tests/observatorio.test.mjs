import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read=f=>readFileSync(f,'utf8');
const json=f=>JSON.parse(read(f));
const bp='packs/behavior_packs/WARLAND_BP/',rp='packs/resource_packs/WARLAND_UmbralLoading_RP/';
const lobby='packs/resource_packs/WARLAND_Lobby_RP/';
const geo=k=>json(rp+'models/entity/eclipse_'+k+'.geo.json')['minecraft:geometry'][0].bones;
const anim=k=>Object.values(json(rp+'animations/eclipse_'+k+'.animation.json').animations)[0].bones;
const code=read(bp+'scripts/recreation.js');
const math={mod:(x,n)=>x%n,abs:Math.abs,max:Math.max,sin:a=>Math.sin(a*Math.PI/180),cos:a=>Math.cos(a*Math.PI/180)};
function compile(expr){
 return typeof expr==='number'?()=>expr:Function('math','v','return '+expr).bind(null,math);
}

test('15 caras planas, una por ventana en reposo y sin huecos ni salientes al girar',()=>{
 const part=anim('rodillos'),model=geo('rodillos');
 assert(!model.some(b=>b.name.startsWith('rodillo')));
 assert.match(code,/const stops=nums;/);
 for(let j=0;j<3;j++){
  const slides=Array.from({length:5},(_,i)=>{
   const id='cinta'+j+'_'+i,m=model.find(b=>b.name===id);
   assert(!m.rotation&&!m.cubes.some(c=>c.rotation));
   const a=part[id];
   return {h:compile(a.scale[1]),x:compile(a.scale[0]),y:compile(a.position[1])};
  });
  for(let step=0;step<500;step++){
   const v={['reel'+j]:step/100},visible=[];
   for(const [index,f] of slides.entries()){
    if(!f.x(v))continue;
    visible.push([f.y(v)-4.41*f.h(v),f.y(v)+4.41*f.h(v),index]);
   }
   visible.sort((a,b)=>a[0]-b[0]);
   assert.equal(visible.length,step%100?2:1);
   if(step%100===0)assert.equal(visible[0][2],step/100);
   else assert(Math.abs(visible[0][1]-visible[1][0])<1e-6);
   assert(Math.abs(visible[0][0]+4.41)<1e-6&&Math.abs(visible.at(-1)[1]-4.41)<1e-6);
  }
 }
});

test('Ruleta inclinada, 12 destinos y bola sobre el sector del cobro',()=>{
 const m=geo('ruleta'),get=k=>m.find(b=>b.name===k);
 assert.equal(get('atril').rotation[0],38);
 for(const k of ['mesa','bola','giro'])assert.equal(get(k).parent,'atril');
 assert.equal(get('rueda'),undefined);
 const [x,,z]=anim('ruleta').bola.position.map(compile);
 for(let ring=0;ring<12;ring++){
  const [a,,b]=get('giro').cubes[11*ring].origin;
  const dx=a+1.56667,dz=b+1.568;
  assert(Math.abs((z({ring})-16.45)*dx-x({ring})*dz)<1e-3);
  assert(x({ring})*dx+(z({ring})-16.45)*dz>95);
  for(let prev=0;prev<12;prev++){
   const count=12+(ring-prev+12)%12;
   assert(count>=12&&count<=23);
   assert.equal((prev+count)%12,ring);
  }
 }
});

test('Huella física contigua por modelo, sin ocupar pasillos ni alterar el mando',()=>{
 const specs=json(bp+'blocks/cuerpo_eclipse.json')['minecraft:block'];
 assert.equal(specs.components['minecraft:selection_box'],false);
 assert.equal(specs.permutations.length,36);
 for(const [id,[x,z]] of [[12,10],[20,17],[16,12],[19,12]].entries()){
  let area=0;
  for(let i=0;i<9;i++){
   const {condition,components}=specs.permutations[id*9+i];
   assert(condition.includes("base') == "+id)&&condition.includes("celda') == "+i));
   const {origin:[a,b,c],size:[w,h,d]}=components['minecraft:collision_box'];
   assert(b===0&&h===16&&w>0&&d>0&&a>=-8&&c>=-8&&a+w<=8&&c+d<=8);
   const ox=16*(i%3-1)+a,oz=16*(Math.floor(i/3)-1)+c;
   assert(ox>=-x&&ox+w<=x&&oz>=-z&&oz+d<=z);
   area+=w*d;
  }
  assert.equal(area,x*z*4);
 }
 assert.match(code,/if\(y===0&&i===4\)continue/);
 assert.match(code,/if\(!present\)\{if\(b.typeId===body\)b.setType\('minecraft:air'\)/);
});

test('Paneles independientes, ocultos al salir, en cinematica, combate y muerte',()=>{
 const events={},tags=new Set(),system={currentTick:20},calls=[];
 const world={afterEvents:{playerLeave:{subscribe:f=>events.leave=f}},getDynamicProperty:()=>false};
 const env={world,system,combatVisualActive:id=>tags.has('hit'+id)};
 vm.runInNewContext((read(bp+'scripts/hud-timing.js')+'\n'+read(bp+'scripts/eclipse-hud.js')).replace(/^import .*;$/mg,'').replace(/export /g,'')+'\nthis.out={panel,inPanel,releasePanel,games};',env);
 const {panel,inPanel,releasePanel,games}=env.out;
 const player=id=>({id,isValid:true,hasTag:t=>tags.has(t),getDynamicProperty:k=>tags.has(k),
  onScreenDisplay:{setTitle:s=>calls.push([id,s])}});
 const p=player(1),q=player(2);
 const controls=json(rp+'ui/hud_screen.json').root_panel.modifications[0].value;
 for(const [i,kind] of games.entries()){
  const key='wl_sala_'+i,row=controls.filter(c=>c[key]);assert.equal(row.length,1);
  const ui=row[0][key],prefix='WL_SALA'+i+'|';
  assert(JSON.stringify(ui).includes(prefix));
  assert(ui.size[0]<=180);
  const image=readFileSync(rp+ui.controls[0].back.texture+'.png');
  assert.equal(image.readUInt32BE(16),180);assert.equal(image.readUInt32BE(20),34);
  panel(p,kind,'saldo');panel(p,kind,'saldo');
  assert.deepEqual(calls.at(-1),[1,prefix+'saldo']);
 }
 assert.equal(calls.length,5);
 for(const tag of ['warland_lobby_gate','warland_past_film','hit2','warland:heart_death_v1']){
  tags.add(tag);panel(q,'ruleta','bloqueado');tags.clear();assert(!inPanel(2));
 }
 panel(q,'ruleta','rojo');releasePanel(p);assert(!inPanel(1)&&inPanel(2));
 events.leave({playerId:q.id});assert(!inPanel(2));
});
test('Cuatro carteles físicos distintos, visibles por ambas caras',()=>{
 const desc=json(lobby+'entity/rotulo_portal.entity.json')['minecraft:client_entity'].description;
 const g=json(lobby+'models/entity/rotulo_portal.geo.json')['minecraft:geometry'][0];
 const board=g.bones[0].cubes[0];assert(board.size[0]>=160&&board.size[1]>=30);
 for(const side of ['north','south'])assert.deepEqual(board.uv[side].uv_size,[128,24]);
 const data=new Set(Object.values(desc.textures).map(t=>readFileSync(lobby+t+'.png').toString('base64')));
 assert.equal(data.size,4);
});


test('Al retirar y reponer una máquina se conserva la base, la obra ajena y el resto de las mesas',async()=>{
 const key=({x,y,z})=>[x,y,z].join(','),callbacks={},props=new Map(),cells=new Map(),actors=[];
 const events=new Proxy({},{get:(_,k)=>({subscribe:f=>callbacks[k]=f})});
 const world={beforeEvents:events,afterEvents:events,getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v)};
 const system={run:fn=>fn(),runInterval(){}};
 const d={id:'past',isChunkLoaded:()=>true,getBlock(location){
  if(!cells.has(key(location)))cells.set(key(location),{location,typeId:'minecraft:air',
   get isAir(){return this.typeId==='minecraft:air'},matches(id){return this.typeId===id},
   setType(v){this.typeId=v},setPermutation(v){this.typeId=v.typeId}});
  return cells.get(key(location));
 },getEntities:({type})=>actors.filter(e=>e.isValid&&e.typeId===type),
 spawnEntity(typeId,location){const a={isValid:true,typeId,location,remove(){this.isValid=false}};actors.push(a);return a}};
 const c={x:100,y:76,z:200,w:23,h:21},tables=[{x:4,z:1,kind:'rodillos'},{x:-6,z:4,kind:'memoria'}];
 const p={dimension:d,location:{x:104,y:76,z:202},isValid:true,isSneaking:true,getGameMode:()=>1,onScreenDisplay:{setActionBar(){}}};
 const env={world,system,BlockPermutation:{resolve:typeId=>({typeId})},tables,games:['rodillos','ruleta','memoria','reflejos'],
  PAST:{dimension:d.id},leisureZone:()=>true,islands:{casino:c},GameMode:{Creative:1},allowed:()=>true,operator:()=>true,console};
 vm.runInNewContext(code.replace(/^import .*;$/gm,'').replace(/export /g,'')+'\nthis.out={machines,registerRecreation};',env);
 env.out.registerRecreation(()=>{});
 const b=(x,y,z)=>d.getBlock({x:x+100,y:y+76,z:z+200});
 b(4,0,1).setType('warland:gruta_mando');b(-6,0,4).setType('warland:gruta_mando');
 b(5,1,2).setType('minecraft:gold_block');
 const count=()=>[...cells.values()].filter(b=>b.typeId==='warland:cuerpo_eclipse').length;
 env.out.machines(d,c);env.out.machines(d,c);
 assert.equal(actors.length,2);assert.equal(count(),33);
 callbacks.playerInteractWithEntity({player:p,target:actors[0]});
 assert.equal(count(),17);assert(!actors[0].isValid&&actors[1].isValid);
 assert.equal(b(4,0,1).typeId,'warland:gruta_mando');
 env.out.machines(d,c);assert.equal(count(),17);
 callbacks.playerInteractWithBlock({player:p,block:b(4,0,1)});
 assert.equal(count(),33);assert.equal(actors.length,3);
 assert.equal(b(5,1,2).typeId,'minecraft:gold_block');
});
