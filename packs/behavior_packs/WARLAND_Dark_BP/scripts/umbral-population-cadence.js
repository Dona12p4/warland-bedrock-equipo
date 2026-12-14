// Fill an empty, loaded area promptly without increasing its population cap.
// Failed terrain attempts retain their retry delay; combat replenishment keeps
// the existing habitat interval once the initial group has formed.
export function createPopulationCadence(config){
 let next=0,initial=false,lastAttempt=-Infinity;
 return {
  ready(tick,count,cap,players,running=false){
   if(!players){next=0;initial=false;return false;}
   if(count>=cap){initial=false;return false;}
   if(count===0&&!initial){initial=true;next=Math.min(next,tick);}
   if(running&&tick-lastAttempt>=30)next=Math.min(next,tick);
   if(tick<next)return false;
   lastAttempt=tick;
   next=tick+config.retryTicks;return true;
  },
  spawned(tick,count,cap,biome){
   lastAttempt=tick;
   if(count>=cap)initial=false;
   else if(count===1)initial=true;
   next=tick+(initial?config.initialIntervalTicks:
    biome==='watch'?(config.shadowIntervalTicks??80):config.intervalTicks);
  }
 };
}
