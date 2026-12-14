// One coherent 48 x 48 site per eligible region. All heights are absolute.
// The region stores only its orientation and levels. Each chunk draws its own
// slice, including on a reload after the first chunk was generated.
export const caveHabitats=[
 {id:'garden',name:'Jardín de Esporas'},
 {id:'opal',name:'Bóveda de Nácar'},
 {id:'pool',name:'Pozas de Fulgor'}
];
const U='warland:umbral_',AIR='minecraft:air';
const tag=(gx,gz)=>'warland:cave1_'+gx+'_'+gz;
const rotate=(a,b,r)=>r===0?[a,b]:r===1?[47-b,a]:r===2?[47-a,47-b]:[b,47-a];
export function localToWorld(site,u,v){
 const [dx,dz]=rotate(u,v,site.r);return {x:site.x+dx,z:site.z+dz};
}
export function worldToLocal(site,x,z){return rotate(x-site.x,z-site.z,(4-site.r)%4);}
const clamp=(a,l,h)=>Math.min(h,Math.max(l,a));
function distance(u,v,[x,z],[a,b]){
 const t=clamp(((u-x)*(a-x)+(v-z)*(b-z))/((a-x)**2+(b-z)**2),0,1);
 return Math.hypot(u-x-(a-x)*t,v-z-(b-z)*t);
}
function describe(gx,gz,r,top,y,hash,version=2){
 const x=gx*48,z=gz*48;
 const jitter=n=>Math.floor(hash(gx,gz,n)*5)-2;
 return {x,z,r,top,y,version,first:[34+jitter(713),20+jitter(714)],vault:[14+jitter(715),29+jitter(716)],last:[33+jitter(717),36+jitter(718)],phase:hash(gx,gz,719)*6.28};
}
export function createCaverns({store,recorded,surfaceAt,hash,arrival}){
 const cache=new Map();
 function remember(k,value){
  if(cache.size>=96)cache.delete(cache.keys().next().value);
  cache.set(k,value);return value;
 }
 function saved(cx,cz){
  const gx=Math.floor(cx/3),gz=Math.floor(cz/3),k=tag(gx,gz);
  if(cache.has(k))return cache.get(k);
  const raw=store.getDynamicProperty(k);
  if(typeof raw!=='string')return remember(k,null);
  const [r,top,y,version=1]=raw.split(',').map(Number);
  return remember(k,Number.isInteger(r)&&r>=0&&r<4&&top>=36&&top<=112&&y>=24&&y<top?describe(gx,gz,r,top,y,hash,version):null);
 }
 function plan(gx,gz){
  const x=48*gx,z=48*gz;
  if(hash(gx,gz,710)>.54||Math.hypot(x+24-arrival.x,z+24-arrival.z)<144)return null;
  // Do not cut a new cell against an already explored chunk.
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(recorded(gx*3+i,gz*3+j))return null;
  const start=Math.floor(hash(gx,gz,711)*4);
  for(let k=0;k<4;k++){
   const r=(start+k)%4;
   const sample=(u,v)=>{const [dx,dz]=rotate(u,v,r);return surfaceAt(x+dx,z+dz)};
   const mouth=sample(5,7),top=mouth.floor;
   if(mouth.solid||top<42)continue;
   let clear=true;
   for(let u=2;u<=9;u++)for(let v=5;v<=9;v+=2){
    const t=sample(u,v);
    if(t.solid||Math.abs(t.floor-top)>(u>6?3:1))clear=false;
   }
   if(!clear)continue;
   let lowest=top;
   for(let u=4;u<=44;u+=5)for(let v=4;v<=44;v+=5)lowest=Math.min(lowest,sample(u,v).floor);
   const y=Math.max(24,Math.min(top-18,lowest-14));
   if(top-y>30)continue;
   // The stair starts flush. A turn at its foot reaches both vaulted chambers.
   for(let u=6;u<=36;u++){
    const t=sample(u,7),h=top-Math.round((top-y)*(u-5)/31);
    if(t.floor<h-1||(u<=12&&t.solid)||(u>=19&&t.floor<h+6))clear=false;
   }
   if(clear)return describe(gx,gz,r,top,y,hash);
  }
  return null;
 }
 function admit(cx,cz){
  const existing=saved(cx,cz);if(existing)return existing;
  const gx=Math.floor(cx/3),gz=Math.floor(cz/3),site=plan(gx,gz);
  if(!site)return null;
  const k=tag(gx,gz);
  store.setDynamicProperty(k,[site.r,site.top,site.y,site.version].join(','));
  return remember(k,site);
 }
 function column(site,x,z){
  const [u,v]=worldToLocal(site,x,z);
  if(u<2||v<2||u>45||v>45)return null;
  const {first:a,vault:b,last:c,phase}=site,wobble=hash(x,z,720);
  const center=7+(u>9&&u<34?Math.sin((u-9)*.25)*1.18:0);
  const across=Math.abs(v-center),gate=u<=9;
  if(u>=3&&u<=37&&v<=11&&across<=(gate?2.2:1.9)+wobble*.91){
   const floor=site.top-Math.round((site.top-site.y)*clamp((u-5)/31,0,1));
   const ceiling=floor+4+Math.round(1.5*Math.max(0,1-across/2)+wobble);
   return {u,v,floor,ceiling,kind:'stair',core:across<1.7||u>33};
  }
  const turn=distance(u,v,[36,7],a);
  const path=Math.min(turn,distance(u,v,a,b),distance(u,v,b,c),distance(u,v,a,c));
  const chamber=(point,rx,rz)=>Math.hypot((u-point[0])/rx,(v-point[1])/rz);
  const g=chamber(a,8.4,7),n=chamber(b,10.2,9.4),h=chamber(c,7.8,6.3);
  const skin=Math.min(g,n,h)+.068*Math.sin(u*.72+phase)*Math.cos(v*.57)+(wobble-.5)*.12;
  if(skin>1&&path>2.15+wobble*.9)return null;
  const core=path<=1.66,kind=n<Math.min(g,h)?'opal':site.version===2&&h<g?'pool':'garden';
  if(site.version===2){
   // Dry paths are continuous. Both shallow basins are cut into the floor,
   // not built above it. Keep separate water levels from leaking down the slope.
   const du=u-c[0],dv=v-c[1],tx=u-a[0],tz=v-a[1];
   const island=du*du+dv*dv<=2;
   const wet=kind==='pool'&&!island&&Math.hypot(du/5.65,dv/4.4)<.98+.08*Math.sin(du*2+phase)&&
       (du===3&&dv===1||!((Math.abs(du)<=1&&dv<0)||(Math.abs(dv)<=1&&du<=0))&&!(core&&h>.65));
   const rim=Math.max(0,skin-.55);
   const floor=site.y+(core||skin<.73||kind==='pool'?0:Math.round(rim*3.25));
   const radial=kind==='opal'?n:kind==='garden'?g:h;
   const height=Math.max(5,Math.round(5+(kind==='opal'?6.2:4.15)*Math.max(0,1-radial*radial)
     +.55*Math.sin(u*.52+phase)+.5*Math.cos(v*.62)+wobble*.6));
   const [dx,dz]=rotate(u,v,site.r),base=localToWorld(site,...b);
   const vx=site.x+dx-base.x,vz=site.z+dz-base.z;
   const wing=kind==='opal'&&Math.abs(site.x/48+site.z/48)%2!==1&&Math.abs(vx)<=2&&vz===-5;
   const canopy=kind==='opal'&&Math.abs(vx)<=2&&Math.abs(vz)<=1;
   const bough=kind==='garden'&&Math.abs(tx)<=2&&Math.abs(tz)<=1;
   return {u,v,kind,core,floor,ceiling:floor+height,wet,wing,canopy,bough,skin,radial,tx,tz,du,dv,vx,vz};
  }
  const lift=core||turn<3?0:Math.round(Math.sin(u*.44+phase)*Math.sin(v*.52)*.96);
  const floor=site.y+lift;
  const height=Math.max(4,Math.floor(3.1+Math.max(0,1-skin*skin)*(kind==='opal'?8:6)+wobble*1.38));
  return {u,v,kind,core,floor,ceiling:floor+height};
 }
 // Coordinates alone are not minerals. Until day 8 all cells are ordinary rock.
 function pockets(cx,cz){
  const site=saved(cx,cz);if(!site)return [];
  const [u,v]=site.vault,spots=[];
  for(const side of [-1,1]){
   for(const [du,dv] of [[0,0],[1,0],[0,1]]){
    const {x,z}=localToWorld(site,u-3+du,v+side*4+dv);
    if(Math.floor(x/16)!==cx||Math.floor(z/16)!==cz)continue;
    const s=column(site,x,z);
    if(s?.kind==='opal')spots.push({x,y:s.floor,z});
   }
  }
  return spots;
 }
 function* draw(site,cx,cz,fill){
  if(!site)return;
  const x0=cx*16,z0=cz*16;
  for(let x=x0;x<x0+16;x++)for(let z=z0;z<z0+16;z++){
   if((z-z0)%8===0)yield;
   const s=column(site,x,z);if(!s)continue;
   const {u,v,kind,core}=s,stair=kind==='stair',opal=kind==='opal',lo=s.floor;
   const surface=surfaceAt(x,z).floor;
   const open=stair&&u<=18&&(u<=7||surface<=s.ceiling+1);
   const hi=open?Math.max(surface+6,s.ceiling):Math.min(s.ceiling,surface-2);
   const band=(u+Math.round(Math.sin(v*.36+site.phase)*1.8)+60)%6;
   const pct=hash(x,z,724),accent=hash(x,z,725);
   const place=(bottom,top,id)=>{if(top>=bottom)fill(x,bottom,z,top,id)};
   const tile=stair?(u%4===0?U+'slate':U+'stone'):opal?
    (band===0?'minecraft:calcite':pct<.35?U+'stone':U+'slate'):
    (pct<.67?U+'moss':U+'root_soil');
   if(site.version===2&&!stair){
    const {tx,tz,du,dv,vx,vz,skin,radial}=s;
    const ledge=skin>.73&&!core,room=hi-lo;
    // Geological strata follow the curve of the vault. The two mining shelves
    // remain level and bare so the calendar can expose Corona without regrowing it.
    const seam=opal&&[site.vault[0]-3,site.vault[0]-2].includes(u)&&Math.abs(site.vault[1]-v)<=5;
    const stratum=Math.cos(.73*u+.58*v+Math.sin(v*.8)+site.phase);
    const rock=opal?'warland:nacar_'+(stratum>.76?'laja':stratum<-.64?'pizarra':'esquisto'):
      kind==='pool'?(stratum>.39?U+'basalto_azul':U+'lutita'):U+'root_soil';
    place(lo+1,hi,AIR);
    place(hi+1,hi+1,rock);
    if(opal){
     place(lo-1,lo,rock);
     if(s.wing&&!seam){
      // A shelf rather than a floating tile behind the folded wings.
      place(lo+4+Math.abs(vx),hi,'warland:nacar_esquisto');place(lo+4+Math.abs(vx),lo+6,'warland:nacar_manto');
     }else if(s.canopy)place(lo+8,hi,'warland:nacar_pizarra');
     else if(radial>.54&&room>5&&accent>.64){
      const len=Math.min(room-3,1+Math.floor(2.75*pct));
      place(hi-len+2,hi,'warland:nacar_cuarzo');place(hi-len+1,hi-len+1,'warland:nacar_pendulo');
     }
     if(core||seam||s.wing||radial<.56){
      if(!s.wing&&!seam&&Math.abs(vx)===2&&Math.abs(vz)===1)place(hi,hi,'warland:nacar_cuarzo');
      continue;
     }
     if(stratum>.46&&pct>.27){
      const len=ledge?Math.floor(3.25*pct):0;
      place(lo+1,lo+len,'warland:nacar_cuarzo');
      place(lo+1+len,lo+1+len,'warland:nacar_'+(len?'aguja':'drusa'));
     }else if(accent<.22)place(lo+1,lo+1,'warland:nacar_nido');
    }else if(kind==='pool'){
     const bed=s.wet?lo-1:lo;
     const light=s.wet&&(stratum>.51||accent<.15);
     place(bed-1,bed,rock);
     if(light)place(bed,bed,U+'fulgurita');
     if(s.wet)place(lo,lo,'minecraft:water');
     if(!s.wet&&!core&&ledge&&pct>.53)place(lo+1,lo+1,U+'abanico');
     if((du===0&&dv===0)||(!s.wet&&stratum<-.41&&pct>.69))place(lo,lo,U+'fulgurita');
     if(room>=5&&accent<.11)place(hi,hi,U+'lagrima');
    }else{
     const tuft=Math.sin(u*.63+site.phase)+Math.cos(v*.72);
     place(lo-1,lo,pct<.66?U+'moss':U+'root_soil');
     if(s.bough){
      place(lo+5,hi,U+'rootwood');
      if(Math.abs(tx)===2&&tz!==0)place(lo+4,lo+4,U+'resina');
     }else if(radial>.47&&room>5&&accent>.72){
      const k=Math.min(room-4,1+Math.floor(2*pct));place(hi-k+1,hi,U+'rootwood');
      place(hi-k,hi-k,accent>.9?U+'resina':U+'glow_vine');
     }
     if(!core&&!s.bough&&radial>.42&&pct>.73&&tuft<0){
      place(lo,lo,U+'resina');place(lo+1,lo+1,U+'glowcap');continue;
     }
     if(core||s.bough||radial<.50)continue;
     if(ledge&&tuft>.54&&pct>.55){
      const stem=1+Math.floor(2*accent);
      place(lo+1,lo+stem,U+'rootwood');place(lo+stem+1,lo+stem+1,U+'sombrilla');
     }else if(tuft>.03&&pct<.58)place(lo+1,lo+1,pct<.20?U+'glowcap':U+'ivory_fungus');
     else if(accent<.14)place(lo+1,lo+1,U+'fern');
     else if(ledge&&stratum<-.66)place(lo,lo,U+'resina');
    }
    continue;
   }
   if(open&&surface<lo)place(surface,lo-1,U+'stone');
   place(lo,lo,tile);
   place(lo+1,Math.max(lo+3,hi),AIR);
   if(stair){
    if(!core&&((u===4||u===6)||u%6===0)&&pct>.27)place(lo+1,lo+1,U+'ivory_fungus');
    if(!open&&u%8===3&&hi-lo>=5)place(hi,hi,U+'slate');
    continue;
   }
   // Keep the three routes free of floor obstacles, even at narrow bends.
   const room=hi-lo;
   if(room>=5){
    if(opal&&band===0)place(hi,hi+1,'minecraft:calcite');
    if(!core&&accent>.78){
     const len=Math.min(room-4,1+Math.floor(pct*3));
     place(hi-len+1,hi,opal?(band<=1?'minecraft:calcite':U+'slate'):U+'rootwood');
     if(!opal&&room-len>=4)place(hi-len,hi-len,U+'glow_vine');
    }
   }
   if(core)continue;
   const pocket=opal&&[site.vault[0]-3,site.vault[0]-2].includes(u)&&Math.abs(site.vault[1]-v)<=5;
   if(pocket)continue;
   if(opal){
    if(band===0&&pct>.68)place(lo+1,lo+1,'minecraft:calcite');
    else if(pct<.064)place(lo+1,lo+1,U+'ivory_fungus');
   }else{
    const tuft=Math.sin(u*.63+site.phase)+Math.cos(v*.72);
    if(tuft>.64&&pct<.38)place(lo+1,lo+1,pct<.17?U+'glowcap':U+'ivory_fungus');
    else if(accent<.08)place(lo+1,lo+1,U+'fern');
   }
  }
 }
 return {plan,saved,admit,column,pockets,draw};
}
