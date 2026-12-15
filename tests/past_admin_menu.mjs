import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const path=new URL('../packs/behavior_packs/WARLAND_BP/scripts/',import.meta.url),calls=[],forms=[],replies=[];
const read=n=>fs.readFileSync(new URL(n,path),'utf8').replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,'');
let entering=true,flight=false,beta=true;
const core={ADMIN_NAMES:['danielgamersc','hatsudemiku'],inPast:p=>p.past,
 enterPast:async(p,...args)=>{calls.push(['enter',...args]);return entering;},exitPast:async(p,...args)=>calls.push(['exit',...args]),
 startPastFilm:p=>calls.push(['film']),stopPastFilm:p=>calls.push(['stop']),unstuckPast:p=>calls.push(['unstuck']),
 pastArrivalActive:()=>flight,startPastArrival:()=>{calls.push(['flight']);return true;}};
const ctx=vm.createContext(core);ctx.world={getDynamicProperty(){}};ctx.CommandPermissionLevel={GameDirectors:1,Admin:2,Any:0};vm.runInContext(read('operators.js'),ctx);vm.runInContext(read('past-admin-menu.js'),ctx);const page=vm.runInContext('pastAdminPage',ctx);
const player={isValid:true,getDynamicProperty(k){return k==='warland:first_journey_v1'?'complete':undefined},name:'DanielGamerSC',id:'admin',past:false,runCommand:c=>calls.push(['command',c]),getComponent:()=>({currentValue:20})};
assert.throws(()=>page({...player,name:'visitante'}),/administradores/);
let data=page(player);
assert.deepEqual(Array.from(data.rows.slice(0,-1),r=>r.id),['past-film','past-archive','past-intact','past-lobby','past-restart']);
assert.equal(data.rows.at(-2).page,'past-restart');
for(const r of data.rows.slice(0,-2))await r.run();
assert.deepEqual(calls.splice(0),[['film'],['film'],['enter',true],['command','warland:llegada']]);
player.past=true;await data.rows.find(r=>r.id==='past-lobby').run();assert.deepEqual(calls.at(-1),['exit',true]);
player.name='visitante';await assert.rejects(()=>data.rows.find(r=>r.id==='past-film').run(),/administradores/);player.name='DanielGamerSC';
class Form{constructor(){this.buttons=[];this.icons=[];}title(s){this.label=s;return this;}body(){return this;}button(s,icon){this.icons.push(icon);this.buttons.push(s.replace(/^§[0-7]§r/,''));return this;}async show(){forms.push({title:this.label,buttons:[...this.buttons],icons:this.icons});const next=replies.shift();return next?{selection:this.buttons.indexOf(next),canceled:false}:{canceled:true};}}
const events=new Proxy({}, {get:()=>({subscribe(){}})});
Object.assign(ctx,{pastAdminPage:page,world:{beforeEvents:events,afterEvents:events,getDynamicProperty:()=>beta},system:{beforeEvents:events},ActionFormData:Form,ModalFormData:Form,FormCancelationReason:{UserBusy:'busy'},ItemTypes:{get:()=>false},registerMenuInput(){},registerAction(){},performAction(){},freeBetaShop:()=>true,seasonDay:()=>1,W3:{},localDay:()=>'',teamTag(){}});
Object.assign(ctx,{activeMission:()=> 'easy',teamFor(){},localDay:()=>'',W3:{missionRewards:{easy:1,medium:2,hard:3}}});
vm.runInContext(read('guide-events.js'),ctx);
vm.runInContext(read('bitacora.js'),ctx);
Object.assign(ctx,vm.runInNewContext(read('warland3/domain.js')+'\n({heartQuote,heartCount})'));
vm.runInContext(read('inventory-menu.js'),ctx);const make=vm.runInContext('createInventoryMenu',ctx),messages=[];
const menu=make({ready:()=>true,recordFor:()=>({id:'a'}),teams:[],w3:{insurance:{enabled:()=>false,unavailable:()=>ctx.world.gameRules.keepInventory?{title:'No necesario',reason:'Ya se conserva el inventario.'}:{title:'No disponible',reason:'Todavía no está activo.'}},ensure(){},sync(){},repo:{get:()=>({days:{'':{easy:{target:600000,progress:0,paid:false}}},balance:0,maximumHealth:20})},getSeason:()=>({startedAt:null,firstMandateAt:null})},message:(p,s)=>messages.push(s)});
replies.push('Administración','Dimensiones','El Pasado y llegadas','Antes de la ceniza');
await menu.open(player);
assert.equal(forms[0].title,'WARLAND | Perfil');
assert.deepEqual(forms[0].buttons.slice(0,9),['Perfil','Misiones','Guía','Equipos','Parcelas','Ir al lobby','Progreso','§r','Administración']);
assert.equal(forms[3].title,'WL > El Pasado');assert.deepEqual(calls.at(-1),['enter',true]);assert.equal(forms.length,4);
ctx.world.gameRules={keepInventory:true};
forms.length=0;await menu.open(player,'health');assert(forms[0].buttons.includes('Probar muerte'));assert(forms[0].buttons.includes('Vida completa'));
assert(forms[0].buttons.includes('Seguro · No necesario'));
assert(!forms[0].buttons.includes('Probar seguro · Gratis'));
ctx.world.gameRules.keepInventory=false;
forms.length=0;await menu.open(player,'health');
assert(forms[0].buttons.includes('Seguro · No disponible'));
forms.length=0;await menu.open(player,'events');assert(forms[0].buttons.includes('Lluvia de meteoritos'));
forms.length=0;await menu.open(player,'main');assert(forms[0].buttons.includes('Globales'));
forms.length=0;player.name='visitante';await menu.open(player);assert(!forms[0].buttons.includes('Administración'));
forms.length=0;await menu.open(player,'past');assert.equal(forms.length,0);assert(messages.some(s=>/administradores/.test(s)));
forms.length=0;player.name='Hatsudemiku';beta=false;replies.push('Administración','Dimensiones');await menu.open(player);assert(forms[2].buttons.includes('El Pasado y llegadas'));
console.log('PASS: Administration/Beta navigation, authorized actions, hidden nonadmin access, travel menu closure, replay guard and return routing.');

