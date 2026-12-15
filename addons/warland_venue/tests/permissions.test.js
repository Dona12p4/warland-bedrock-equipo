import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// Ejecuta el registro y los guards reales. El doble representa un operador
// dedicado de nivel 1; no simula un cliente ni acredita el formulario en Bedrock.
const url=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=url(`
export const CommandPermissionLevel={Any:0,GameDirectors:1,Admin:2,Host:3,Owner:4};
export const PlayerPermissionLevel={Visitor:0,Member:1,Operator:2};
export const CustomCommandSource={Entity:'Entity',Block:'Block',NPCDialogue:'NPCDialogue',Server:'Server'};
export const CustomCommandStatus={Success:0,Failure:1};
export const CustomCommandParamType={Enum:0,Boolean:1,Integer:2};
export const calls=[];
export class Player {
  isValid=true;messages=[];properties=new Map();
  constructor(level,perm=2){this.commandPermissionLevel=level;this.playerPermissionLevel=perm;}
  sendMessage(message){this.messages.push(message);}
  getDynamicProperty(k){return this.properties.get(k);}
  setDynamicProperty(k,v){this.properties.set(k,v);}
}
export const system={queue:[],beforeEvents:{startup:{subscribe(f){system.startup=f;}}},run(f){system.queue.push(f);},runTimeout(f){queueMicrotask(f);},runInterval(){}};
export const world={properties:new Map(),afterEvents:{worldLoad:{subscribe(f){world.load=f;}}},
  getDynamicProperty(k){return this.properties.get(k);},
  setDynamicProperty(k,v){this.properties.set(k,v);}};
`);
const venue=url('export class Venue {static current;state={settings:{enabled:true}};constructor(){Venue.current=this;}isSearching(){return false;}registerSafety(){} status(){return "test";}}');
const menu=url(`import {calls} from '@minecraft/server';export function menu(p){calls.push(p);}export const development=menu,inventoryMenu=menu;`);
const presentation=url('export function registerPresentation(){} export function clearOwnedCamera(p){p.returnRequested=true;return p.ownsCamera===true;} export function hasOwnedCamera(p){return p.ownsCamera===true;}');
registerHooks({resolve(specifier,context,next){
  if(specifier==='@minecraft/server')return {url:engine,shortCircuit:true};
  if(specifier==='@minecraft/server-ui')return {url:url(`export class ActionFormData {
    buttons=[];title(t){this.t=t;return this;}body(text){this.text=text;return this;}
    button(...args){this.buttons.push(args);return this;}
    async show(p){p.pages.push(this.t);p.forms?.push(this);p.onForm?.();return p.turns.length?{selection:p.turns.shift()}:{canceled:true};}
  } export const FormCancelationReason={UserBusy:"UserBusy"};`),shortCircuit:true};
  if(context.parentURL?.endsWith('/src/bedrock/CameraOptions.js')&&specifier==='./Presentation.js')return {url:presentation,shortCircuit:true};
  if(context.parentURL?.endsWith('/src/bedrock/BestiaryMenu.js')&&specifier==='./ColossusTrophies.js')
    return {url:url('export const hasPendingTrophy=(p,kind)=>p.pending===kind;export const claimTrophy=(p,kind)=>{p.claimed=kind;p.pending=undefined;};'),shortCircuit:true};
  if(context.parentURL?.endsWith('/src/bedrock/PlayerJournal.js')){
    const names={'./SmithPreview.js':'smithJournalStatus','./VoidRift.js':'riftJournalStatus','./Colossi.js':'colossusJournalStatus','./EventSchedule.js':'eventSearchBusy','./EventSettings.js':'eventSettings'};
    if(names[specifier])return {url:url('export function '+names[specifier]+(names[specifier]==='eventSettings'?'(){return {};}':'(){}')),shortCircuit:true};
  }
  if(context.parentURL?.endsWith('/src/main.js')){
    if(specifier==='./bedrock/RiftAnvilTransaction.js')return {url:url('export function hasPendingRiftAnvil(){return false;}'),shortCircuit:true};
    if(specifier==='./bedrock/RiftAnvil.js')return {url:url('export function registerRiftAnvilRecovery(){}'),shortCircuit:true};
    if(specifier==='./bedrock/RiftEnchantCombat.js')return {url:url('export function registerRiftEnchantCombat(){}'),shortCircuit:true};
    if(specifier==='./bedrock/SmithPreview.js')return {url:url('export function smithBusy(){return false;} export function registerSmithPreview(){} export function isSmithPreview(){return false;}export function smithBlocksCombat(){return false;} export function smithForStar(){}'),shortCircuit:true};
    if(specifier==='./bedrock/FlightTrace.js')return {url:url('export function traceCreativeAscent(){}'),shortCircuit:true};
    if(specifier==='./bedrock/ZephyrCloak.js')return {url:url('export function registerZephyrCloak(){}'),shortCircuit:true};
    const replacement={'./bedrock/MoltHook.js':url('export function registerMoltHookComponent(){} export function registerMoltHook(){}'),'./bedrock/VoidRift.js':url('export function registerVoidRift(){} export function openRift(){} export function openScheduledRift(){} export function riftBusy(){return false;} export function riftForStar(){}'),'./bedrock/KineticLeap.js':url('export function registerKineticLeap(){}'),'./bedrock/ColossusArmorLore.js':url('export function registerArmorLore(){}'),'./bedrock/CooldownResync.js':url('export function registerCooldownResync(){}'),'./bedrock/PrimordialTotem.js':url('export function registerPrimordialTotem(){} export function registerPrimordialTotemComponent(){}'),'./bedrock/ColossusGear.js':url('export function registerColossusGear(){} export function registerColossusGearComponents(){}'),'./bedrock/Colossi.js':url('export function registerColossi(){} export function registerColossusHealth(){} export function startColossus(){}'),'./bedrock/EventSchedule.js':url('export function eventSearchBusy(){return false;} export function registerEventSchedule(){}'),'./bedrock/ShadowDaggers.js':url('export function registerShadowDaggers(){} export function registerShadowDaggersComponents(){}'),'./bedrock/HorizonBow.js':url('export function registerHorizonBow(){}'),'./bedrock/Equipment.js':url('export function registerEquipment(){} export function registerEquipmentComponents(){}'),'./bedrock/Forge.js':url('export function registerForge(){} export function canDescribeArmor(){return true;} export function isForgeProtected(){return false;}'),'./bedrock/Venue.js':venue,'./bedrock/Menu.js':menu,'./bedrock/Presentation.js':presentation}[specifier];
    if(replacement)return {url:replacement,shortCircuit:true};
  }
  return next(specifier,context);
}});
const {Player,system,world,calls}=await import('@minecraft/server');
const {Venue}=await import(venue);
const {isVenueOperator,requireVenueOperator,requireVenueCommand}=await import('../src/bedrock/Permissions.js');
const {recordColossusCompletion}=await import('../src/bedrock/BestiaryProgress.js');
const {recordVenueEventStart}=await import('../src/bedrock/RecentVenueEvents.js');
await import('../src/main.js');
const registered=new Map(),enums=new Map(),itemComponents=new Map();
system.startup({itemComponentRegistry:{registerCustomComponent(id,hooks){itemComponents.set(id,hooks);}},customCommandRegistry:{registerEnum(name,values){enums.set(name,values);},registerCommand(definition,callback){registered.set(definition.name,{definition,callback});}}});
world.load();
const origin=p=>({sourceType:'Entity',sourceEntity:p});
const execute=registered.get('warland:venue').callback;

