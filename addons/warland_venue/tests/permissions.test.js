import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// Ejecuta el registro y los guards reales. El doble representa un operador
// dedicado de nivel 1; no simula un cliente ni acredita el formulario en Bedrock.
const url=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=url(`
export const CommandPermissionLevel={Any:0,GameDirectors:1,Admin:2,Host:3,Owner:4};
export const CustomCommandSource={Entity:'Entity',Block:'Block',NPCDialogue:'NPCDialogue',Server:'Server'};
export const CustomCommandStatus={Success:0,Failure:1};
export const CustomCommandParamType={Enum:0,Boolean:1,Integer:2};
export const calls=[];
export class Player {
  isValid=true;messages=[];
  constructor(level){this.commandPermissionLevel=level;}
  sendMessage(message){this.messages.push(message);}
  getDynamicProperty(){return undefined;}
}
export const system={queue:[],beforeEvents:{startup:{subscribe(f){system.startup=f;}}},run(f){system.queue.push(f);},runTimeout(f){queueMicrotask(f);},runInterval(){}};
export const world={afterEvents:{worldLoad:{subscribe(f){world.load=f;}}}};
`);
const venue=url('export class Venue {state={settings:{enabled:true}};isSearching(){return false;}registerSafety(){} status(){return "test";}}');
const menu=url(`import {calls} from '@minecraft/server';export function menu(p){calls.push(p);}export const development=menu,inventoryMenu=menu;`);
const presentation=url('export function registerPresentation(){} export function clearOwnedCamera(){}');
registerHooks({resolve(specifier,context,next){
  if(specifier==='@minecraft/server')return {url:engine,shortCircuit:true};
  if(context.parentURL?.endsWith('/src/bedrock/PlayerJournal.js')){
    if(specifier==='@minecraft/server-ui')return {url:url('export class ActionFormData { title(t){this.t=t;return this;}body(){return this;}button(){return this;}async show(p){p.pages.push(this.t);return p.turns.length?{selection:p.turns.shift()}:{canceled:true};} } export const FormCancelationReason={UserBusy:"UserBusy"};'),shortCircuit:true};
    const names={'./SmithPreview.js':'smithJournalStatus','./VoidRift.js':'riftJournalStatus','./Colossi.js':'colossusJournalStatus','./EventSchedule.js':'eventSearchBusy','./EventSettings.js':'eventSettings'};
    if(names[specifier])return {url:url('export function '+names[specifier]+(names[specifier]==='eventSettings'?'(){return {};}':'(){}')),shortCircuit:true};
  }
  if(context.parentURL?.endsWith('/src/main.js')){
    if(specifier==='./bedrock/RiftAnvilTransaction.js')return {url:url('export function hasPendingRiftAnvil(){return false;}'),shortCircuit:true};
    if(specifier==='./bedrock/RiftAnvil.js')return {url:url('export function registerRiftAnvilRecovery(){}'),shortCircuit:true};
    if(specifier==='./bedrock/RiftEnchantCombat.js')return {url:url('export function registerRiftEnchantCombat(){}'),shortCircuit:true};
    if(specifier==='./bedrock/SmithPreview.js')return {url:url('export function smithBusy(){return false;} export function registerSmithPreview(){} export function isSmithPreview(){return false;}export function smithBlocksCombat(){return false;}'),shortCircuit:true};
    if(specifier==='./bedrock/FlightTrace.js')return {url:url('export function traceCreativeAscent(){}'),shortCircuit:true};
    if(specifier==='./bedrock/ZephyrCloak.js')return {url:url('export function registerZephyrCloak(){}'),shortCircuit:true};
    const replacement={'./bedrock/MoltHook.js':url('export function registerMoltHookComponent(){} export function registerMoltHook(){}'),'./bedrock/VoidRift.js':url('export function registerVoidRift(){} export function openRift(){} export function openScheduledRift(){} export function riftBusy(){return false;}'),'./bedrock/KineticLeap.js':url('export function registerKineticLeap(){}'),'./bedrock/ColossusArmorLore.js':url('export function registerArmorLore(){}'),'./bedrock/PrimordialTotem.js':url('export function registerPrimordialTotem(){} export function registerPrimordialTotemComponent(){}'),'./bedrock/ColossusGear.js':url('export function registerColossusGear(){} export function registerColossusGearComponents(){}'),'./bedrock/Colossi.js':url('export function registerColossi(){} export function startColossus(){}'),'./bedrock/EventSchedule.js':url('export function eventSearchBusy(){return false;} export function registerEventSchedule(){}'),'./bedrock/ShadowDaggers.js':url('export function registerShadowDaggers(){} export function registerShadowDaggersComponents(){}'),'./bedrock/HorizonBow.js':url('export function registerHorizonBow(){}'),'./bedrock/Equipment.js':url('export function registerEquipment(){} export function registerEquipmentComponents(){}'),'./bedrock/Forge.js':url('export function registerForge(){} export function canDescribeArmor(){return true;} export function isForgeProtected(){return false;}'),'./bedrock/Venue.js':venue,'./bedrock/Menu.js':menu,'./bedrock/Presentation.js':presentation}[specifier];
    if(replacement)return {url:replacement,shortCircuit:true};
  }
  return next(specifier,context);
}});
const {Player,system,world,calls}=await import('@minecraft/server');
const {isVenueOperator,requireVenueOperator,requireVenueCommand}=await import('../src/bedrock/Permissions.js');
await import('../src/main.js');
const registered=new Map(),enums=new Map(),itemComponents=new Map();
system.startup({itemComponentRegistry:{registerCustomComponent(id,hooks){itemComponents.set(id,hooks);}},customCommandRegistry:{registerEnum(name,values){enums.set(name,values);},registerCommand(definition,callback){registered.set(definition.name,{definition,callback});}}});
world.load();
const origin=p=>({sourceType:'Entity',sourceEntity:p});
const execute=registered.get('warland_venue:menu').callback;

test('Permisos: operador dedicado nivel 1 admitido; miembro nivel 0 e inválido rechazados',()=>{
  assert.equal(isVenueOperator(new Player(1)),true);
  assert.doesNotThrow(()=>requireVenueOperator(new Player(1)));
  assert.throws(()=>requireVenueOperator(new Player(0)));
  const gone=new Player(1);gone.isValid=false;assert.equal(isVenueOperator(gone),false);
});
test('Registro real: todos los comandos usan el nivel de operador, con la agenda pública como única excepción',()=>{
  assert.equal(registered.size,20);
  assert.ok(registered.has('warland_venue:medir_vuelo'));
  assert.equal(registered.has('warland_venue:libros_prueba'),false);
  for(const command of ['spawn_colossus','spawn_centipede','spawn_coastal_crab','spawn_golden_owl','spawn_gorilla','spawn_void_rift'])assert.ok(registered.has('warland_venue:'+command));
  assert.ok(registered.has('warland_venue:aleatorio'));
  for(const {definition} of registered.values())assert.equal(definition.permissionLevel,definition.name==='warland_venue:agenda'?0:1,definition.name);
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
 assert.deepEqual(enums.get('warland_venue:ajuste'),['enabled','reduced','camera','diagnostics']);
});

test('Agenda: miembro hojea, vuelve al inicio y cierra; la consola no abre la lectura',async()=>{
 const command=registered.get('warland_venue:agenda'),p=new Player(0);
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
