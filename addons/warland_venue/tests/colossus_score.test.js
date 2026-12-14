import test from 'node:test';
import assert from 'node:assert/strict';
import {ColossusScore} from '../src/bedrock/ColossusScore.js';
import {colossusScoreSound,colossusScoreTrack,scoreSpecies} from '../src/core/ColossusScore.js';

const at=(x=0)=>({x,y:66,z:0});
const fight={enraged:false,fighting:true,telegraph:false};
function player(id,x,prefs){
  const sounds=[],particles=[];
  return {id,location:at(x),isValid:true,prefs,sounds,particles,
    tracks:[],stops:0,
    playMusic(name,options){this.tracks.push({name,options});},
    stopMusic(){this.stops++;},
    setDynamicProperty(key,value){this[key]=value;},
    getDynamicProperty(key){return this[key];},
    playSound(name,options){
      const sound={name,options,fades:[],stopped:false,stop(){this.stopped=true;},fade(time,volume){this.fades.push([time,volume]);}};
      sounds.push(sound);return sound;
    },
    spawnParticle(effect,point){particles.push([effect,point]);},
  };
}
function scene(kind='geode_colossus',duel=true){
  const p=player('full',4,{music:true,ambient:true,particles:true});
  const no=player('silent',6,{music:false,ambient:false,particles:false});
  const visuals=player('particles',8,{music:false,ambient:false,particles:true});
  const far=player('far',50,{music:true,ambient:true,particles:true}),location=at();
  const dimension={isChunkLoaded:()=>true,getPlayers({maxDistance,closest}){
    assert.equal(closest,8);
    return [p,no,visuals,far].filter(p=>Math.abs(p.location.x)<=maxDistance);
  }};
  const mob={location,dimension,isValid:true};
  const trip={kind,position:location,token:'trial',phase:'walk',duel,start:Date.now()};
  const score=new ColossusScore(p=>p.prefs);
  return {p,no,visuals,far,mob,trip,score};
}

test('La entrada de cada especie usa recursos propios una vez y preferencias individuales',()=>{
  for(const kind of Object.keys(scoreSpecies)){
    const {p,no,visuals,far,mob,trip,score}=scene(kind);
    for(let now=0;now<=24;now+=2)score.tick(trip,mob,now,{...fight,fighting:false});
    assert.deepEqual(p.sounds.map(sound=>sound.name),[colossusScoreSound(kind,'entry')]);
    assert.equal(p.sounds[0].options.loopCount,0);
    assert.equal(p.particles.length,4);
    assert.deepEqual(no.sounds,[]);assert.deepEqual(no.particles,[]);
    assert.deepEqual(visuals.sounds,[]);assert.equal(visuals.particles.length,4);
    assert.deepEqual(far.sounds,[]);assert.deepEqual(far.particles,[]);
  }
});

test('Bucle individual sin cortes por distancia dentro del aura, pausas ni avisos',()=>{
  const {p,no,mob,trip,score}=scene();
  const group=Array.from({length:12},(_,i)=>player('p'+i,90,p.prefs));
  for(let now=0;now<900;now+=20){
    score.tick(trip,mob,now,{...fight,telegraph:now%40===0,fighting:now<100,enraged:now>=400});
    score.syncZone(trip,[p,no,...group]);
  }
  for(const listener of [p,...group]){
    assert.deepEqual(listener.tracks.map(t=>t.name),['alert','fury'].map(t=>colossusScoreTrack(t,trip.kind)));
    assert.ok(listener.tracks.every(t=>t.options.loop));assert.equal(listener.stops,0);
  }
  score.syncZone(trip,[p]);
  assert.ok(group.every(g=>g.stops===1));
  assert.equal(no.tracks.length+no.stops,0);
  for(const reason of ['ended','cancelled'])score.finish(trip,mob,910,reason);
  assert.equal(p.stops,1);
  assert.equal(p.sounds.filter(s=>s.name===colossusScoreSound(trip.kind,'exit')).length,1);
});

