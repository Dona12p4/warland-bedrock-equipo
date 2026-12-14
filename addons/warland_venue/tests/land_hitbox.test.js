import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {landGrades,landProfile,landReset} from '../src/core/LandHitbox.js';
import {syncLandHitbox} from '../src/bedrock/LandHitbox.js';

const profileData=kind=>JSON.parse(readFileSync('behavior_packs/entities/'+kind+'.json','utf8'))['minecraft:entity'];
const keys=['geode_colossus','astral_centipede'];
for(const kind of keys){
  test(kind+' · los pivotes alcanzan los dos extremos y el centro en vueltas completas',()=>{
    const {component_groups:groups,events}=profileData(kind);
    const cent=kind==='astral_centipede';
    const sections=cent?Array.from({length:25},(_,i)=>[i*.5-6,.79]):
      [[-2.92,2.12],[-2.3,2.35],[-1.6,2.35],[0,2.35],[1.2,2.35],[2.45,2.55],[3.58,2.15],[4.05,2.15],[0,4.5]];
    const used=new Set();
    for(const [front,rear] of landGrades[kind]){
      for(let yaw=-180;yaw<180;yaw++){
        const id=landProfile(kind,yaw,front,rear);
        used.add(id);
        const boxes=groups[id]['minecraft:custom_hit_test'].hitboxes;
        const dx=-Math.sin(yaw*Math.PI/180),dz=Math.cos(yaw*Math.PI/180);
        for(const [z,y] of sections){
          const grade=(z>0?front:rear)/100,cos=1/Math.sqrt(1+grade*grade);
          const height=(y+z*grade)*(cent?1:cos),along=cent?z:(z-y*grade)*cos;
          assert.ok(boxes.some(b=>Math.abs(b.pivot[1]-height)<=b.height/2&&
            Math.max(Math.abs(b.pivot[0]-along*dx),Math.abs(b.pivot[2]-along*dz))<=b.width/2),
            [kind,id,yaw,z,y].join(' '));
        }
      }
    }
    assert.deepEqual(new Set(events[landReset].remove.component_groups),used);
    for(const id of used){
      assert.deepEqual(events[id].add.component_groups,[id]);
      assert.deepEqual(events[id+'_off'].remove.component_groups,[id]);
      assert.deepEqual(Object.keys(groups[id]),['minecraft:custom_hit_test']);
    }
  });
}

test('El cambio de rumbo usa el giro físico, se deduplica y no se filtra al recorrido clásico',()=>{
  let yaw=90;
  const events=[],mob={getRotation:()=>({y:yaw}),getProperty:()=>0,triggerEvent:id=>events.push(id)};
  const trip={duel:true,phase:'walk',kind:'geode_colossus',dx:0,dz:1};
  for(const kind of ['gorilla','coastal_crab','golden_owl'])syncLandHitbox({...trip,kind},mob);
  syncLandHitbox({...trip,duel:undefined},mob);
  syncLandHitbox({...trip,closing:true},mob);
  syncLandHitbox({...trip,phase:'ending'},mob);
  assert.deepEqual(events,[]);
  syncLandHitbox(trip,mob);
  const old=landProfile(trip.kind,90,0,0);
  yaw=91;syncLandHitbox(trip,mob);
  assert.deepEqual(events,[landReset,old]);
  yaw=-90;syncLandHitbox(trip,mob);
  const next=landProfile(trip.kind,-90,0,0);
  assert.notEqual(next,old);
  assert.deepEqual(events,[landReset,old,old+'_off',next]);
  syncLandHitbox(trip,{...mob});
  assert.deepEqual(events.slice(-2),[landReset,next]);
});
