// Legacy circuits are 48². A new province occupies 144² and contains one habitat. All heights are absolute.
// The region stores only its orientation and levels. Each chunk draws its own
// slice, including on a reload after the first chunk was generated.
export const caveHabitats=[
 {id:'garden',name:'Jardín de Esporas'},
 {id:'opal',name:'Bóveda de Nácar'},
 {id:'pool',name:'Pozas de Fulgor'}
];
const U='warland:umbral_',AIR='minecraft:air';
const tag=(gx,gz)=>'warland:cave1_'+gx+'_'+gz;
const province=(gx,gz)=>'warland:crater3_'+gx+'_'+gz;
const rotate=(a,b,r,m=47)=>r===0?[a,b]:r===1?[m-b,a]:r===2?[m-a,m-b]:[b,m-a];
const habitat=(gx,gz)=>caveHabitats[(((gx-gz)/3+gx)%3+3)%3].id;
const wide=(gx,gz,r,top,y,hash,lip)=>({
 x:gx*144,z:gz*144,version:3,r,top,y,kind:habitat(gx,gz),phase:hash(gx,gz,719)*6.28,
 lip,first:[72,73],vault:[72,73],last:[72,73],roof:hash(gx,gz,787)>.5
});
export const roost=site=>site.version===3?site.roof:Math.abs(site.x/48+site.z/48)%2===1;

