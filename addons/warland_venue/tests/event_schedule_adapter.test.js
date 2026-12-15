import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const data=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=data(`
export const BlockTypes={get:id=>id};export class BlockVolume{constructor(from,to){this.from=from;this.to=to;}}
export const PlayerPermissionLevel={Visitor:0,Member:1,Operator:2};
export class Player {isValid=true;commandPermissionLevel=1;playerPermissionLevel=2;messages=[];sendMessage(t){this.messages.push(t);}}
export const CommandPermissionLevel={GameDirectors:1},CustomCommandSource={Entity:'Entity',Server:'Server'};
const props=new Map();export const world={players:[],afterEvents:{playerSpawn:{subscribe(){}},playerLeave:{subscribe(){}}},getDimension(){return {getPlayers:()=>this.players.filter(p=>p.biome),getBiome:at=>({id:at})};},getAllPlayers(){return this.players;},getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),tickingAreaManager:{hasTickingArea:()=>false}};
export const system={currentTick:1,intervals:[],runInterval(f){this.intervals.push(f);}};
`);
const camp=data('export let busy=false;export const setBusy=v=>busy=v;export const smithBusy=()=>busy;export const smithCampStatus=()=>"test";export const built=[];export function createSmithPreview(d,a){built.push(a);}');
const forms=data('export const queue=[];export const showForm=async(p,f)=>queue.shift()(f);');
const ui=data('export class ActionFormData{labels=[];title(t){this.heading=t;return this;} body(t){this.summary=t;return this;}button(t){this.labels.push(t);return this;}} export class ModalFormData extends ActionFormData{fields=[];toggle(t,o){this.fields.push(o.defaultValue);return this;}textField(t,h,o){this.fields.push(o.defaultValue);return this;}dropdown(t,choices,o){this.fields.push(choices[o.defaultValueIndex]);return this;}} export class MessageFormData{}');
registerHooks({resolve(s,c,next){
 if(s==='@minecraft/server-ui')return {url:ui,shortCircuit:true};
 if(c.parentURL?.endsWith('/src/bedrock/EventMenus.js')){
   const dependencies={'./Forms.js':forms,'./Forge.js':data('export function forgeRecoveryReport(){} export function retryForgeRecovery(){} export function armForgeRecoveryTest(){}'),'./SmithPreview.js':data('export function shortSmithVisit(){} export function closeSmithPreview(){} export function smithBusy(){} export const smithCampStatus=()=>"test";')};
   if(dependencies[s])return {url:dependencies[s],shortCircuit:true};
 }
 if(s==='@minecraft/server')return {url:engine,shortCircuit:true};
 if(c.parentURL?.endsWith('/src/bedrock/EventSchedule.js')&&s==='./SmithPreview.js')return {url:camp,shortCircuit:true};
 return next(s,c);
}});
const {Player,world,system}=await import('@minecraft/server');
const {setBusy}=await import(camp);
const {initialSchedule,migrateSchedule,assertStoredSchedule}=await import('../src/core/EventSchedule.js');
const {saveEventSettings,eventSettings}=await import('../src/bedrock/EventSettings.js');
const {registerEventSchedule,updateSchedule}=await import('../src/bedrock/EventSchedule.js');
const v={fault:false,state:{settings:{enabled:true},event:undefined},isSearching:()=>false,starts:0,startRandom(){this.starts++;}};
const {Journal}=await import('../src/core/Persistence.js');
const {SMITH_VISIT}=await import('../src/config/SmithVisit.js');
const original=initialSchedule(1000);
const {riftHours,riftAuto,nextRift,...beforeRifts}=original;
const {colossiHours,colossiSpecies,colossiAuto,nextColossi,...old}=beforeRifts;
const legacy={...old,schema:1,meteorAuto:true,meteorHours:71,nextMeteor:643000,seen:['anterior'],completed:4};
const disk=new Journal(world,()=>{},SMITH_VISIT.scheduleKey);disk.write(legacy);
let dispatch,dispatchRift;
registerEventSchedule(v,(...args)=>dispatch(...args),(...args)=>dispatchRift(...args));const tickInterval=system.intervals[0],tick=()=>{system.currentTick++;return tickInterval();};
test('Migra el diario 0.1.91 y conserva fechas, ajustes y meteoritos ya contados',()=>{
 const migrated=disk.read();
 assert.deepEqual(migrated,{...legacy,colossiHours:24,colossiSpecies:'biome',colossiAuto:false,nextColossi:migrated.nextColossi,riftAuto:false,riftHours:24,nextRift:migrated.nextRift});
 assert.ok(Number.isSafeInteger(migrated.nextColossi));
});
test('Programación real: permisos, rechazo sin persistir valores inválidos y fechas guardadas',()=>{
 saveEventSettings(initialSchedule(Date.now()));const p=new Player(),old=JSON.stringify(eventSettings());p.commandPermissionLevel=0;
 assert.throws(()=>updateSchedule(p,{meteorAuto:true}),/administrador/);assert.equal(JSON.stringify(eventSettings()),old);
 p.commandPermissionLevel=1;assert.throws(()=>updateSchedule(p,{smithMinutes:3}));assert.equal(JSON.stringify(eventSettings()),old);
 const now=Date.now();updateSchedule(p,{meteorAuto:true,meteorHours:1.25});
 assert.ok(eventSettings().nextMeteor>=now+4500000);assert.equal(eventSettings().meteorAuto,true);
 updateSchedule(p,{smithAuto:true,smithMode:'meteors'});assert.equal(eventSettings().completed,0);assert.ok(eventSettings().nextSmith<=Date.now());
});
test('Planificador real: espera campamento/jugadores y reserva antes de iniciar un único meteorito',()=>{
 saveEventSettings({...initialSchedule(Date.now()),meteorAuto:true,nextMeteor:0});v.starts=0;world.players=[];tick();assert.equal(v.starts,0);
 world.players=[new Player()];setBusy(true);tick();assert.equal(v.starts,0);
 setBusy(false);tick();assert.equal(v.starts,1);assert.ok(eventSettings().nextMeteor>Date.now());tick();assert.equal(v.starts,1);
});
test('Planificador real: impacto duradero contado una sola vez, ni caída ni cancelación cuentan',()=>{
 saveEventSettings(initialSchedule(Date.now()));v.state.event={id:'A',phase:'falling',hadImpact:false};tick();assert.equal(eventSettings().completed,0);
 v.state.event={id:'A',phase:'sealed',hadImpact:true};tick();tick();assert.equal(eventSettings().completed,1);
 v.state.event={id:'B',phase:'cleaning',hadImpact:true};tick();assert.equal(eventSettings().completed,1);
 v.state.event=undefined;
});

