// The normal clips remain the source of contact and movement. Phase II layers
// secondary motion without retiming the foot plant or the server's burrow.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const round=n=>Number(n.toFixed(5));
const key=t=>Number.isInteger(t)?t.toFixed(1):String(round(t));
const zero=[0,0,0];
const pad=i=>String(i).padStart(2,'0');
function ramp(t,a,b){
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return u*u*(3-2*u);
}
function pulse(t,a,b,c){return ramp(t,a,b)-ramp(t,b,c);}
function put(bones,name,channel,time,v){
  const bone=bones[name]??={};
  (bone[channel]??={})[key(time)]=v.map(round);
}
function add(track,fn){
  for(const [k,values] of Object.entries(track)){
    const delta=fn(Number(k));
    track[k]=values.map((v,i)=>round(Number(v)+delta[i]));
  }
}

function geodeRage(){
  const bones={};
  for(let frame=0;frame<=32;frame++){
    const t=frame/20;
    const brace=pulse(t,0,.3,.72),roar=pulse(t,.28,.67,1.44);
    const toss=pulse(t,.52,.74,.92)-pulse(t,.83,1.03,1.34);
    const lift=-2.7*brace+1.75*roar-.8*pulse(t,1.14,1.33,1.57);
    put(bones,'body','position',t,[0,lift,0]);
    // All four planted feet receive the inverse torso translation.
    for(const leg of ['front_left','front_right','back_left','back_right']){
      put(bones,leg,'position',t,[0,-lift,0]);
    }
    put(bones,'head','rotation',t,[13*brace-24*roar,18*toss,6*toss]);
    put(bones,'tail','rotation',t,[-27*roar,-32*toss,0]);
    put(bones,'geode','rotation',t,[3*brace-3*roar,0,-3*toss]);
    for(let i=0;i<11;i++){
      const age=t-(i%5)*.044;
      const charge=pulse(age,.24,.57,1.34);
      put(bones,'crystal_'+pad(i),'scale',t,[1,1+charge*(.18+.04*(i%3)),1]);
    }
  }
  return {animation_length:1.6,bones};
}
function fracture(clip){
  const {bones}=clip;
  // The horn lowers at the stomp (1.30 s); the crystal wave trails the impact.
  const rise=t=>pulse(t,.36,.98,1.30);
  add(bones.head.rotation,t=>[-23*rise(t)+16*pulse(t,1.12,1.30,1.78),0,0]);
  for(const leg of ['front_left','front_right']){
    add(bones[leg].position,t=>[0,3*rise(t),0]);
    add(bones[leg].rotation,t=>[8*rise(t),0,0]);
    add(bones[leg+'_foot'].rotation,t=>[-8*rise(t),0,0]);
  }
  for(let i=0;i<11;i++){
    const name='crystal_'+pad(i);
    for(let frame=0;frame<=52;frame++){
      const t=frame/20,charge=pulse(t,.36+.04*(i%5),1.19,1.37);
      const after=pulse(t,1.32+.02*i,1.58+.02*i,2.29);
      put(bones,name,'scale',t,[1,1+.31*charge+.12*after,1]);
    }
  }
  return clip;
}

function centipedeRage(rest){
  const bones={};
  // These segments are siblings, not a chain. Lift the front progressively,
  // shortening each horizontal span so that adjacent plates stay connected.
  for(let frame=0;frame<=32;frame++){
    const t=frame/20,coil=pulse(t,.08,.61,1.54);
    const snap=pulse(t,.12,.58,.76)+.76*pulse(t,.8,1.01,1.18);
    let shorten=0,rise=0;
    for(let i=0;i<=13;i++){
      const name=i===13?'cabeza':'seg_'+pad(i);
      const base=rest.bones[name];
      const start=channel=>(base[channel]?.['0.0']??zero).map(Number);
      const [x,y,z]=start('position'),[pitch,yaw,roll]=start('rotation');
      const bend=Math.max(0,i-8)*6*coil;
      const angle=bend*Math.PI/180;
      rise+=13.3*Math.sin(angle);
      shorten+=13.3*(1-Math.cos(angle));
      const shake=pulse(t,.12+.045*i,.29+.045*i,.52+.045*i);
      put(bones,name,'position',t,[x,y+rise+1.3*shake,z+shorten]);
      put(bones,name,'rotation',t,[pitch-bend,yaw,roll+6*shake]);
    }
    put(bones,'pinza_der','rotation',t,[0,-49*snap,0]);
    put(bones,'pinza_izq','rotation',t,[0,49*snap,0]);
  }
  return {animation_length:1.6,bones};
}
function ambush(clip){
  const {bones}=clip;
  // Preserve all original body positions, especially cabeza.z. The gripper
  // opens before it breaks the surface, snaps shut, then recoils at the apex.
  for(const [name,side] of [['pinza_der',-1],['pinza_izq',1]]){
    add(bones[name].rotation,t=>[0,side*(31*pulse(t,1.18,1.5,1.75)-
      22*pulse(t,1.64,1.79,1.95)+19*pulse(t,1.95,2.12,2.41)),0]);
  }
  add(bones.cabeza.rotation,t=>[0,13*pulse(t,1.75,2,2.32)-11*pulse(t,2.24,2.49,2.71),0]);
  for(let i=0;i<13;i++){
    const lag=(12-i)*.092;
    add(bones['seg_'+pad(i)].rotation,t=>[0,0,10*pulse(t-lag,1.58,1.95,2.55)]);
  }
  return clip;
}

export function landClips(kind,base){
  const geode=kind==='geode_colossus';
  assert.ok(geode||kind==='astral_centipede','Unknown land colossus: '+kind);
  const prefix='animation.warland_venue.'+kind+'.';
  const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8')).animations;
  const clip=structuredClone(base??read('../resource_packs/animations/'+kind+'.animation.json')[prefix+(geode?'stomp':'emboscada')]);
  assert.equal(clip.animation_length,geode?2.6:5.4);
  if(geode)return {rage:geodeRage(),special:fracture(clip)};
  const rest=read('../../models_src/colosos/astral_centipede/revision_05/astral_centipede.animation.json')[prefix+'reposo'];
  return {rage:centipedeRage(rest),special:ambush(clip)};
}
