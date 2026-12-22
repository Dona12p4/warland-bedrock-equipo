import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import assert from 'node:assert/strict';
import {test as check} from 'node:test';
const root='packs/behavior_packs/WARLAND_BP/scripts';
const read=f=>fs.readFileSync(path.join(root,f+'.js'),'utf8').replace(/^\uFEFF/,'').replace(/^import .*$/gm,'').replace(/\bexport /g,'');
const cut=(s,a,b)=>{let i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,a);return s.slice(i,j)};
const core=read('core'),menu=read('inventory-menu'),book=read('bitacora');
const code=[read('actions'),read('team-style'),core.match(/const teamFor = .*;/)[0],
  core.match(/function acceptInvite\([\s\S]*?\n\}/)[0],read('commands'),
  book.match(/^const (?:TABS|tabs|PAGES|ART|lines|link|countText)=.*;/gm).join('\n'),book.slice(book.indexOf('function paginate(')),
  cut(menu,'async function confirm(','function render('),
  cut(menu,'async function choose(','async function open('),
  'registerCommands(ctx);'].join('\n');
const test=(operator=false)=>{
  let time=1700000000000, forms=[],audits=[];
  const one={id:'1',name:'Uno',isValid:true},two={id:'2',name:'Dos',isValid:true},guest={id:'3',name:'Tres',isValid:true};
  const ctx={teams:[],ready:()=>true,w3:{repo:{get(){}},getSeason(){}},recordFor:p=>p,persistTeam(){},message(){},audit:(t,n,d)=>audits.push(t)};
  const send=async()=>{assert(forms.length);let r=forms.shift();await Promise.resolve();if(typeof r==='function')r=r();return typeof r==='string'?{formValues:[r]}:{selection:r}};
  class Form{title(){return this}body(){return this}textField(){return this}submitButton(){return this}button(){return this}show(){return send()}}
  const c=vm.createContext({ctx,busy:new Map(['1','2','3'].map(id=>[id,{}])),system:{beforeEvents:{startup:{subscribe:cb=>cb({customCommandRegistry:{registerCommand(){}}})}},runTimeout:cb=>cb()},world:{getAllPlayers:()=>[one,two,guest]},CommandPermissionLevel:{},CustomCommandParamType:{},createTerritorySelector(){},operator:()=>operator,admin:()=>operator,
  Date:{now:()=>time},ActionFormData:Form,ModalFormData:Form,FormCancelationReason:{UserBusy:'busy'},CONFIG:{maxMembers:8},art:'',readDay:()=>1,plotZones:()=>[],render:()=>({show:send})});
  vm.runInContext(code,c);
  return {one,two,guest,teams:ctx.teams,forms,audits,act:c.performAction,later:()=>time+=100,page:(p=one,key='team-manage')=>c.pageData(p,key),edit:c.editTeam};
};
const report=[];
async function attempt(name,go,ok){
  let error='';try{await go()}catch(e){if(e.name!=='Error')throw e;error=e.message}
  report.push({name,error,ok:!!ok(error)});
}
for(const mode of ['same','different','reused','before','left','offline','rename','sameMembers']){
 const {one:p,guest,teams,act,later,forms,page}=test();
 act('crear',p,'Tierra');const t=teams[0];
 const row=page().rows.find(r=>r.text==='Cambiar nombre');
 function change(){
   if(mode==='same')return;
   if(mode==='sameMembers'){t.members.push(guest.id);return}
   if(mode==='offline'){p.isValid=false;return}
   if(mode==='rename'){act('nombre',p,'Sur');return}
   act('disolver',p,t.name);
   if(mode==='left')return;
   if(mode!=='reused')later();
   act('crear',p,'Nuevo');
 }
 if(mode==='before')change();
 forms.push('Rosa',()=>{if(mode!=='before')change();return 19});
 await attempt('edit/'+mode,()=>row.run(),err=>{
   if(mode==='same'||mode==='sameMembers')return !err&&teams[0]?.name==='Rosa';
   if(mode==='offline')return teams[0]?.name==='Tierra';
   if(mode==='left')return !!err&&!teams.length;
   return !!err&&teams[0]?.name===(mode==='rename'?'Sur':'Nuevo');
 });
}
for(const mode of ['intact','swapped','replaced','unrelated']){
 const {one:a,two:b,guest:g,teams,act,forms,page,later}=test();
 act('crear',a,'Norte');act('crear',b,'Sur');act('invitar',a,g.name);
 const first=teams[0];
 forms.push(()=>{
   if(mode==='swapped'){act('nombre',a,'Oeste');act('nombre',b,'Norte');act('invitar',b,g.name)}
   if(mode==='replaced'){act('disolver',a,'Norte');later();act('crear',a,'Norte');act('invitar',a,g.name)}
   if(mode==='unrelated')act('nombre',b,'Este');
   return 1;
 });
 await attempt('invite/'+mode,()=>page(g,'roster').rows.find(r=>r.text==='Invitaciones').run(),err=>['intact','unrelated'].includes(mode)?!err&&first.members.includes(g.id):!!err&&!teams.some(t=>t.members.includes(g.id)));
}
for(const mode of ['ok','reassigned','collision']){
 const {one:a,two:b,teams,act,forms,page}=test(true);
 act('crear',b,'Otro');act('crear',a,'Real');const other=teams[0],own=teams[1];
 const row=page().rows.find(r=>r.text==='Disolver equipo');
 if(mode==='collision')act('nombre',b,own.id);
 forms.push(()=>{if(mode==='reassigned'){act('disolver',a,'Real');act('nombre',b,own.id)}return 1});
 await attempt('disband/'+mode,()=>row.run(),err=>teams.length===1&&teams[0]===other&&(mode==='reassigned'?!!err:!err));
}

