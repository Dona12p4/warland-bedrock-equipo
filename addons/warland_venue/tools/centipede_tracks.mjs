// The source R5 rig is correct. The legacy exporter also inverted the minus
// sign of e-05 when it mirrored X, moving some knees by up to 800,000 units.
export function repairCentipedeTracks(bb,animations){
 const diff=[];
 for(const clip of bb.animations){
   const rig=animations[clip.name].bones;
   for(const {name,keyframes} of Object.values(clip.animators)){
     for(const key of keyframes){
       const {channel,time}=key;
       if(channel!=='position'&&channel!=='rotation')continue;
       const at=Number.isInteger(time)?time.toFixed(1):String(time);
       const frame=rig[name]?.[channel]?.[at];
       if(!Array.isArray(frame)||Math.abs(Number(frame[0]))<10000)continue;
       const before=frame[0],original=key.data_points[0].x;
       const after=-Number(original);
       if(!/^-?[1-9]e[+]05$/.test(before)||!Number.isFinite(after)||after!==Number(before.replace('+','-')))
         throw Error('Unexpected Centipede X key '+clip.name+' '+name+' '+at);
       frame[0]=after;
       diff.push({path:['animations',clip.name,'bones',name,channel,at,0],before,after});
     }
   }
 }
 return diff;
}
