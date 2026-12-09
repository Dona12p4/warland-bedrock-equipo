import {inPast} from './past-policy.js';
export const PAST_MUSIC={track:'warland.past.ambient',volume:0.8,durationSeconds:301.861,fadeSeconds:4,key:'warland:past_music_v1'};
// Retain the native handle: looped sounds stop when their last handle is lost.
// One player owns one bed across intro, exploration, encounter and arrival.
export function createPastMusic(now=Date.now){
 const playing=new Map();
 function stop(p){
  const s=playing.get(p.id);
  if(s?.handle)s.handle.stop();
  else if(p.getDynamicProperty(PAST_MUSIC.key))p.runCommand('stopsound @s '+PAST_MUSIC.track);
  playing.delete(p.id);p.setDynamicProperty(PAST_MUSIC.key,undefined);
 }
 function update(p){
  if(p.isValid===false){playing.delete(p.id);return}
  if((p.getComponent('minecraft:health')?.currentValue??1)<=0){stop(p);return}
  const s=playing.get(p.id);
  if(s?.phase==='fading'){if(now()>=s.until)stop(p);return}
  if(s?.phase==='transfer'&&now()<s.until)return;
  if(s?.phase==='arrival'&&p.hasTag('warland_lobby_cinematic'))return;
  if(!inPast(p)){stop(p);return}
  if(s){s.phase='past';return}
  // A script reload leaves a marker, never a live JS handle.
  stop(p);
  const handle=p.playSound(PAST_MUSIC.track,{volume:PAST_MUSIC.volume,pitch:1,loopCount:-1});
  playing.set(p.id,{handle,phase:'past'});p.setDynamicProperty(PAST_MUSIC.key,true);
 }
 function hold(p){update(p);const s=playing.get(p.id);if(s){s.phase='transfer';s.until=now()+12000}}
 function arrival(p){const s=playing.get(p.id);if(!s)return false;s.phase='arrival';return true}
 function finish(p,reason){
  const s=playing.get(p.id);if(!s)return;
  if(reason!=='complete'){stop(p);return}
  s.handle.fade(PAST_MUSIC.fadeSeconds,0);s.phase='fading';s.until=now()+PAST_MUSIC.fadeSeconds*1000;
 }
 function resume(p){const s=playing.get(p.id);if(s)s.phase='past';update(p)}
 return {update,stop,hold,arrival,finish,resume,forget:id=>playing.delete(id),debug:p=>{
  const s=playing.get(p.id);return s?{phase:s.phase,soundId:s.handle?.id,track:PAST_MUSIC.track,until:s.until}:null;
 }};
}