test('Sin ensayo no hay mezcla, y el crustáceo no añade sonido durante su entrada de cámara',()=>{
  const ambient={...fight,fighting:false};
  const normal=scene('gorilla',false);
  normal.score.tick(normal.trip,normal.mob,0,fight);
  normal.score.finish(normal.trip,normal.mob,60,'ended');
  assert.deepEqual(normal.p.sounds,[]);assert.deepEqual(normal.p.particles,[]);
  const coast=scene('coastal_crab');
  coast.trip.coastLanding=at();
  for(let now=0;now<=120;now+=2)coast.score.tick(coast.trip,coast.mob,now,ambient);
  assert.deepEqual(coast.p.sounds,[]);assert.deepEqual(coast.p.particles,[]);
  delete coast.trip.coastLanding;
  coast.score.tick(coast.trip,coast.mob,122,ambient);
  assert.deepEqual(coast.p.sounds,[]);
  coast.score.tick(coast.trip,coast.mob,138,ambient);
  assert.deepEqual(coast.p.sounds.map(sound=>sound.name),[colossusScoreSound('coastal_crab','entry')]);
  coast.score.tick(coast.trip,coast.mob,248,ambient);
  assert.deepEqual(coast.p.sounds.map(sound=>sound.name),[colossusScoreSound('coastal_crab','entry'),colossusScoreSound('coastal_crab','ambient')]);
});

test('Entrada tardía, preferencia, reinicio y cancelación',()=>{
  const {score,mob,trip,p,far}=scene();
  score.tick(trip,mob,0,fight);
  score.syncZone(trip,[p]);score.syncZone(trip,[p,far]);
  p.prefs.music=false;score.syncZone(trip,[p,far]);
  assert.equal(p.stops,1);
  p.prefs.music=true;score.syncZone(trip,[p,far]);
  assert.equal(p.tracks.length,2);assert.equal(far.tracks.length,1);
  const fresh=new ColossusScore(p=>p.prefs);
  fresh.recover(far);fresh.recover(far);
  assert.equal(far.stops,1);
  score.finish(trip,mob,40,'cancelled');
  assert.equal(p.stops,2);assert.equal(far.stops,1);
});

test('La música del ensayo espera al desembarco y al rugido antes de fundir la segunda fase',()=>{
  const {score,mob,trip,p}=scene('coastal_crab');
  trip.coastLanding=at();
  score.tick(trip,mob,0,fight);score.syncZone(trip,[p]);assert.equal(p.tracks.length,0);
  delete trip.coastLanding;
  score.tick(trip,mob,120,fight);score.syncZone(trip,[p]);
  assert.equal(p.tracks[0].name,colossusScoreTrack('alert',trip.kind));
  for(let tick=200;tick<226;tick+=2){
    score.tick(trip,mob,tick,{...fight,enraged:true,telegraph:true});score.syncZone(trip,[p]);
    assert.equal(p.tracks.length,1);
  }
  score.tick(trip,mob,226,{...fight,enraged:true});score.syncZone(trip,[p]);
  assert.equal(p.tracks[1].name,colossusScoreTrack('fury',trip.kind));
  assert.ok(p.tracks[1].options.fade>0);assert.equal(p.stops,0);
  trip.phase='ending';score.syncZone(trip,[p]);assert.equal(p.stops,1);
});

test('Una partícula fallida no silencia la entrada ni un inicio rechazado detiene música ajena',()=>{
  const {score,mob,trip,p}=scene();
  p.spawnParticle=()=>{throw Error('efecto no disponible');};
  p.playMusic=()=>{throw Error('música no disponible');};
  score.tick(trip,mob,0,fight);score.syncZone(trip,[p]);
  assert.equal(p.sounds[0].name,colossusScoreSound(trip.kind,'entry'));
  score.syncZone(trip,[]);
  assert.equal(p.stops,0);
  assert.equal(p.getDynamicProperty('warland_venue:trial_music'),undefined);
});

test('R2 · la pista del encuentro se silencia solo durante la toma privada',()=>{
  const {trip,mob,p,far}=scene();
  let watching=false;
  const score=new ColossusScore(a=>a.prefs,a=>watching&&a===p);
  score.tick(trip,mob,1,fight);score.syncZone(trip,[p,far]);
  assert.equal(p.tracks.length,1);
  watching=true;score.suspend(p);score.syncZone(trip,[p,far]);
  assert.equal(p.tracks.length,1);assert.equal(p.stops,1);
  assert.ok(p.sounds.every(s=>s.stopped));assert.equal(far.stops,0);
  watching=false;score.syncZone(trip,[p,far]);
  assert.equal(p.tracks.length,2);assert.equal(far.tracks.length,1);
});
