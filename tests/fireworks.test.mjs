import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const path='packs/behavior_packs/WARLAND_Fireworks_BP/scripts/';
const schedule=readFileSync(path+'schedule.js','utf8').replaceAll('export ','');
const {anniversary,partyCenters,finalNight,SHOTS,GAP}=runInNewContext(schedule+'\n({anniversary,partyCenters,finalNight,SHOTS,GAP})');
test('midnight on the 365th day, not the manual lobby calendar',()=>{
    assert.equal(anniversary(363,18000),0);
    assert.equal(anniversary(364,17999),0);
    assert.equal(anniversary(364,18000),1);
    assert.equal(anniversary(364,18100),0);
    assert.equal(anniversary(365,18000),0);
    assert.equal(anniversary(729,18015),2);
    assert.equal(finalNight(364,17000),true);
    assert.equal(finalNight(364,18000),false);
    assert.equal(finalNight(365,17000),false);
});
test('nearby players share the same visual budget',()=>{
    const crowd=Array.from({length:20},(_,i)=>({x:i,y:88,z:i*2}));
    assert.equal(partyCenters(crowd).length,1);
    assert.equal(partyCenters([...crowd,{x:200,z:250}]).length,2);
    assert.equal(SHOTS,100);assert.equal(SHOTS*GAP,400);
});
function session(storage, day, players){
    let tick,created=0;
    const dim={getTopmostBlock:()=>({y:80}),heightRange:{max:320},getPlayers:()=>players,
        spawnEntity(){created++;return {applyImpulse(){}}},playSound(){}};
    const world={getTimeOfDay:()=>18000,getDay:()=>day,getDimension:()=>dim,
        beforeEvents:{playerInteractWithBlock:{subscribe(){}}},
        getDynamicProperty:key=>storage.get(key),setDynamicProperty:(key,v)=>storage.set(key,v)};
    const system={runInterval:f=>tick=f,runTimeout(){},beforeEvents:{startup:{subscribe(){}}}};
    const src=readFileSync(path+'main.js','utf8').replace(/^import .+;$/gm,'').replaceAll('export ','');
    runInNewContext(schedule+'\n'+src,{system,world});
    tick();tick();
    return created;
}
test('only one event per year including reloads, no wasted show with nobody online',()=>{
    const db=new Map(),p={location:{x:22,y:82,z:3},sendMessage(){}};
    assert.equal(session(db,364,[]),0);assert.equal(db.size,0);
    assert.equal(session(db,364,[p,p]),1);
    assert.equal(session(db,364,[p]),0);
    assert.equal(session(db,729,[p]),1);
});