test('Colosos: bioma y permisos, reserva sin duplicar, reintento y edición concurrente',async t=>{
 let now=Date.now()+60000;
 t.mock.method(Date,'now',()=>now);
 const p=new Player();p.biome='minecraft:desert';p.location=p.biome;
 let calls=0,rejectAttempt,guard;
 dispatch=(origin,kind,quick,mode,current)=>{
   assert.equal(origin.biome,'minecraft:savanna');assert.equal(kind,'astral_centipede');assert.equal(quick,false);assert.equal(mode,'automatic');
   assert.equal(eventSettings().nextColossi,now+3600000);guard=current;calls++;
   return new Promise((_,reject)=>{rejectAttempt=reject;});
 };
 saveEventSettings(initialSchedule(now));
 for(const patch of [{colossiHours:0},{colossiHours:721},{colossiSpecies:'todos'},{colossiAuto:7}])assert.throws(()=>updateSchedule(p,patch));
 updateSchedule(p,{colossiAuto:true,colossiHours:1,colossiSpecies:'astral_centipede'});
 world.players=[p];tick();assert.equal(calls,0);
 now+=3600000;world.players=[new Player()];tick();assert.equal(calls,0);
 world.players=[Object.assign(new Player(),{biome:'minecraft:savanna',location:'minecraft:savanna'})];setBusy(true);tick();assert.equal(calls,0);setBusy(false);tick();tick();assert.equal(calls,1);assert.ok(guard());
 rejectAttempt(Error('Sin corredor'));await Promise.resolve();assert.equal(eventSettings().nextColossi,now+600000);
 now+=600000;tick();assert.equal(calls,2);updateSchedule(p,{colossiAuto:false});assert.equal(guard(),false);
 const saved=eventSettings().nextColossi;rejectAttempt(Error('Cancelado'));await Promise.resolve();assert.equal(eventSettings().nextColossi,saved);
 now+=7200000;tick();assert.equal(calls,2);
});

test('Formulario real de colosos guarda, muestra el resumen actualizado y vuelve a Desarrollo',async()=>{
 saveEventSettings(initialSchedule(Date.now()));const p=new Player();
 const {programmingMenu}=await import('../src/bedrock/EventMenus.js');
 const {queue}=await import(forms);
 queue.push(form=>({selection:form.labels.indexOf('Colosos errantes')}),form=>{
   assert.deepEqual(form.fields,[false,'24','Hábitat aleatorio']);
   return {formValues:[true,'48',1]};
 },form=>{assert.match(form.summary,/Colosos · 48 h · Coloso de Geoda/);return {selection:form.labels.indexOf('Volver')};});
 let returned=false;await programmingMenu(p,async()=>{returned=true;});
 assert.ok(returned);assert.equal(eventSettings().colossiSpecies,'geode_colossus');
 assert.equal(eventSettings().smithAuto,false);assert.equal(eventSettings().meteorAuto,false);
});