export function localToWorld(site,u,v){
 const [dx,dz]=rotate(u,v,site.r,site.version===3?143:47);return {x:site.x+dx,z:site.z+dz};
}
export function worldToLocal(site,x,z){return rotate(x-site.x,z-site.z,(4-site.r)%4,site.version===3?143:47);}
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
  const x=Math.floor(cx/9),z=Math.floor(cz/9),key=province(x,z);
  if(!cache.has(key)){
   const v=store.getDynamicProperty(key);
   const [r,h,y,ver,lip,spire,clearMouth]=typeof v==='string'?v.split(',').map(Number):[];
   remember(key,Number.isInteger(r)&&r>=0&&r<4&&ver===3&&lip>y&&lip<h&&y>=9&&h>y&&h<=112?{...wide(x,z,r,h,y,hash,lip),spire:spire===1,clearMouth:clearMouth===1}:null);
  }
  if(cache.get(key))return cache.get(key);
  const gx=Math.floor(cx/3),gz=Math.floor(cz/3),k=tag(gx,gz);
  if(cache.has(k))return cache.get(k);
  const raw=store.getDynamicProperty(k);
  if(typeof raw!=='string')return remember(k,null);
  const [r,top,y,version=1]=raw.split(',').map(Number);
  return remember(k,Number.isInteger(r)&&r>=0&&r<4&&top>=36&&top<=112&&y>=24&&y<top?describe(gx,gz,r,top,y,hash,version):null);
 }
 function plan(gx,gz,wanted){
  const x=144*gx,z=144*gz;
  // Diagonal infill keeps the historical 3x3 grid and its habitat IDs intact.
  if((gx-gz)%3||wanted&&habitat(gx,gz)!==wanted||Math.hypot(x+72-arrival.x,z+72-arrival.z)<196)return null;
  if(store.getDynamicProperty(province(gx,gz)))return null;
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(store.getDynamicProperty(tag(gx*3+i,gz*3+j)))return null;
  // Do not cut a new cell against an already explored chunk.
  for(let i=0;i<9;i++)for(let j=0;j<9;j++)if(recorded(gx*9+i,gz*9+j))return null;
  const start=Math.floor(hash(gx,gz,711)*4);
  for(let k=0;k<4;k++){
   const r=(start+k)%4;
   const sample=(u,v)=>{const [dx,dz]=rotate(u,v,r,143);return surfaceAt(x+dx,z+dz)};
   const mouth=sample(5,7),top=mouth.floor;
   if(mouth.solid||top<42)continue;
   let clear=true;
   for(let u=2;u<=9;u++)for(let v=5;v<=9;v+=2){
    const t=sample(u,v);
    if(t.solid||Math.abs(t.floor-top)>(u>6?3:1))clear=false;
   }
   if(!clear)continue;
   let lowest=top;
   for(let u=4;u<=140;u+=11)for(let v=4;v<=140;v+=11)lowest=Math.min(lowest,sample(u,v).floor);
   const y=Math.max(24,Math.min(top-22,lowest-17));
   if(top-y>30||y>58)continue;
   // The stair starts flush. A turn at its foot reaches both vaulted chambers.
   for(let u=6;u<=36;u++){
    const t=sample(u,7),h=top-Math.round((top-y)*(u-5)/31);
    if(t.floor<h-1||(u<=12&&t.solid)||(u>=19&&t.floor<h+6))clear=false;
   }
   if(clear)return {...wide(gx,gz,r,top,Math.max(9,Math.min(14,top-35)),hash,y),spire:true,clearMouth:true};
  }
  return null;
 }
 function admit(cx,cz){
  const existing=saved(cx,cz);if(existing)return existing;
  const gx=Math.floor(cx/9),gz=Math.floor(cz/9),site=plan(gx,gz);
  if(!site)return null;
  const k=province(gx,gz);
  store.setDynamicProperty(k,[site.r,site.top,site.y,site.version,site.lip,1,1].join(','));
  return remember(k,site);
 }
 function column(site,x,z){
  const [u,v]=worldToLocal(site,x,z);
  const border=site.version===3?141:45;
  if(u<2||v<2||u>border||v>border)return null;
  const {first:a,vault:b,last:c,phase}=site,wobble=hash(x,z,720);
  const center=7+(u>9&&u<34?Math.sin((u-9)*.25)*1.18:0);
  const across=Math.abs(v-center),gate=u<=9;
  if(u>=3&&u<=37&&v<=11&&across<=(gate?2.2:1.9)+wobble*.91){
   const floor=site.top-Math.round((site.top-(site.lip??site.y))*clamp((u-5)/31,0,1));
   const ceiling=floor+4+Math.round(1.5*Math.max(0,1-across/2)+wobble);
   return {u,v,floor,ceiling,kind:'stair',core:across<1.7||u>33};
  }
  const turn=distance(u,v,[36,7],a);
  if(site.version===3){
   const kind=site.kind,tx=u-72,tz=v-73,angle=Math.atan2(tz,tx),radius=Math.hypot(tx,tz);
   // The lip overlooks a deep bowl. Preserve level ground for bosses, dens and water.
   // Two ledges descend onto the basin. The slope of every walking line is <= 1.
   const rim=56+5.1*Math.sin(angle*5+phase)+4.8*Math.cos(angle*3-phase)+2.6*Math.sin(angle*8+phase*.55);
   const radial=radius/rim;
   const skin=radial+.022*Math.sin(u*.34+phase)*Math.cos(v*.29)+.010*(wobble-.5);
   if(skin>1&&turn>3.1+.8*wobble)return null;
   const shelf=Math.sin(tx*.24+phase)*Math.cos(tz*.21)+.42*Math.cos(tz*.35+tx*.29);
   const path=Math.min(turn,Math.abs(tz-.108*tx),Math.abs(tx+.32*tz));
   const ring=Math.abs(radius-21);
   const crossing=kind==='pool'?Math.min(Math.abs(tx+1.96*Math.sin(tz*.26)),Math.abs(tz+1.92*Math.sin(tx*.31))):Math.min(Math.abs(tx),Math.abs(tz));
   const core=(radius>22&&radius<44&&path<2.35)||turn<2.1||ring<1.8||crossing<1.6&&radius<25||radius<2.1;
   const lift=site.lip-site.y;
   const slope=Math.round(lift*clamp((radius-23)/45,0,1));
   // Do not raise the approaches to the upper shelf above the terrain roof.
   const cap=surfaceAt(x,z).floor-10-site.y;
   const grade=Math.min(cap,slope);
   const shoulder=clamp((radius-23)/10,0,1)*clamp((path-2.4)/5,0,1);
   const tier=grade+shoulder*(5*Math.sin(3*angle+phase)+3.9*shelf+4*Math.cos(radius*.29+phase));
   const bench=2.9*Math.floor((tier+1.45)/2.9);
   const hill=core||radius<23?grade:Math.min(cap,Math.max(0,Math.round(tier+(bench-tier)*shoulder)));
   const floor=site.y+hill;
   const dome=kind==='opal'?48:kind==='pool'?40:44;
   const roofY=site.y+Math.round(dome-16*radial*radial+2.4*shelf+2*Math.cos(u*.13-v*.14+phase));
   const height=Math.max(7,roofY-floor);
   const base=localToWorld(site,72,73),vx=x-base.x,vz=z-base.z;
   const wing=kind==='opal'&&!site.roof&&Math.abs(vx)<=2&&vz===-5;
   const canopy=kind==='opal'&&site.roof&&Math.abs(vx)<=2&&Math.abs(vz)<=1;
   const bough=kind==='garden'&&[-18,0,18].some(n=>Math.abs(tx-n)<=3&&Math.abs(tz)<=3);
   const wet=kind==='pool'&&!core&&radius<22.35&&(shelf<.39||Math.hypot(tx-4,tz-4)<4||Math.hypot(tx+10,tz+9)<5||Math.hypot(tx-15,tz+10)<4);
   return {u,v,kind,core,floor,ceiling:floor+height,wet,wing,canopy,bough,skin,radial,tx,tz,du:tx,dv:tz,vx,vz,shelf,radius,angle};
  }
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
   const [dx,dz]=rotate(u,v,site.r,site.version===3?143:47),base=localToWorld(site,...b);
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
  const site=saved(cx,cz);if(!site||site.version===3&&site.kind!=='opal')return [];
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
   const s=column(site,x,z);
   if(!s){
    // Outside the stair, straddle the opening. Only newly admitted provinces
    // own these columns. Never retrofit a player's structure in a saved one.
    if(site.spire){
     const [a,b]=worldToLocal(site,x,z),edge=Math.abs(b-7),side=b<7?-1:1;
     if(a>=3&&a<=8&&edge>=4&&edge<=6){
      const base=surfaceAt(x,z);
      if(!base.solid){
       const height=Math.max(1,(side<0?11:8)-Math.abs(a-5)*3-(edge-4)*3);
       const stem=site.kind==='garden'?U+'rootwood':site.kind==='opal'?'warland:nacar_laja':U+'basalto_azul';
       fill(x,base.floor+1,z,base.floor+height,stem);
       if((a===5&&edge===4)||(a===6&&edge===5))fill(x,base.floor+height+1,z,base.floor+height+1,
        site.kind==='garden'?U+'sombrilla':site.kind==='opal'?'warland:nacar_drusa':U+'lagrima');
      }
     }
    }
    continue;
   }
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
   if(site.version>=2&&!stair){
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
    if(site.version===3&&s.radius>25){
     const bend=s.angle*4+site.phase+.57*Math.sin(s.angle*3)+Math.sin(s.radius*.21)*.32;
     const pier=Math.hypot((s.radius-44-5*Math.sin(3*s.angle+site.phase))*.82,9.8*Math.sin(bend));
     const bottom=kind==='garden'?U+'rootwood':opal?'warland:nacar_laja':'minecraft:polished_basalt';
     const glow=kind==='garden'?U+'resina':opal?'warland:nacar_cuarzo':U+'fulgurita';
     const teeth=1.28*Math.sin(tx*.37+site.phase)+Math.cos(tz*.28)+.59*Math.sin((tx+tz)*.42);
     // The shelf flares into the walls at its inland edge. No floating discs.
     const ledgeY=site.y+20+Math.round(2*Math.cos(s.angle*6+site.phase));
     if(!core&&s.radial>.76+.066*Math.sin(s.angle*9+site.phase)&&ledgeY>lo+4&&ledgeY<hi-3){
      place(ledgeY,ledgeY+2,rock);place(ledgeY+2,ledgeY+2,bottom);
      if(accent>.8)place(ledgeY-1,ledgeY-1,glow);
     }
     if(!core&&pier<1.9){
      place(lo-1,hi,rock);place(lo+2,hi-2,bottom);
      if(pier>1.62){const line=lo+2+Math.round((room-4)*(.45+.15*s.shelf));place(line,line+1,glow)}
      continue;
     }
     const fang=Math.min(room-5,Math.floor(Math.max(0,11-1.55*pier,5*(teeth-1.15))*(.88+.2*pct)));
     if(fang>0){place(hi-fang,hi,bottom);if(fang>=3&&pct>.46)place(hi-fang-1,hi-fang-1,glow)}
     if(!core&&pier<5.6){
      place(lo-1,lo+Math.min(room-4,Math.round((5.6-pier)*2.15)),rock);
      continue;
     }

    }
    if(opal){
     place(lo-1,lo,rock);
     if(site.version===3&&!core&&s.radius>10){
      // Keep the whole basin in view. Split the inner columns into irregular
      // crystal fans, with a clear sightline between each tip and the canopy.
      const curve=21+4.3*Math.sin(s.angle*3+site.phase)+1.7*Math.cos(s.angle*7);
      const foot=Math.hypot((s.radius-curve)*.92,Math.sin(s.angle*3+site.phase+.44*Math.sin(s.angle*5))*8);
      const flank=Math.cos(5*s.angle-site.phase);
      const size=8+4.7*flank;
      if(foot<3.2){
       const spike=Math.min(room-6,Math.max(1,Math.round(size*(1-foot/3.2)+1.7*pct)));
       place(lo+1,lo+spike,'warland:nacar_laja');
       place(lo+spike,lo+spike+1,accent>.45?'warland:nacar_cuarzo':'minecraft:calcite');
       if(pct>.5)place(lo+spike+2,lo+spike+2,'warland:nacar_aguja');
       continue;
      }
      const frost=Math.floor(6*(s.shelf-.78));
      if(frost>0){
       place(hi-frost+1,hi,'warland:nacar_laja');
       if(accent>.7)place(hi-frost,hi-frost,'warland:nacar_pendulo');
      }
      if(s.shelf>.76&&accent<.64)place(lo,lo,'minecraft:calcite');
     }
     if(site.version===3){
      // A broken calcite pendant widens into the ceiling. Keep clear the
      // underside and the flight path beneath the hidden Regente.
      const dz=vz+(site.roof?0:5);
      const a=Math.atan2(dz,vx);
      const r=Math.hypot(vx*.84,dz*1.14);
      const ray=1+.25*Math.cos(5*a+site.phase)+.12*Math.sin(3*a-site.phase);
      const level=(s.canopy?8:s.wing&&!seam?4+Math.abs(vx):
       Math.max(11,Math.floor(8+2.85*r/ray+2.9*Math.sin(vx*2+dz)+2*accent)));
      if(level<=room&&r<15){
       const vein=Math.cos(vx*1.9+dz*.8+site.phase);
       place(lo+level,hi,vein>.65?'warland:nacar_esquisto':'warland:nacar_pizarra');
       const length=Math.floor(1+pct*6);
       place(lo+level,Math.min(hi,lo+level+length),vein<-.25?'warland:nacar_cuarzo':'warland:nacar_laja');
       if(!s.wing&&!s.canopy&&vein>.35)place(lo+level-1,lo+level-1,'warland:nacar_pendulo');
       if(s.wing&&!seam)place(lo+level,lo+6,'warland:nacar_manto');
      }
     }else if(s.wing&&!seam){
      // A shelf rather than a floating tile behind the folded wings.
      place(lo+4+Math.abs(vx),hi,'warland:nacar_esquisto');place(lo+4+Math.abs(vx),lo+6,'warland:nacar_manto');
     }else if(s.canopy)place(lo+8,hi,'warland:nacar_pizarra');
     else if(radial>.54&&room>5&&accent>(site.version===3?.915:.64)){
      const len=Math.min(room-3,1+Math.floor(2.75*pct));
      place(hi-len+2,hi,'warland:nacar_cuarzo');place(hi-len+1,hi-len+1,'warland:nacar_pendulo');
     }
     if(site.version===3&&!core&&!seam&&!s.wing&&s.radius<8){
      if(s.radius>5&&s.radius<6.2)place(lo,lo,'warland:nacar_cuarzo');
      if(s.radius>6.2&&s.radius<7.4)place(lo,lo,'minecraft:calcite');
     }
     if(core||seam||s.wing||radial<(site.version===3?.26:.56)){
      if(!s.wing&&!seam&&Math.abs(vx)===2&&Math.abs(vz)===1)place(hi,hi,'warland:nacar_cuarzo');
      continue;
     }
     if(stratum>.46&&pct>(site.version===3?.71:.27)){
      const len=ledge?Math.floor(3.25*pct):0;
      place(lo+1,lo+len,'warland:nacar_cuarzo');
      place(lo+1+len,lo+1+len,'warland:nacar_'+(len?'aguja':'drusa'));
     }else if(accent<(site.version===3?.055:.22))place(lo+1,lo+1,'warland:nacar_nido');
    }else if(kind==='pool'){
     const bed=s.wet?lo-1:lo;
     const light=s.wet&&(stratum>.51||accent<.15);
     place(bed-1,bed,rock);
     if(light&&(site.version<3||pct<.11))place(bed,bed,U+'fulgurita');
     if(s.wet)place(lo,lo,'minecraft:water');
     if(site.version===3){
      if(!s.wet&&s.shelf>.38)place(lo,lo,'minecraft:dark_prismarine');
      if(!s.wet&&!core&&s.radius>11&&s.shelf>.81){
       const pipe=Math.min(room-3,1+Math.floor((s.shelf-.81)*8+pct));
       place(lo+1,lo+pipe,'minecraft:polished_basalt');
       if(accent>.73)place(lo+pipe,lo+pipe,U+'fulgurita');
      }
      if(s.wet&&s.shelf<-.88&&accent>.54)place(bed,bed,'minecraft:sea_lantern');
      if(!s.wet&&!core&&s.radius>9&&s.shelf>.5&&s.shelf<.76&&accent>.76){
       // Aquatic plants create water sources even on dry shelves in Bedrock.
       place(lo,lo,pct<.26?'minecraft:sea_lantern':'minecraft:prismarine');
      }
      if(s.shelf<-.8&&room>6){const depth=Math.min(room-5,1+Math.floor((-s.shelf-.8)*6));
       place(hi-depth,hi,U+'basalto_azul');if(accent<.22)place(hi-depth-1,hi-depth-1,U+'lagrima')}
     }else if(!s.wet&&!core&&ledge&&pct>.53)place(lo+1,lo+1,U+'abanico');
     if((du===0&&dv===0)||(!s.wet&&stratum<-.41&&pct>(site.version===3?.965:.69)))place(lo,lo,U+'fulgurita');
     if(room>=5&&accent<.11)place(hi,hi,U+'lagrima');
    }else{
     const tuft=Math.sin(u*.63+site.phase)+Math.cos(v*.72);
     place(lo-1,lo,pct<.66?U+'moss':U+'root_soil');
     if(s.bough){
      if(site.version===3){
       // A thick limb surrounds the hanging nest, narrowing toward its far
       // end. Root bundles divide and regroup on the way up to the rock.
       const dx=tx-Math.round(tx/18)*18,gap=Math.abs(dx),reach=Math.abs(tz);
       const trunk=tx>9?-1:1,tip=clamp(1.65+.5*Math.sin(tx*.4+site.phase),1.25,2);
       const rise=Math.min(room-2,7+Math.round(1.35*gap+.7*reach));
       if(gap+reach<=4){
        place(lo+5,lo+rise,U+'rootwood');
        if(gap+reach>2&&accent>.53)place(lo+4,lo+4,U+'glow_vine');
       }
       const step=tx>9?1:tx<-9?2:0;
       let run=-1;
       for(let h=10;h<=room+1;h++){
        const bend=(h-10)/Math.max(room-10,1);
        const arch=trunk*(1.85+Math.sin(6.28*bend+step)),splay=2.2*Math.sin(Math.PI*bend);
        const spread=Math.min(Math.abs(tz-splay),Math.abs(tz+splay));
        const thick=.88+Math.max(0,(bend-.65)*3.8);
        if(h<=room&&Math.hypot(dx-arch,spread)<thick+.25*tip){if(run<0)run=h}
        else if(run>0){place(lo+run,lo+h-1,U+'rootwood');run=-1}
       }
       if(gap===0&&reach===0)place(hi-3,hi,U+'root_soil');
       // The three anchors must remain solid rootwood. Resin is a non-solid crystal.
       if(gap+reach>0&&gap+reach<4&&accent>.42){
        const bulb=lo+5+Math.round(gap*.9);
        place(bulb,bulb+1,accent>.8?U+'resina':U+'rootwood');
       }
      }else place(lo+5,hi,U+'rootwood');
      if(Math.abs(tx)===2&&tz!==0)place(lo+4,lo+4,U+'resina');
     }else if(radial>.47&&room>5&&accent>.72){
      const k=Math.min(room-4,1+Math.floor(2*pct));place(hi-k+1,hi,U+'rootwood');
      place(hi-k,hi-k,accent>.9?U+'resina':U+'glow_vine');
     }
     if(!core&&!s.bough&&radial>.42&&pct>(site.version===3?.949:.73)&&tuft<0){
      place(lo,lo,U+'resina');place(lo+1,lo+1,U+'glowcap');continue;
     }
     if(core||s.bough||radial<(site.version===3?.26:.50))continue;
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
 function entryOverlap(site){
  if(!site?.clearMouth)return;
  return (p,q)=>{
   const [a,b]=worldToLocal(site,p.x,p.z),[c,d]=worldToLocal(site,q.x,q.z);
   const touches=(x0,x1,z0,z1)=>Math.min(a,c)<=x1&&Math.max(a,c)>=x0&&Math.min(b,d)<=z1&&Math.max(b,d)>=z0;
   return touches(3,18,4,11)||(site.spire&&touches(3,8,1,13));
  };
 }
 return {plan,saved,admit,column,pockets,draw,entryOverlap};
}
