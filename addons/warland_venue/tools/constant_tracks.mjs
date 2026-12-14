// Una pista vectorial constante conserva su primera y última clave. Nunca
// sustituir expresiones Molang ni curvas con pre/post o interpolación propia.
export function compactConstantTracks(clips){
 for(const clip of Object.values(clips))for(const bone of Object.values(clip.bones??{})){
  for(const channel of ['position','rotation','scale']){
   const track=bone[channel];
   if(!track||Array.isArray(track)||typeof track!=='object')continue;
   const keys=Object.keys(track);
   if(keys.length<3||keys.some(t=>!Number.isFinite(Number(t))))continue;
   const v=track[keys[0]];
   if(!Array.isArray(v)||v.length!==3||!v.every(x=>(typeof x==='string'||typeof x==='number')&&Number.isFinite(Number(x))))continue;
   if(keys.every(t=>Array.isArray(track[t])&&track[t].length===3&&v.every((x,i)=>x===track[t][i]))){
    keys.sort((a,b)=>Number(a)-Number(b));
    bone[channel]={[keys[0]]:v,[keys.at(-1)]:v};
   }
  }
 }
}