test('Permisos: operador dedicado nivel 1 admitido; miembro nivel 0 e inválido rechazados',()=>{
  assert.equal(isVenueOperator(new Player(1)),true);
  assert.doesNotThrow(()=>requireVenueOperator(new Player(1)));
  assert.throws(()=>requireVenueOperator(new Player(0)));
  const gone=new Player(1);gone.isValid=false;assert.equal(isVenueOperator(gone),false);
});
test('Registro real: la agenda y las opciones de cámara son accesibles al miembro',()=>{
  assert.equal(registered.size,21);
  assert.ok(registered.has('warland:venue_medir_vuelo'));
  assert.equal(registered.has('warland:venue_libros_prueba'),false);
  for(const command of ['spawn_colossus','spawn_centipede','spawn_coastal_crab','spawn_golden_owl','spawn_gorilla','spawn_void_rift'])assert.ok(registered.has('warland:venue_'+command));
  assert.ok(registered.has('warland:venue_aleatorio'));
  const personal=new Set(['warland:agenda','warland:venue_camara','warland:venue_vista']);
  for(const {definition} of registered.values())assert.equal(definition.permissionLevel,personal.has(definition.name)?0:1,definition.name);
});
test('Cámara personal: el miembro puede solicitar su retorno y un NPC no puede hacerlo',()=>{
  const p=new Player(0),command=registered.get('warland:venue_camara');
  p.ownsCamera=true;
  assert.equal(command.definition.cheatsRequired,false);
  assert.equal(command.callback({sourceType:'NPCDialogue',sourceEntity:p}).status,1);
  assert.equal(command.callback(origin(p)).status,0);
  system.queue.shift()();
  assert.equal(p.returnRequested,true);
  assert.match(p.messages.at(-1),/devolv/i);
});
test('Agenda agachado abre las opciones de cámara y guarda el ajuste solo en el jugador',async()=>{
  const p=new Player(0),other=new Player(0);
  p.isSneaking=true;p.pages=[];p.turns=[0];
  itemComponents.get('warland_venue:read_agenda').onUse({source:p});
  system.queue.shift()();await new Promise(done=>setImmediate(done));
  assert.deepEqual(p.pages,['Cámara de Venue']);
  assert.equal(p.getDynamicProperty('warland_venue:reduced_camera_motion'),true);
  assert.equal(other.getDynamicProperty('warland_venue:reduced_camera_motion'),undefined);
  p.turns=[0];
  assert.equal(registered.get('warland:venue_vista').callback(origin(p)).status,0);
  system.queue.shift()();await new Promise(done=>setImmediate(done));
  assert.equal(p.getDynamicProperty('warland_venue:reduced_camera_motion'),undefined);
});
test('Comando de menú: si el jugador sale antes de ejecutar, se descarta sin abrir el formulario',()=>{
  const p=new Player(1),before=calls.length;
  assert.equal(execute(origin(p)).status,0);
  p.isValid=false;system.queue.shift()();
  assert.equal(calls.length,before);
});
test('Nombres del equipo: menú en warland:venue, resto en warland:venue_* y ninguno conserva el prefijo antiguo',()=>{
  assert.ok(registered.has('warland:venue'));
  for(const name of ['desarrollo','estado','ajuste','parcela','excluir','recuperar','iniciar','cancelar','ensayo'])assert.ok(registered.has('warland:venue_'+name),name);
  assert.deepEqual([...registered.keys()].filter(n=>n.startsWith('warland_venue:')),[]);
  assert.ok(enums.has('warland:venue_ajuste'));assert.equal(enums.has('warland_venue:ajuste'),false);
});
test('Comando real de menú: operador nivel 1 llega al formulario',()=>{
  const p=new Player(1),before=calls.length;
  assert.equal(execute(origin(p)).status,0);
  system.queue.shift()();assert.equal(calls.length,before+1);assert.equal(calls.at(-1),p);
});
test('Comando real: miembro sin permiso no encola ni abre el menú',()=>{
  const before=system.queue.length;
  assert.equal(execute(origin(new Player(0))).status,1);assert.equal(system.queue.length,before);
});
test('Permiso revocado entre callback y siguiente tick impide abrir el menú',()=>{
  const p=new Player(1),before=calls.length;
  assert.equal(execute(origin(p)).status,0);p.commandPermissionLevel=0;
  system.queue.shift()();assert.equal(calls.length,before);
  assert.equal(p.messages.at(-1),'[Venue] Se requiere un jugador administrador para esta acción.');
});
test('Bloques, NPC y entidades ajenas no heredan el acceso de GameDirectors',()=>{
  for(const source of [
    {sourceType:'Block',sourceBlock:{},sourceEntity:new Player(1)},
    {sourceType:'NPCDialogue',initiator:new Player(1)},
    {sourceType:'Entity',sourceEntity:{commandPermissionLevel:4}},
    {sourceType:'Server',sourceBlock:{}}
  ])assert.throws(()=>requireVenueCommand(source));
});
test('La consola conserva las órdenes administrativas sin suplantar jugador',()=>{
  assert.doesNotThrow(()=>requireVenueCommand({sourceType:'Server'}));
  assert.throws(()=>requireVenueCommand({sourceType:'Unknown'}));
});

