import {ledger,START} from './root-veins.js';
import {mix,VOID} from './root-grotto.js';
export const NETHER='minecraft:nether',DARK='minecraft:the_end',HOME='minecraft:overworld';
const NET='minecraft:netherrack',SLATE='minecraft:deepslate';
export const ORES=['warland:veta_brasa','warland:veta_eco','warland:veta_corona'];
const layer=(store,key)=>ledger({
 getDynamicProperty:k=>store.getDynamicProperty(k.replace('warland:raiz',key)),
 setDynamicProperty:(k,v)=>store.setDynamicProperty(k.replace('warland:raiz',key),v)
});
const offsets=[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]];
const near=({x,y,z},[a,b,c])=>({x:x+a,y:y+b,z:z+c});
const chunk=n=>Math.floor(n/16);
const same=(a,b)=>a.x===b.x&&a.y===b.y&&a.z===b.z;
const nacre=new Set(['warland:umbral_stone','warland:umbral_slate','minecraft:calcite','warland:nacar_esquisto','warland:nacar_pizarra','warland:nacar_laja']);
const silentRock=new Set([SLATE,'minecraft:sculk','minecraft:cobbled_deepslate']);
const cell=(p,host,i)=>({p,host,i});
// A deposit always fits its own chunk. Pick cave walls before buried blocks.
function* brasa(cx,cz,seed,read,edited){
 let fallback;
 for(let i=0;i<7;i++){
  const r=mix(seed,i,517),x=cx*16+2+r%12,z=cz*16+2+(r>>>12)%12;
  for(let j=0;j<13;j++){
   const y=15+((r>>>8)+j*7)%82,p={x,y,z};
   if(edited(p)||read(p)!==NET)continue;
   const cells=[cell(p,NET,0)];let air=false;
   for(let k=0;k<6;k++){
    const n=near(p,offsets[(k+r)%6]),type=read(n);
    if(type===VOID)air=true;
    if(cells.length<2+(seed>>>8)%3&&n.y>=15&&n.y<=96&&!edited(n)&&type===NET)cells.push(cell(n,type,0));
   }
   if(cells.length<2)continue;
   if(air)return cells;
   if(!fallback)fallback=cells;
  }
  yield;
 }
 return fallback??[];
}
function* umbral(cx,cz,seed,read,edited,terrain){
 const result=[];
 for(const p of terrain.pockets(cx,cz)){
  const host=read(p);
  if(!edited(p)&&nacre.has(host))result.push(cell(p,host,2));
 }
 if(seed%3===0)return result;
 // Classification is by the exact sculk column, never by a chunk's label.
 for(let i=0;i<12;i++){
  const r=mix(seed,i,309),x=cx*16+2+r%12,z=cz*16+2+(r>>>12)%12;
  if(i%4===3)yield;
  if(!terrain.silent(x,z)||edited({x,z}))continue;
  const t=terrain.surfaceAt(x,z);if(t.solid)continue;
  const cells=[];
  for(const [dx,dz] of [[0,0],[1,0],[0,1],[-1,0],[0,-1]]){
   const a=x+dx,b=z+dz;
   if(!terrain.silent(a,b))continue;
   const q=terrain.surfaceAt(a,b);
   if(q.solid||Math.abs(q.floor-t.floor)>1)continue;
   const p={x:a,y:q.floor,z:b};
   if(edited(p))continue;
   const host=read(p),above=read({...p,y:p.y+1});
   if(!silentRock.has(host)||above!==VOID)continue;
   if(cells.length&&cells[0].p.y!==p.y)continue;
   cells.push(cell(p,host,1));
   if(cells.length===3)break;
  }
  if(cells.length>=2&&cells[0].p.x===x&&cells[0].p.z===z)return result.concat(cells);
 }
 return result;
}
export function createDeposits({store,dimension,terrain,salt,loaded,day,read,write,enqueue,onError,legacyCells}){
 const prefix=dimension===NETHER?'n':dimension===DARK?'u':dimension===HOME?'w':'';
 if(!prefix)throw Error('Dimensión sin vetas');
 const key=(x,z)=>'warland:ore1_'+prefix+'_'+x+'_'+z;
 const book=layer(store,'warland:vein_'+prefix),legacy=dimension===HOME?layer(store,'warland:forja'):null;
 const pending=new Set(),checked=new Map();
 const remember=(k,state)=>{
  if(checked.size>=768)checked.delete(checked.keys().next().value);
  checked.set(k,state);
 };
 const get=k=>JSON.parse(store.getDynamicProperty(k)??'null');
 function save(k,cells,active){
  store.setDynamicProperty(k,cells.length?JSON.stringify({cells,active}):undefined);
 }
 function forget(p){
  if(legacy)return;
  if(dimension===NETHER&&mix(chunk(p.x),chunk(p.z),salt^0x6c243e25)%3!==0)return;
  const x=chunk(p.x),z=chunk(p.z),k=key(x,z);
  if(!book.done(x,z)){book.place(p);return;}
  const v=get(k);
  if(v&&v.cells.some(c=>same(c.p,p)))save(k,v.cells.filter(c=>!same(c.p,p)),v.active);
 }
 function place(p){
  if(dimension===NETHER&&(p.y<15||p.y>96))return;
  if(dimension===DARK&&(p.y<22||p.y>114))return;
  forget(p);
 }
 function request(x,z){
  const k=key(x,z),active=day()>=START;
  if(checked.get(k)===active||pending.size>=2||pending.has(k))return false;
  if(legacy&&(!legacy.done(x,z)||book.done(x,z))){remember(k,active);return false;}
  if(!legacy&&!active&&!book.done(x,z)){remember(k,false);return false;}
  if(!loaded(x,z))return false;
  if(!legacy&&book.done(x,z)){
   const record=get(k);
   if(!record||record.active===active){remember(k,active);return false;}
  }
  const seed=mix(x,z,salt^0x6c243e25);
  if(dimension===NETHER&&(seed%3!==0)&&!book.done(x,z)){remember(k,active);return false;}
  pending.add(k);
  enqueue((function*(){
   try{
    if(!loaded(x,z)||active!==(day()>=START))return;
    if(legacy){
     // Only index the bounded columns processed by 0.8.49/50, never arbitrary terrain.
     for(const p of legacyCells(x,z))if(ORES.includes(read(p)))write({p,id:SLATE});
     book.close(x,z);remember(k,active);return;
    }
    let record=get(k);
    if(!book.done(x,z)&&!record){
     if(!active)return;
     const edited=book.edited(x,z);
     const it=dimension===NETHER?brasa(x,z,seed,read,edited):umbral(x,z,seed,read,edited,terrain);
     let hit=it.next();
     while(!hit.done){yield;if(!loaded(x,z)||day()<START)return;hit=it.next();}
     if(day()<START||!loaded(x,z))return;
     const exclude=book.edited(x,z);
     const cells=hit.value.filter(c=>!exclude(c.p)&&read(c.p)===c.host);
     save(k,cells,false);book.close(x,z);record={active:false,cells};
    }
    if(record&&active!==record.active){
     const kept=[];
     for(const c of record.cells){
      const from=active?c.host:ORES[c.i],to=active?ORES[c.i]:c.host;
      const now=read(c.p);
      // Mined cells stay empty and player edits take precedence on every transition.
      if(now!==from&&now!==to)continue;
      if(now===from)write({p:c.p,id:to});
      kept.push(c);
     }
     save(k,kept,active);
    }
    remember(k,active);
   }catch(e){onError(e);}finally{pending.delete(k);}
  })());
  return true;
 }
 return {request,place,forget,book,pending};
}
