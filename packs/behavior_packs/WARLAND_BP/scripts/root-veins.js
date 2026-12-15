import {mix,ROCK,VOID,LOG,up,findGrotto} from './root-grotto.js';
export {ROCK};
export const START=8;
// A single bit per completed chunk. Region size 32 x 32, including negative coords.
export function region(cx,cz){
 const bit=(cx&31)+32*(cz&31);
 return ['warland:raiz1_'+Math.floor(cx/32)+'_'+Math.floor(cz/32),bit>>2,1<<(bit&3)];
}
export function ledger(store){
 const cache=new Map();
 function bits(key){
  if(!cache.has(key)){
   if(cache.size>=64)cache.delete(cache.keys().next().value);
   const raw=store.getDynamicProperty(key)??'';
   if(typeof raw!=='string'||!/^[0-9a-f]{0,256}$/.test(raw))throw Error('Registro de raíces inválido');
   cache.set(key,raw.padEnd(256,'0'));
  }
  return cache.get(key);
 }
 const editKey=(x,z)=>'warland:raiz_ed_'+x+'_'+z;
 const column=p=>String.fromCharCode(256+(p.x&15)+16*(p.z&15));
 function done(x,z){const [k,i,b]=region(x,z);return !!(parseInt(bits(k)[i],16)&b);}
 return {done,
  place(p){
   const x=Math.floor(p.x/16),z=Math.floor(p.z/16),k=editKey(x,z);
   if(done(x,z))return;
   const cols=store.getDynamicProperty(k)??'';
   if(!cols.includes(column(p)))store.setDynamicProperty(k,cols+column(p));
  },
  edited(x,z){const cols=store.getDynamicProperty(editKey(x,z))??'';return p=>cols.includes(column(p));},
  close(x,z){
   const [k,i,b]=region(x,z),raw=bits(k),out=raw.slice(0,i)+(parseInt(raw[i],16)|b).toString(16)+raw.slice(i+1);
   store.setDynamicProperty(k,out);cache.set(k,out);
   if(store.getDynamicProperty(editKey(x,z))!==undefined)store.setDynamicProperty(editKey(x,z),undefined);
  }
 };
}
export function createAwakening({store,loaded,blocked,read,write,day,enqueue,salt,onError,occupied=()=>false}){
 const book=ledger(store),pending=new Set();
 function place(p){if(p.y>=-52&&p.y<=-8)book.place(p);}
 function request(x,z){
  const seed=mix(x,z,salt),key=x+','+z;
  if(seed%3!==0||pending.size>=4||pending.has(key)||day()<START||book.done(x,z)||!loaded(x,z))return false;
  pending.add(key);
  enqueue((function*(){
   try{
    if(!loaded(x,z)||day()<START)return;
    if(blocked(x,z)){book.close(x,z);return;}
    const it=findGrotto(x,z,seed,read,book.edited(x,z));
    let step=it.next();
    while(!step.done){yield;if(!loaded(x,z))return;step=it.next();}
    if(day()<START||!loaded(x,z))return;
    const exclude=book.edited(x,z),vein=step.value;
    if(blocked(x,z)||!vein.length){book.close(x,z);return;}
    const anchor=up(vein[0].p);
    if(exclude(anchor)||read(anchor)!==ROCK||!vein.every(({p,id})=>
     !exclude(p)&&read(p)===VOID&&(id!==LOG||[1,2].every(n=>read(up(p,-n))===VOID))
    )){book.close(x,z);return;}
    if(occupied(vein))return;
    // No yields between final checks and writes. A failed read/unload is retryable.
    // Once the ore is placed a restart must never roll a second deposit.
    book.close(x,z);
    for(const cell of vein)write(cell);
   }catch(e){onError(e);}finally{pending.delete(key);}
  })());
  return true;
 }
 return {request,place,book,pending};
}