// Inspect the owner and delegated menus after all journal changes are merged.
{
 const reader=vm.createContext({...ctx,owner:vm.runInContext('owner',ctx),
     requireAccess:ctx.requireAccess,delegated:vm.runInContext('delegated',ctx)});
 vm.runInContext(read('admin-inspector.js'),reader);ctx.roster=reader.roster;
 const other={name:'Prueba',isValid:true,id:'9'};
 ctx.world.getAllPlayers=()=>[player,other];ctx.world.getDynamicPropertyIds=()=>[];
 beta=true;forms.length=0;replies.push('Poderes de admin','Inventarios');await menu.open(player,'admin');
 assert.equal(forms.at(-1).title,'WL > Inventarios');assert(forms.at(-1).buttons.includes('Prueba'));
 assert(forms[1].buttons.includes('Administrar OP'));
 forms.length=0;replies.push('Administrar OP');await menu.open(player,'powers');
 assert(forms.at(-1).buttons.includes('Dar OP · Prueba'));
 forms.length=0;await menu.open(player,'admin');assert(!forms.at(-1).buttons.includes('Siguiente'));
 assert.deepEqual(forms.at(-1).buttons,['Volver','Línea del tiempo','Dimensiones','Eventos','Salud y seguro','Poderes de admin','Ver aviso inicial']);
 for(const f of forms)for(let i=2;i<f.buttons.length;i++)assert(f.icons[i]&&f.icons[i]!=='textures/ui/bitacora/admin',f.buttons[i]);
 ctx.world.getDynamicProperty=k=>k==='warland:operator_9'?'Prueba':true;
 forms.length=0;await menu.open({...player,...other},'powers');
 assert(forms[0].buttons.includes('Inventarios'));assert(!forms[0].buttons.includes('Administrar OP'));
 ctx.world.getDynamicProperty=()=>beta;beta=false;
}
// One keyboard form creates the team without an extra colour page.
const saved=[];
class Editor extends Form {
 textField(_k,_l,options){this.initial=options.defaultValue;return this;}
 submitButton(label){assert.equal(label,'Guardar');return this;}
 async show(){
  if(this.label==='WL > Equipo')return {canceled:true};
  if(this.label==='WARLAND | Equipos')return saved.length?{canceled:true}:{selection:6};
  assert.equal(this.label,'WL_TEAM|Nuevo equipo');
  return {canceled:false,formValues:[' Dona Amiguitos ']};
 }
}
ctx.system.runTimeout=fn=>fn();
Object.assign(ctx,{ActionFormData:Editor,ModalFormData:Editor,performAction:(key,p,name)=>saved.push([key,name])});
player.isValid=true;await menu.open(player,'roster');
assert.deepEqual(saved,[['crear','Dona Amiguitos']]);
// Rename a team with an existing color after a transient busy keyboard.
const team={id:'t',owner:'a',name:'§6Dona',members:['a'],claims:[]};
Object.assign(ctx,{teamFor:()=>team,plotZones:()=>[]});
let edits=0;
const screens=[];
class Rename extends Editor {
 async show(){
  screens.push(this.label);
  if(this.label==='WL > Equipo')return saved.length>1?{canceled:true}:{selection:this.buttons.indexOf('Cambiar nombre')};
  if(this.label==='WL + Renombrar equipo')return {selection:edits?2:0};
  if(this.label==='WL_TEAM|Renombrar equipo'){
   assert.equal(this.initial,'Dona');
   return ++edits===1?{canceled:true,cancelationReason:'busy'}:{formValues:['Dona Amigos']};
  }
  return {canceled:true};
 }
}
Object.assign(ctx,{ActionFormData:Rename,ModalFormData:Rename});
await menu.open(player,'team-manage');
assert.deepEqual(saved.at(-1),['nombre','Dona Amigos'],screens.join(' -> '));
assert.equal(edits,2);
// A real administrator can enable/disable the public catalog without touching the lobby.
const toggles={},choices=[],shown=[];
class TimelineForm extends Form{
 async show(){shown.push(this.buttons);return {selection:choices.shift(),canceled:false};}
}
const tc=vm.createContext({console:{warn(){}},ActionFormData:TimelineForm,world:{afterEvents:events,getDynamicProperty:k=>toggles[k],setDynamicProperty:(k,v)=>toggles[k]=v}});
for (const f of ['policy','runtime']){
 const txt=read('../../WARLAND_Lobby_BP/scripts/lobby-timeline-'+f+'.js');
 vm.runInContext(f==='runtime'?txt.split('world.afterEvents.playerLeave.subscribe')[0].split('system.beforeEvents.startup.subscribe')[0]:txt,tc);
}
const adm={name:'DanielGamerSC',id:'x',dimension:{id:'overworld'},isValid:true,sendMessage(){}};
await tc.showTimeline({...adm,name:'visitante'});assert.equal(shown.length,0);
for(const enabled of [true,false]){
 choices.push(6,1);await tc.showTimeline(adm);
 assert.equal(shown.at(-2)[6],'Guía');
 assert.equal(toggles['warland:guide_all']===true,enabled);
 assert.equal(tc.currentDay(),1);assert.deepEqual(Object.keys(toggles),['warland:guide_all']);
}
