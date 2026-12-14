// Geometry units are sixteenths of a block. Keep visible surfaces at least
// 1/8 texel apart. Coplanar faces inside the stone core stay buried.
export function separateFaces(cubes,relief=false){
 const gap=1/8, min=[-8,0,-8],max=[8,16,8];
 const edge=(c,d,s)=>c.origin[d]+s*c.size[d];
 const overlap=(a,b,d)=>[0,1,2].every(j=>j===d||
  Math.min(edge(a,j,1),edge(b,j,1))-Math.max(a.origin[j],b.origin[j])>1e-6);
 for(const [i,c] of cubes.entries()){
  const earlier=cubes.slice(0,i);
  for(let pass=0;pass<12;pass++){
   let moved=false;
   for(const d of [0,1,2])for(const side of [0,1]){
    // The back of each relief is inside the opaque full stone block.
    if(relief&&d===2&&side===1)continue;
    const q=edge(c,d,side);
    const occupied=earlier.filter(b=>overlap(c,b,d)).map(b=>edge(b,d,side));
    const clear=x=>occupied.every(v=>Math.abs(v-x)>=gap-1e-6);
    if(clear(q))continue;
    const direction=side?1:-1;
    let target;
    for(let step=1;step<=8&&target===undefined;step++){
     for(const sign of [1,-1]){
      const x=q+direction*sign*step*gap;
      if((x<min[d]&&!(relief&&d===2))||x>max[d]||c.size[d]+sign*step*gap<.5)continue;
      if(clear(x)){target=x;break;}
     }
    }
    if(target===undefined)throw Error('No room for root face '+[i,d,side]);
    c.size[d]=+(c.size[d]+direction*(target-q)).toFixed(6);
    if(!side)c.origin[d]=+target.toFixed(6);
    moved=true;
   }
   if(!moved)break;
   if(pass===11)throw Error('Unstable root face '+i);
  }
 }
}