test('Registro real: ajuste solo expone los cuatro controles administrativos',()=>{
 assert.deepEqual(enums.get('warland:venue_ajuste'),['enabled','reduced','camera','diagnostics']);
});

test('Agenda: miembro hojea, vuelve al inicio y cierra; la consola no abre la lectura',async()=>{
 const command=registered.get('warland:agenda'),p=new Player(0);
 assert.equal(command.definition.cheatsRequired,false);
 assert.equal(command.callback({sourceType:'Server'}).status,1);
 p.pages=[];p.turns=[0,2,2,2,1];
 assert.equal(command.callback(origin(p)).status,0);
 system.queue.shift()();
 await new Promise(done=>setImmediate(done));
 assert.deepEqual(p.pages.map(t=>t.split(' · ')[1]),['Meteorito','Grietas del Vacío ‹','Meteorito ›','Herrero Nómada ›','Colosos errantes ›']);
});


test('Usar cada libro abre su propia primera hoja; el bestiario lee las notas existentes',async()=>{
 const p=new Player(0);
 p.getDynamicProperty=k=>k==='warland_venue:observed_coastal_crab'?true:undefined;
 for(const [item,turns,expected] of [
   ['read_bestiary',[0,0,0,1],['Bestiario de Warland · Coloso de Geoda','Bestiario de Warland · Gorila de la selva ‹','Bestiario de Warland · Búho Áureo del Páramo ‹','Bestiario de Warland · Crustáceo costero ✎ ‹']],
   ['read_agenda',[1],['Agenda de Warland · Meteorito']]
 ]){
   p.pages=[];p.turns=turns;
   itemComponents.get('warland_venue:'+item).onUse({source:p});
   system.queue.shift()();await new Promise(done=>setImmediate(done));
   assert.deepEqual(p.pages,expected);
 }
});