for(const mode of ['expired','revoked','renewed','full','assign','denied','typed','disconnect','normal','stale','changeOwner','typedCollision']){
 const {one:a,two:b,guest:g,teams,act,forms,page,later,audits}=test();
 act('crear',a,'§6Norte');act('crear',b,'Sur');
 const north=teams[0],south=teams[1];
 if(['expired','revoked','renewed','full','assign'].includes(mode)){
   act('invitar',a,g.name);
   forms.push(()=>{
     if(mode==='expired')north.invites[g.id]=1;
     if(mode==='revoked')delete north.invites[g.id];
     if(mode==='renewed'){later();act('invitar',a,g.name)}
     if(mode==='full')north.members.push(...'4567890');
     if(mode==='assign')south.members.push(g.id);
     return 1;
   });
   await attempt('invite/'+mode,()=>page(g,'roster').rows.find(r=>r.text==='Invitaciones').run(),err=>!!err&&!north.members.includes(g.id)&&!audits.includes('team_join'));
 }else if(mode==='denied'){
   await attempt(mode,()=>act('disolver',a,south.id),err=>err.includes('líder')&&teams.includes(south));
 }else if(mode==='typed'){
   await attempt(mode,()=>{act('invitar',a,g.name);act('aceptar',g,'norte');assert(north.members.includes(g.id));act('disolver',a,'NORTE')},err=>!err&&!teams.includes(north)&&teams.includes(south));
 }else if(mode==='typedCollision'){
   act('nombre',b,north.id);
   await attempt(mode,()=>act('disolver',a,north.id),err=>!!err&&teams.length===2);
 }else{
   const row=page().rows.find(r=>r.text==='Invitar jugador');
   forms.push(()=>{
     if(mode==='stale'){act('disolver',a,'norte');later();act('crear',a,'Luz')}
     if(mode==='changeOwner')north.owner=b.id;
     if(mode==='disconnect')a.isValid=false;
     return 1;
   });
   await attempt('outgoing/'+mode,()=>row.run(),err=>mode==='normal'?!err&&!!north.invites[g.id]:!teams.some(t=>t.invites[g.id])&&!audits.includes('team_invite'));
 }
}
assert.equal(report.length,27);
for(const v of report)check('Equipo · '+v.name,()=>assert.equal(v.ok,true,v.name+' '+v.error));
