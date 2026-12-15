// Pure preview clock: a one-shot rise feeds a breathing/look loop without rewinding.
export const smoothBlend=t=>{t=Math.max(0,Math.min(1,t));return t*t*t*(t*(t*6-15)+10);};
export function motionState(clips,id,elapsed){
 const entry=clips[id],length=Number(entry.data.animation_length)||4;
 const once=entry.data.loop==='hold_on_last_frame';
 if(once&&entry.nextClip&&elapsed>=length){
  const next=clips[entry.nextClip],idleTime=elapsed-length;
  return {time:length,length,next:entry.nextClip,nextTime:idleTime%next.data.animation_length,blend:smoothBlend(idleTime/(entry.blendSeconds||2)),resting:true,ended:false,idleTime};
 }
 return {time:once?Math.min(elapsed,length):elapsed%length,length,blend:0,resting:false,ended:once&&elapsed>=length};
}
