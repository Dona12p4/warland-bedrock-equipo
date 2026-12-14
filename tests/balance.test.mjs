import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze,comparisons} from '../tools/reporting/combat-aggregate.mjs';
const hit=(extra={})=>({version:'0.8.41',run:'abc',tick:100,at:6000,src:'minecraft:player',mode:'Survival',actor:'p1',victim:'mob1',dst:'minecraft:zombie',dim:'minecraft:overworld',weapon:'minecraft:diamond_sword',cause:'entityAttack',charge:1,damage:6,loss:5,kill:false,...extra});
const incoming=(extra={})=>hit({src:'minecraft:zombie',mode:null,targetMode:'Survival',actor:'mob1',victim:'p1',dst:'minecraft:player',weapon:'',damage:4,loss:4,max:20,charge:null,...extra});
test('one duel, one confirmed death, observed damage separate from overkill',()=>{
    const r=analyze([incoming(),hit({tick:102}),hit({tick:142,kill:true,loss:1})]);
    assert.equal(r.creatures.length,1);
    assert.equal(r.creatures[0][4],1);assert.equal(r.creatures[0][13],1);
    assert.equal(r.weapons[0][14],6);assert.equal(r.weapons[0][23],3);
    assert.equal(r.weapons[0][17],2);assert.equal(r.weapons[0][18],2);
    assert.equal(r.armor[0][16],.2);
});
test('idle gap, sessions and deaths split encounters, failed kills never produce times',()=>{
    const r=analyze([hit(),hit({tick:401}),hit({tick:408,kill:true}),hit({tick:409}),hit({run:'next'})]);
    assert.equal(r.weapons[0][10],4);
    assert.equal(analyze([hit()]).weapons[0][18],null);
});
test('do not conflate mixed tools, projectile with weapon held after firing, or ambient damage',()=>{
    const r=analyze([hit(),hit({tick:104,weapon:'minecraft:iron_sword',kill:true}),incoming({actor:'',src:'',cause:'fall'}),hit({tick:120,projectile:'minecraft:arrow',weapon:'',cause:'projectile'})]);
    assert(r.weapons.every(w=>w[19]===0));
    assert.equal(r.creatures.length,1);assert.equal(r.armor[0][4],'Entorno');
    assert(r.weapons.some(w=>w[4].includes('sin confirmar')));
});
test('armor compares with unarmored, only under the same conditions',()=>{
    const x=analyze([incoming(),incoming({tick:102,armor:'|warland:osario||',damage:3})]);
    assert.equal(x.pairs.length,1);assert.equal(x.pairs[0][8],-.25);assert.equal(x.pairs[0][9],'Pocos datos');
    assert.equal(analyze([incoming(),incoming({armor:'|warland:osario||',defense:'resistance:1'})]).pairs.length,0);
});
test('alerts require enough comparable duels and a large difference, never mix game versions',()=>{
    const list=[];
    for(let i=0;i<10;i++)list.push(hit({duel:i,damage:9}),hit({weapon:'minecraft:iron_sword',duel:i+10,damage:6}));
    const pairs=comparisons([...list,hit({version:'other',duel:32,damage:99})]);
    assert.equal(pairs.length,2);assert.equal(pairs[0][9],'Revisar daño alto');
    assert.equal(pairs[1][9],'Revisar daño bajo');assert.equal(pairs[0][8],.5);
});
test('PvP is a separate matchup and events without a player do not count',()=>{
    const r=analyze([hit({victim:'p2',dst:'minecraft:player',targetMode:'Survival'}),hit({src:'minecraft:zombie'})]);
    assert.equal(r.creatures.length,0);assert.equal(r.armor[0][4],'PvP');assert.equal(r.details.length,1);
});
test('one-shot metric needs a confirmed kill from full health',()=>{
    const one=(before)=>analyze([hit({before,max:20,kill:true})]).weapons[0][20];
    assert.equal(one(1),0);assert.equal(one(null),0);assert.equal(one(20),1);
});

// Exercise the shipped journal without connecting to a player's world.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
function reload(props){
    const source=readFileSync(new URL('../packs/behavior_packs/WARLAND_BP/scripts/report-journal.js',import.meta.url),'utf8')
        .replace(/^import .*;\r?\n/,'').replaceAll('export function','function');
    const world={getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v)};
    return runInNewContext(source+'\n({journal,recordCombat,recordSecurity})',
        {world,system:{run:f=>f()},console:{warn:()=>{}}});
}
test('a reload keeps history, rolls only the combat ring, and leaves security pages separate',()=>{
    const props=new Map();
    const j=reload(props);
    j.recordSecurity({schema:2,category:'security',at:123});
    for(let i=1;i<=8192;i++)j.journal('combat',{i});
    assert.equal(props.get('warland:report_v1_combat_cursor'),511);
    const next=reload(props);
    next.journal('combat',{i:8193});
    assert.equal(props.get('warland:report_v1_combat_cursor'),512);
    assert.deepEqual(JSON.parse(props.get('warland:report_v1_combat_0')),[{i:8193}]);
    assert.equal(JSON.parse(props.get('warland:report_v1_combat_1'))[0].i,17);
    assert.equal(JSON.parse(props.get('warland:report_v1_security_0'))[0].at,123);
});
test('UTF-8 size guard seals pages early and rejects an oversized entry without losing history',()=>{
    const props=new Map(),j=reload(props);
    j.journal('combat',{msg:'音'.repeat(5100)});
    j.journal('combat',{msg:'音'.repeat(5000)});
    assert.equal(props.get('warland:report_v1_combat_cursor'),1);
    assert.throws(()=>j.journal('combat',{msg:'音'.repeat(10000)}),/Oversized/);
    assert.equal(JSON.parse(props.get('warland:report_v1_combat_1'))[0].msg.length,5000);
});
