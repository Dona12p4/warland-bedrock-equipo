import assert from 'node:assert/strict';
import test from 'node:test';
import {observationKey,species} from '../src/core/BestiaryProgress.js';
import {hasCompletedBestiary,readBestiaryProgress,readBestiarySummary,
  recordColossusCompletion,recordColossusObservation} from '../src/bedrock/BestiaryProgress.js';

function player(properties=new Map()){
  return {isValid:true,properties,writes:0,getDynamicProperty:key=>properties.get(key),
    setDynamicProperty(key,value){this.writes++;properties.set(key,value);}};
}

test('Bestiario conserva las notas existentes y reconoce las cinco especies completadas',()=>{
  const p=player(),other=player();
  p.properties.set(observationKey('coastal_crab'),true);
  assert.deepEqual(readBestiarySummary(p),{notes:1,completedSpecies:0,sharedSpecies:0,completed:0});
  for(const kind of species){
    assert.equal(recordColossusCompletion(p,kind,'170-1'),true);
    assert.equal(recordColossusCompletion(p,kind,'170-1'),false);
  }
  assert.equal(recordColossusCompletion(p,'coastal_crab','185-2'),true);
  assert.equal(recordColossusCompletion(p,'coastal_crab','170-1'),false);
  assert.equal(p.writes,species.length+1);
  const relog=player(p.properties);
  assert.equal(hasCompletedBestiary(relog),true);
  assert.equal(hasCompletedBestiary(other),false);
  assert.equal(readBestiarySummary(relog).completed,6);
  assert.equal(readBestiarySummary(relog).notes,1);
});

test('Una observación personal se amplía a grupal en la misma visita sin contarla dos veces',()=>{
  const p=player();
  recordColossusObservation(p,'geode_colossus','25-1',false);
  recordColossusObservation(p,'geode_colossus','25-1',true);
  recordColossusObservation(p,'geode_colossus','25-1',true);
  const {observations,shared}=readBestiaryProgress(p).species.geode_colossus;
  assert.deepEqual({observations,shared},{observations:1,shared:1});
  assert.equal(p.writes,2);
});

test('Un registro corrupto queda intacto al observar o completar',()=>{
  const p=player(),key='warland_venue:bestiary_progress';
  p.properties.set(key,'{"schema":2,"species":{}}');
  assert.throws(()=>recordColossusCompletion(p,'golden_owl','1-1'));
  assert.throws(()=>recordColossusObservation(p,'golden_owl','1-1',true));
  assert.equal(p.writes,0);
  assert.equal(hasCompletedBestiary(p),false);
});

import {recoverFinalist,markFinalist,settleEncounter} from '../src/bedrock/ColossusResults.js';
import {recordPerfectDodge} from '../src/bedrock/BestiaryProgress.js';
import {masteryPages} from '../src/core/BestiaryMastery.js';
test('Maestría · registro sin conexión, persistencia, doble inicio de sesión y cosmético único',()=>{
 const p=player(),world=player(),kind='geode_colossus',messages=[];
 p.sendMessage=line=>messages.push(line);
 recordColossusCompletion(p,kind,'legacy');
 markFinalist(world,p,'one');
 settleEncounter(world,{kind,token:'one',quick:false,completedMs:75000,exceptional:true},()=>[]);
 recoverFinalist(world,p);recoverFinalist(world,p);
 assert.equal(readBestiaryProgress(p).species[kind].completed,2);
 assert.equal(masteryPages(readBestiaryProgress(p)).length,1);
 markFinalist(world,p,'one');
 settleEncounter(world,{kind,token:'one',quick:true},()=>[p]);
 markFinalist(world,p,'two');
 settleEncounter(world,{kind,token:'two',quick:true,exceptional:true},()=>[p]);
 for(const [token,completedMs] of [['timer',undefined],['faster',70000],['slower',90000]]){
   markFinalist(world,p,token);
   settleEncounter(world,{kind,token,quick:false,completedMs},()=>[p]);
 }
 recordPerfectDodge(p,kind);recordPerfectDodge(p,kind);
 const data=readBestiaryProgress(player(p.properties)),e=data.species[kind];
 assert.deepEqual([e.completed,e.full,e.practice,e.bestMs],[6,4,1,70000]);
 const pages=masteryPages(data);
 assert.equal(pages.length,2);assert.match(pages[0].body,/1 min 10 s/);
 assert.equal(messages.filter(m=>m.includes('Geoda excepcional')).length,1);
});
