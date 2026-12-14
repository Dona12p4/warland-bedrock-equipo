export const MUSIC_OWNED='warland:umbral_music_owned_v1';
export const AMBIENT_OWNED='warland:umbral_ambient_owned_v2';

// One private ambient stream per listener. A command sent during a dimension
// loading screen is not an acknowledgement that the client started playback.
export function createUmbralMusicController(cfg,tick,loading=()=>false){
 const playing=new Map(),due=new Map();
 const marked=p=>p.getDynamicProperty(AMBIENT_OWNED)===true;
 function migrate(p){
  if(p.getDynamicProperty(MUSIC_OWNED)===true){p.stopMusic();p.setDynamicProperty(MUSIC_OWNED,undefined);}
 }
 function forget(id){due.delete(id);playing.delete(id);}
 function stop(p){
  migrate(p);
  const handle=playing.get(p.id);
  forget(p.id);
  if(!handle&&!marked(p))return false;
  let stopped=false;
  if(handle)try{handle.stop();stopped=true;}catch{}
  if(!stopped)p.runCommand('stopsound @s '+cfg.track);
  p.setDynamicProperty(AMBIENT_OWNED,undefined);return true;
 }
 function eligible(p){
  return p.dimension.id==='minecraft:the_end'&&(p.getComponent('minecraft:health')?.currentValue??1)>0;
 }
 function start(p){
  // A failed native start must be retried, never remembered for a full track.
  due.set(p.id,tick()+cfg.retryTicks);
  const handle=p.playSound(cfg.track,{volume:cfg.volume,pitch:1,loopCount:cfg.loop?-1:0});
  if(!handle||handle.isValid===false)return false;
  playing.set(p.id,handle);due.delete(p.id);
  p.setDynamicProperty(AMBIENT_OWNED,true);return true;
 }
 function update(p,arrival=false){
  if(!p.isValid)return false;
  if(!eligible(p))return stop(p);
  const id=p.id,handle=playing.get(id);
  if(!arrival&&handle&&handle.isValid!==false)return false;
  if(arrival||!due.has(id)){
   stop(p);
   due.set(id,tick()+cfg.settleTicks);
   return false;
  }
  if(loading(p)){
   due.set(id,tick()+cfg.settleTicks);
   return false;
  }
  if(tick()<due.get(id))return false;
  return start(p);
 }
 function restart(p){
  if(!p.isValid||!eligible(p))return false;
  stop(p);
  if(loading(p)){due.set(p.id,tick()+cfg.settleTicks);return false;}
  return start(p);
 }
 return {update,restart,stop,forget,has:id=>playing.has(id),debug:id=>({
  soundId:playing.get(id)?.id,pending:due.has(id)
 })};
}
