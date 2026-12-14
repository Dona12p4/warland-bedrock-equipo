// Offline pass for WARLAND outfits and the Osario chestplate. Never grows a whole cube by
// its index. Only parallel, overlapping patches compete for depth.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const venue=['astral_dark','astral_light','chitin','geode'];
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const sum=(a,b,k=1)=>a.map((n,i)=>n+k*b[i]);
const gap=1/16;
function surfaces(c){
 const pivot=c.pivot??[0,0,0],mid=sum(c.origin,c.size,.5);
 function rotate(vec){
  let v=vec.slice();
  for(const [i,t] of (c.rotation??[]).entries()){
   const a=(i===2?t:-t)*Math.PI/180,j=(i+1)%3,k=(i+2)%3;
   const x=v[j],y=v[k];v[j]=x*Math.cos(a)-y*Math.sin(a);v[k]=x*Math.sin(a)+y*Math.cos(a);
  }
  return v;
 }
 const basis=[[1,0,0],[0,1,0],[0,0,1]].map(rotate);
 const center=sum(pivot,rotate(sum(mid,pivot,-1)));
 const faces=[];
 for(const axis of [0,1,2])for(const side of [-1,1]){
  const dirs=basis.map((v,i)=>({v,r:c.size[i]/2})).filter((_,i)=>i!==axis);
  const n=basis[axis].map(x=>side*x);
  faces.push({axis,side,n,dirs,center:sum(center,n,c.size[axis]/2)});
 }
 return faces;
}
function parallel(a,b){
 if(dot(a.n,b.n)<.99999999)return false;
 const sep=sum(b.center,a.center,-1);
 return [...a.dirs,...b.dirs].every(({v})=>Math.abs(dot(sep,v))<
  [...a.dirs,...b.dirs].reduce((s,e)=>s+e.r*Math.abs(dot(e.v,v)),0)-.00001);
}
export function clearOutfit(material,apply=false){
 const order=['casco','capucha','diadema','yelmo','coraza','grebas','botas'];
 const event=venue.includes(material),osario=material==='osario';
 const root=new URL('../packs/resource_packs/WARLAND_'+(osario?'Apagavelas':event?'Venue':'Lobby')+'_RP/models/entity/',import.meta.url);
 const files=event?['helmet','chestplate','leggings','boots'].map(slot=>material+'_'+slot+'.geo.json'):
  fs.readdirSync(root).filter(x=>x.endsWith('_'+material+'.geo.json'))
   .sort((a,b)=>order.indexOf(a.split('_')[0])-order.indexOf(b.split('_')[0]));
 if(files.length!==(osario?1:4))throw Error(material+' missing parts');
 let cubes=0,changes=0,maxShift=0,pairs=0;
 const planes=[];
 for(const file of files){
  const path=new URL(file,root),model=JSON.parse(fs.readFileSync(path));
  for(const bone of model['minecraft:geometry'][0].bones)for(const c of bone.cubes??[]){
   cubes++;
   const start=surfaces(c);
   for(let pass=0;pass<12;pass++){
    let moved=false;
    for(const [i,a] of surfaces(c).entries()){
     const offsets=planes.filter(b=>parallel(a,b)).map(b=>dot(sum(b.center,a.center,-1),a.n));
     const good=v=>offsets.every(d=>Math.abs(v-d)>=gap-1e-6);
     if(good(0))continue;
     if(!apply){pairs++;continue}
     const prior=dot(sum(a.center,start[i].center,-1),a.n);
     let shift;
     for(let step=1;step<=8&&shift===undefined;step++)for(const sign of [1,-1]){
      const v=sign*step*gap-prior;
      if(c.size[a.axis]+v<.08||!good(v))continue;
      if(file.startsWith('yelmo_')&&a.axis===0&&Math.abs(a.center[0]+v*a.side)>4.79999)continue;
      shift=v;break;
     }
     if(shift===undefined)throw Error('No clearance '+file+' '+cubes);
     const d=a.axis;
     c.size[d]=+(c.size[d]+shift).toFixed(6);
     if(a.side===-1)c.origin[d]=+(c.origin[d]-shift).toFixed(6);
     maxShift=Math.max(maxShift,Math.abs(prior+shift));moved=true;changes++;
    }
    if(!moved)break;
    if(pass===11)throw Error('Unstable relief '+file+' '+cubes);
   }
   planes.push(...surfaces(c));
  }
  if(apply)fs.writeFileSync(path,JSON.stringify(model,null,event||osario?2:0)+'\n');
 }
 return {material,cubes,pairs,changes,maxShift};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 for(const m of ['raiz','brasa','eco','corona','osario',...venue]){
  const r=clearOutfit(m,process.argv.includes('--write'));
  console.log(JSON.stringify(r));if(r.pairs)process.exitCode=1;
 }
}
