// A personal clock prevents late joiners from hearing a second thunderclap
// on top of the cave reveal. Only a sound is played, never a world entity.
export function createPastStorm(random=Math.random){
 const clocks=new Map();
 return {
  last:p=>clocks.get(p.id)?.playedAt,
  update(visitors,tick){
   const here=new Set(visitors.map(p=>p.id));
   for(const id of clocks.keys())if(!here.has(id))clocks.delete(id);
   for(const p of visitors){
    const timer=clocks.get(p.id);
    if(!timer){clocks.set(p.id,{next:tick+160+Math.floor(random()*61)});continue}
    if(tick<timer.next)continue;
    timer.next=tick+240+Math.floor(random()*181);
    p.playSound('ambient.weather.thunder',{volume:.42,pitch:1});
    timer.playedAt=tick;
   }
  }
 };
}