test('Herrero automático: flor sobre el suelo, cuatro franjas completas, cofre y chunk sin cargar conservados',async t=>{
 const {searchSmith}=await import('../src/bedrock/EventSchedule.js'),{built}=await import(camp);
 const anchor={x:200,y:64,z:0};
 const block=id=>({isAir:id==='air',typeId:'minecraft:'+id,isLiquid:false});
 let blocked=false,parcel=0,checks=[],area=false;
 const d={getTopmostBlock:()=>({location:{...anchor,y:64},isLiquid:false}),getBlock:p=>p.y<64?block('dirt'):p.y===64?block('poppy'):block('air'),
  containsBlock(vol,filter,unloaded){
    checks.push([vol.from,vol.to]);assert.equal(unloaded,false);assert.ok(filter.excludeTypes.includes('minecraft:dirt'));
    for(const id of ['chest','hopper','piston','water','oak_planks'])assert.ok(!filter.excludeTypes.includes('minecraft:'+id));
    if(blocked&&parcel===1)throw Error('Chunk no cargado');
    return blocked&&parcel===2;
  }};
 t.mock.method(Math,'random',()=>0);t.mock.method(world,'getDimension',()=>d);
 world.getDefaultSpawnLocation=()=>({x:0,y:64,z:0});system.runTimeout=fn=>queueMicrotask(fn);
 world.tickingAreaManager={hasTickingArea:()=>area,hasCapacity:()=>true,createTickingArea:()=>{area=true;parcel++;},removeTickingArea:()=>{area=false;}};
 const v={state:{settings:{exclusions:[]}},isSearching:()=>false};
 saveEventSettings(initialSchedule(Date.now()));await searchSmith(v);
 assert.deepEqual(built.at(-1),anchor);assert.equal(area,false);assert.equal(checks.length,4);
 assert.equal(checks.reduce((n,[f,t])=>n+(t.x-f.x+1)*(t.y-f.y+1)*(t.z-f.z+1),0),6534);
 assert.deepEqual(checks[0][0],{x:184,y:62,z:-16});assert.deepEqual(checks.at(-1)[1],{x:216,y:67,z:16});
 parcel=0;checks=[];blocked=true;const placements=built.length;
 await searchSmith(v);assert.equal(parcel,3);assert.equal(built.length,placements+1);assert.equal(area,false);
});

test('Grietas: migración de 0.1.116 conserva el calendario y rechaza estados parciales',()=>{
 const previous={...beforeRifts,colossiAuto:true,nextColossi:529000,meteorAuto:true,completed:2};
 const migrated=migrateSchedule(previous,1234);
 assert.deepEqual(migrated,{...previous,riftAuto:false,riftHours:24,nextRift:1234+86400000});
 assert.ok(!('nextRift' in previous));
 for(const fields of [{riftAuto:true},{riftHours:0},{riftAuto:true,nextRift:0,riftHours:721}])assert.throws(()=>assertStoredSchedule({...previous,...fields}));
});
test('Grietas: menú de operador y ensayo de un minuto sin reiniciar fecha en cada guardado',async t=>{
 const now=Date.now();t.mock.method(Date,'now',()=>now);saveEventSettings(initialSchedule(now));
 const p=new Player(),{programmingMenu}=await import('../src/bedrock/EventMenus.js'),{queue}=await import(forms);
 queue.push(form=>({selection:form.labels.indexOf('Grietas del Vacío')}),form=>{
   assert.deepEqual(form.fields,[false,'24',false]);return {formValues:[true,'12',true]};
 },form=>{assert.match(form.summary,/Grietas · 12 h · en 1 min/);return {selection:form.labels.indexOf('Cerrar')};});
 await programmingMenu(p);
 assert.equal(eventSettings().nextRift,now+60000);
 updateSchedule(p,{riftAuto:true,riftHours:12});assert.equal(eventSettings().nextRift,now+60000);
 for(const riftHours of [0,721,NaN])assert.throws(()=>updateSchedule(p,{riftHours}));
 updateSchedule(p,{riftHours:48});assert.equal(eventSettings().nextRift,now+48*3600000);
 assert.throws(()=>updateSchedule(p,{riftAuto:false},true));assert.equal(eventSettings().riftAuto,true);
});
test('Grieta vencida espera Overworld y turno libre, reserva antes de abrir y respeta cambios durante la búsqueda',async t=>{
 let now=Date.now()+3*86400000;t.mock.method(Date,'now',()=>now);
 const member=new Player();member.commandPermissionLevel=0;member.biome='minecraft:plains';
 const operator=new Player();
 let calls=0,guard,reject;
 dispatchRift=(p,current)=>{
   assert.equal(p,member);assert.equal(eventSettings().nextRift,now+86400000);
   guard=current;calls++;return new Promise((_,fail)=>{reject=fail});
 };
 saveEventSettings({...initialSchedule(now),riftAuto:true,nextRift:now});world.players=[];tick();
 world.players=[operator];tick();assert.equal(calls,0);
 world.players=[member];setBusy(true);tick();assert.equal(calls,0);
 setBusy(false);tick();tick();assert.equal(calls,1);assert.ok(guard());
 reject(Error('Sin parcela'));await Promise.resolve();assert.equal(eventSettings().nextRift,now+600000);
 now+=600000;tick();assert.equal(calls,2);
 updateSchedule(operator,{riftAuto:false});assert.equal(guard(),false);
 const disabled=eventSettings().nextRift;reject(Error('Cancelado'));await Promise.resolve();
 assert.equal(eventSettings().nextRift,disabled);now+=2*86400000;tick();assert.equal(calls,2);
});
