import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import test from 'node:test';
const load=k=>fs.readFileSync(new URL('../packs/behavior_packs/WARLAND_BP/scripts/'+k+'.js',import.meta.url),'utf8').replace(/^import .*$/gm,'').replaceAll('export ','');
function setup(){
 const actions=new Map(),teams=[],ctx=vm.createContext({
    teamFor:(rows,id)=>rows.find(t=>t.members.includes(id)),createTerritorySelector:()=>({}),
    registerAction:(key,action)=>actions.set(key,action),
    system:{beforeEvents:{startup:{subscribe(fn){fn({customCommandRegistry:{registerCommand(){}}})}}}},
    CommandPermissionLevel:{},CustomCommandParamType:{}
 });
 vm.runInContext(load('team-style')+'\n'+load('commands'),ctx);
 ctx.registerCommands({teams,recordFor:p=>p,ready:()=>true,message(){},audit(){},persistTeam(){}});
 return {actions,teams};
}
test('Two competing saves use the latest roster, including final ownership and visible-name equality',()=>{
 const {actions,teams}=setup(),a={id:'A'},b={id:'B'};
 actions.get('crear')(a,'§6Dona §bAmigos');
 assert.throws(()=>actions.get('crear')(b,'§aDONA AMIGOS'),/ya existe/);
 assert.equal(teams.length,1);teams[0].members.push(b.id);teams[0].owner=b.id;
 assert.throws(()=>actions.get('nombre')(a,'Cambio'),/líder/);
 for(const bad of ['abc§','§§x','§zAB','Dona  Amigos','Dona Amigos ','§kDona','§aD§§bona','ab§f'])assert.throws(()=>actions.get('nombre')(b,bad));
 assert.equal(teams[0].name,'§6Dona §bAmigos');
 actions.get('nombre')(b,'§eDona §dAmigos');
 assert.equal(teams[0].name,'§eDona §dAmigos');
});
