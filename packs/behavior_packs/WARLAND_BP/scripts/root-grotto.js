// Relative to the first air cell BELOW a deepslate ceiling. Coordinates are
// always real cells. Logs support the hanging models and never replace rock.
export const ROCK='minecraft:deepslate', VOID='minecraft:air';
export const LOG='minecraft:dark_oak_log', ORE='warland:ambar_colgante';
export const MOSS='minecraft:moss_carpet';
export const BRAID='warland:trenza_viva',TIP='warland:barba_de_raiz',LEAVES='warland:brote_de_cuna';
export const key=p=>p.x+','+p.y+','+p.z;
export const up=(p,n=1)=>({x:p.x,y:p.y+n,z:p.z});
export function mix(x,z,salt){
 let h=Math.imul(x,0x1f1f1f1f)^Math.imul(z,0x5bd1e995)^salt;
 h=Math.imul(h^(h>>>16),0x7feb352d);
 h=Math.imul(h^(h>>>15),0x846ca68b);
 return (h^(h>>>16))>>>0;
}
// Shared with the 3D studio. Every added log must share a face with a parent.
export function canopy(origin,seed,open){
 let h=seed,turn=seed&3;
 function roll(m){h=mix(h,31,0x7bae43);return h%m;}
 const occupied=new Set(),logs=[],tips=[],cells=[];
 function pos(x,y,z){
  for(let j=0;j<turn;j++)[x,z]=[-z,x];
  return {x:x+origin.x,y:y+origin.y,z:z+origin.z};
 }
 function log(x,y,z,axis='y'){
  const p=pos(x,y,z),k=key(p);
  if(occupied.has(k))return true;
  if(!open(p,true))return false;
  if(turn%2&&axis!=='y')axis=axis==='x'?'z':'x';
  const cell={p,id:LOG,axis};
  occupied.add(k);cells.push(cell);logs.push(cell);return true;
 }
 if(!log(0,0,0)||!log(0,-1,0))return [];
 // An irregular collar with a thick heel, then several tapering forks.
 const back=roll(2)?1:-1;
 if(log(0,0,back))log(0,-1,back);
 if(log(1,0,0,'x'))log(1,0,back,'z');
 if(log(-1,0,0,'x'))log(-1,0,-back,'z');
 const heel=log(0,-2,0);
 const fork=(dx,dz,depth,len,drop)=>{
  let x=0,y=-depth,z=0;
  const drift=roll(2)?1:-1;
  for(let k=1;k<=len;k++){
   if(!log(x+dx,y,z+dz,dx?'x':'z'))break;
   x+=dx;z+=dz;
   if(k===2||k===4&&roll(2)){
    const bx=dz*drift,bz=dx*drift;
    if(log(x+bx,y,z+bz,bx?'x':'z')){x+=bx;z+=bz;}
   }
   if(k===drop||k===len-1&&len>=5){
    if(log(x,y-1,z))y--;
   }
  }
  if(x||z)tips.push(pos(x,y,z));
 };
 fork(1,0,1,4+roll(2),2+roll(2));
 fork(-1,0,heel?2:1,4+roll(2),1+roll(2));
 fork(0,back,1,3+roll(2),2);
 fork(0,-back,1,2+roll(2),1);
 if(logs.length<11||tips.length<3)return [];
 const spread=axis=>Math.max(...logs.map(a=>a.p[axis]))-Math.min(...logs.map(a=>a.p[axis]));
 if(Math.max(spread('x'),spread('z'))<5||Math.min(spread('x'),spread('z'))<2)return [];
 const gems=[];
 const below=p=>!occupied.has(key(up(p,-1)));
 function chain(p,sequence){
  const points=sequence.map((_,i)=>up(p,-1-i));
  if(points.some(b=>occupied.has(key(b))||!open(b,false)))return false;
  for(let i=0;i<points.length;i++){
   const b=points[i],id=sequence[i];
   cells.push({p:b,id});occupied.add(key(b));if(id===ORE)gems.push(b);
  }
  return true;
 }
 const center=pos(0,heel?-2:-1,0);
 const cap=2+roll(2);
 for(const p of [center,...tips,...logs.map(l=>l.p)]){
  if(gems.length===cap)break;
  if(!below(p)||gems.some(b=>(p.x-b.x)**2+(p.z-b.z)**2<8))continue;
  if(p===center||roll(3)===0){if(chain(p,[BRAID,ORE]))continue;}
  chain(p,[ORE]);
 }
 if(gems.length<2)return [];
 for(const {p} of logs){
  if(!below(p)||roll(9)===0)continue;
  const n=roll(5);
  if(n===0&&chain(p,[BRAID,BRAID,TIP]))continue;
  if(n<=2&&chain(p,[BRAID,TIP]))continue;
  chain(p,[n===3?LEAVES:TIP]);
 }
 // A soft moss cap on exposed steps of the larger roots, always over a log.
 for(const {p} of logs){
  const b=up(p);
  if(b.y>origin.y||occupied.has(key(b))||roll(5)===0||!open(b,false))continue;
  occupied.add(key(b));cells.push({p:b,id:MOSS});
 }
 return cells;
}
// The depth and the support rock are both checked again before committing.
export function* findGrotto(cx,cz,seed,read,excluded){
 const inside=p=>p.y>=-52&&p.y<=-8&&Math.floor(p.x/16)===cx&&Math.floor(p.z/16)===cz;
 let h=seed,tries=0;
 function roll(n){h=mix(h,cz,0x639d19);return h%n;}
 const cache=new Map();
 const at=p=>{if(!inside(p))return '';const k=key(p);if(!cache.has(k))cache.set(k,read(p));return cache.get(k);};
 const open=(p,solid)=>inside(p)&&!excluded(p)&&at(p)===VOID&&(!solid||at(up(p,-1))===VOID&&at(up(p,-2))===VOID);
 // Columns leave a border for the roots. Narrow mining shafts cannot pass.
 for(let trial=0;trial<36;trial++){
  let p={x:cx*16+4+roll(8),y:-49+13*(trial%3)+roll(13),z:cz*16+4+roll(8)};
  yield;
  if(at(p)!==VOID)continue;
  for(let j=0;j<22&&p.y< -8;j++){
   if(j%7===6)yield;
   const ceiling=up(p),id=at(ceiling);
   if(id===VOID){p=ceiling;continue;}
   if(id!==ROCK||excluded(ceiling)||!open(p,true)||at(up(p,-3))!==VOID||at(up(p,-4))!==VOID)break;
   // A ceiling over a pocket of cave air, not an exposed patch on a hillside.
   let stone=0;
   for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]])if(at({x:p.x+x,y:p.y+1,z:p.z+z})===ROCK)stone++;
   if(stone<2)break;
   yield;
   const result=canopy(p,h,open);
   if(result.length)return result;
   if(++tries>=4)return [];
   break;
  }
 }
 return [];
}