test('Agenda muestrea su plazo solo al abrir y al volver a la página',async()=>{
  const p=new Player(0),oldNow=Date.now;
  p.pages=[];p.forms=[];p.turns=[2,0,1];
  let now=10_000;Date.now=()=>now;
  p.onForm=()=>{if(p.forms.length===2)now+=3_000;};
  Venue.current.state.event={phase:'sealed',sealUntil:19_350};
  try{
    registered.get('warland:agenda').callback(origin(p));
    system.queue.shift()();await new Promise(done=>setImmediate(done));
    assert.equal(p.forms.length,3);
    assert.match(p.forms[0].text,/Abre en 10 s/);
    assert.match(p.forms[2].text,/Abre en 7 s/);
  }finally{delete Venue.current.state.event;Date.now=oldNow;}
});

test('Bestiario agachado abre estadísticas y solo ofrece reclamar el trofeo pendiente',async()=>{
  for(const pending of [true,false]){
    const p=new Player(0);
    p.pages=[];p.forms=[];p.turns=[0,pending?0:1];p.isSneaking=true;
    if(pending)p.pending='geode_colossus';
    recordColossusCompletion(p,'geode_colossus','visit-1');
    itemComponents.get('warland_venue:read_bestiary').onUse({source:p});
    system.queue.shift()();await new Promise(done=>setImmediate(done));
    system.queue.shift()();await new Promise(done=>setImmediate(done));
    assert.deepEqual(p.pages,['Mi progreso · Colosos','Coloso de Geoda · Progreso']);
    assert.match(p.forms[0].text,/Individual 0\/3/);
    assert.match(p.forms[0].text,/En equipo 0\/3/);
    assert.match(p.forms[1].text,/Encuentros acumulados · 1/);
    assert.match(p.forms[1].text,/Recorridos completos · 0/);
    assert.match(p.forms[1].text,/Ensayos · 0/);
    assert.ok(p.forms[1].text.includes('El total incluye registros anteriores sin clasificar.'));
    assert.equal(p.forms[1].buttons.some(([label])=>label==='Reclamar trofeo'),pending);
    assert.equal(p.claimed,pending?'geode_colossus':undefined);
  }
});

test('Opciones muestra el historial y abre una ficha de la guía a petición del jugador',async()=>{
  recordVenueEventStart('colossi','visit-1','geode_colossus');
  for(const [turns,pages] of [
    [[7,0],['Cámara de Venue','Historial de eventos']],
    [[8,2,0,1],['Cámara de Venue','Guía de equipo','Encantamientos','Sifón Astral I–II']]
  ]){
    const p=new Player(0);
    p.pages=[];p.forms=[];p.turns=[...turns];
    assert.equal(registered.get('warland:venue_vista').callback(origin(p)).status,0);
    for(let step=0;step<8&&system.queue.length;step++){
      system.queue.shift()();await new Promise(done=>setImmediate(done));
    }
    assert.deepEqual(p.pages,pages);
    if(turns[0]===7)assert.match(p.forms[1].text,/Coloso de Geoda/);
  }
});

test('Vista · Estrellas de eventos y guía de colosos se desactiva sin tocar los demás ajustes de cámara',async()=>{
  const p=new Player(0);p.pages=[];p.forms=[];p.turns=[2,9];
  assert.equal(registered.get('warland:venue_vista').callback(origin(p)).status,0);
  system.queue.shift()();await new Promise(done=>setImmediate(done));
  assert.equal(p.forms[0].buttons[2][0],'Estrellas de eventos y guía de colosos · Sí');
  assert.equal(p.forms[1].buttons[2][0],'Estrellas de eventos y guía de colosos · No');
  assert.equal(p.getDynamicProperty('warland_venue:display_options_v1'),32);
});
test('Permisos: nivel de comando GameDirectors sin ser operador de jugador no basta',()=>{
  assert.equal(isVenueOperator(new Player(1,1)),false);
  assert.equal(isVenueOperator(new Player(1,0)),false);
  assert.throws(()=>requireVenueOperator(new Player(1,1)));
  assert.equal(isVenueOperator(new Player(1,2)),true);
  assert.equal(isVenueOperator(new Player(0,2)),false);
});
