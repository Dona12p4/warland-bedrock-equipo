// Islands at 160 in the empty territory of El Pasado. Cells are local.
export const islands={
 casino:{x:8200,z:8200,y:160,w:23,h:21,color:'purple',name:'Observatorio del Eclipse'},
 paseo:{x:9416,z:8200,y:160,w:18,h:16,color:'blue',name:'Plaza de los Dos Soles'},
 futbol:{x:9288,z:8200,y:160,w:43,h:37,color:'red',name:'Estadio Brasa'},
 disco:{x:9544,z:8200,y:160,w:43,h:37,color:'cyan',name:'Estadio Fulgor'}
};
export const ring=[[0,-6],[3,-5],[5,-3],[6,0],[5,3],[3,5],[0,6],[-3,5],[-5,3],[-6,0],[-5,-3],[-3,-5]];
export const symbols=['diamond_block','emerald_block','gold_block','redstone_block','lapis_block'];
const originals=[
 {x:-4,z:5,kind:'rodillos',name:'Tres joyas',icon:'textures/blocks/gold_block'},
 {x:5,z:5,kind:'ruleta',name:'Ruleta de doce luces',icon:'textures/blocks/redstone_block'},
 {x:-5,z:-3,kind:'memoria',name:'Suerte de nácar',icon:'textures/blocks/amethyst_block'},
 {x:5,z:-3,kind:'reflejos',name:'Pulso de oro',icon:'textures/blocks/emerald_block'}
];
// Taller 03. The plan itself is the final building, both in a new world
// and after a reset. Sports owns the field, lockers and the first bleachers.
// Group 1 surrounds the compass. Two complete sets flank the main aisle.
const banks=[ [[-13,3],[-7,11],[-13,-3],[-8,-8]], [[7,11],[13,3],[8,-8],[13,-3]] ];
export const tables=[...originals,...banks.flatMap(bank=>bank.map(([x,z],i)=>({...originals[i],x,z})))];
export function layout(key,previous=false){
 const {w,h}=islands[key],plan=[],sides=[-1,1];
 const cube=(x,y,z,X,Y,Z,id)=>plan.push([Math.min(x,X),Math.min(y,Y),Math.min(z,Z),Math.max(x,X),Math.max(y,Y),Math.max(z,Z),id.includes(':')?id:'minecraft:'+id]);
 const put=(x,y,z,id)=>cube(x,y,z,x,y,z,id);
 const rim='polished_blackstone_bricks',dark='black_concrete',lo='polished_deepslate',gold=previous||key==='futbol'||key==='disco'?'gold_block':key==='paseo'?'smooth_quartz':'dark_prismarine',brass=previous||key==='futbol'||key==='disco'?'waxed_cut_copper':'polished_basalt',moon=previous||key!=='casino'?'ochre_froglight':'pearlescent_froglight',sky='sea_lantern',sun='shroomlight',wall='blue_terracotta',cool='dark_prismarine',red='red_concrete',ivory='smooth_quartz';
 const field=key==='futbol'||key==='disco',hall=key==='casino';
 const crest=(x,y,z,rows,color)=>rows.forEach((row,j)=>[...row].forEach((v,i)=>{if(v==='#')put(x+i-(row.length>>1),y-j,z,color)}));
 const lamp=(x,y,z,light=moon)=>{
  put(x,y-1,z,brass);put(x,y,z,light);put(x,y+1,z,gold);
 };
 const arch=(x,z,k,trim)=>{
  for(const s of sides){
   cube(x+s*3,0,z,x+s*3,5,z,rim);
   put(x+s*3,1,z,sky);put(x+s*3,4,z,trim);
  }
  cube(x-3,5,z,x+3,5,z,trim);cube(x-2,6,z,x+2,6,z,rim);put(x,6,z,moon);
  cube(x-2,0,z,x+2,4,z,'warland:umbral_lobby_'+k);
  cube(x-2,-1,z-1,x+2,-1,z+1,trim);
 };
 cube(-w,-2,-h,w,-2,h,rim);cube(-w+2,-3,-h+2,w-2,-3,h-2,lo);
 cube(-w+6,-4,-h+6,w-6,-4,h-6,rim);cube(-w,-1,-h,w,-1,h,field?'stone':lo);
 for(const s of sides){
  cube(-w,0,s*h,w,1,s*h,rim);cube(s*w,0,-h,s*w,1,h,rim);
  cube(-w,2,h*s,w,2,h*s,brass);cube(s*w,2,-h,s*w,2,h,brass);
  for(let x=0;x<w;x+=5)for(const t of sides)put(t*x,1,s*h,moon);
  for(let z=0;z<h;z+=5)for(const t of sides)put(s*w,1,t*z,moon);
 }
 if(field){
  const disc=key==='disco',color=disc?cool:'brick_block',edge=disc?'cyan_concrete':red,shine=disc?sky:sun;
  arch(0,34,'juegos',edge);
  for(const s of sides){
   // Two uninterrupted entrances on the long sides and a clear centre.
   for(const q of sides){
    for(let i=0;i<5;i++){
     cube(q*8,0,s*(29+i),q*30,3+i,s*(29+i),rim);
     cube(q*8,4+i,s*(29+i),q*30,4+i,s*(29+i),i===2?ivory:i%2?edge:color);
     for(const a of [13,25])put(q*a,4+i,s*(29+i),'polished_andesite');
    }
    for(let i=0;i<9;i++){
     if(i===2)continue;
     cube(s*(33+i),0,q*22,s*(33+i),i,q*31,rim);
     cube(s*(33+i),i+1,q*22,s*(33+i),i+1,q*31,i===4?ivory:edge);
    }
    const x=36*s,z=26*q;
    cube(x,0,z,x,21,z,'polished_andesite');cube(x-3,20,z,x+3,25,z,dark);
    cube(x-2,21,z-q,x+2,24,z-q,sky);
    for(const dx of [-3,3])cube(x+dx,20,z-q,x+dx,25,z-q,edge);
   }
   for(let i=0;i<9;i++){
    const x=s*(33+i);
    if(i<4)continue; // Sports owns goal fencing up to x=36.
    cube(x,0,-21,x,i-4,21,rim);cube(x,i-3,-21,x,i-3,21,i===6?ivory:i%2?edge:color);
    for(const z of [-12,0,12])put(x,i-3,z,'polished_andesite');
   }
   for(let i=0;i<=11;i++){
    const y=14+Math.floor(i/3),mat=i===0?shine:i%2?color:edge;
    cube(-37,y,s*(23+i),37,y,s*(23+i),mat);
    cube(s*(32+Math.min(i,10)),y,-23,s*(32+Math.min(i,10)),y,23,mat);
   }
   for(let x=-36;x<=36;x+=6){
    cube(x,13,s*23,x,13,s*34,rim);cube(x-1,12,s*23,x+1,12,s*23,sky);
    if(Math.abs(x)>6)cube(x,0,s*34,x,17,s*34,lo);
    for(let i=0;i<4;i++)put(x,12-i,s*(30+i),brass);
   }
   for(let z=-18;z<=18;z+=6){
    cube(s*42,0,z,s*42,17,z,lo);cube(s*32,13,z,s*42,13,z,edge);
    cube(s*32,12,z-1,s*32,12,z+1,sky);
   }
   cube(s*37,7,-7,s*37,13,7,dark);
   for(const z of [-4,4])for(let dz=-1;dz<=1;dz++)for(let y=8;y<=12;y++)
    if(Math.abs(dz)===1||y===8||y===12)put(s*36,y,z+dz,sky);
   for(const y of [9,11])put(s*36,y,0,shine);
   cube(5*s,-1,28,5*s,-1,32,edge);put(5*s,0,31,'warland:gruta_mando');
  }
  cube(-3,-1,30,3,-1,31,edge);
  return plan;
 }
 // The brass paths and the inlaid compass are part of the floor, not particles.
 for(let x=-w+1;x<w;x++)for(let z=-h+1;z<h;z++){
  const a=Math.abs(x),b=Math.abs(z),r=Math.hypot(x,z);
  let id=(x+z)%2?rim:lo;
  if(hall){
   if(Math.abs(r-6)<.48||Math.abs(r-8)<.45)id=gold;
   else if((a===3||b===3)&&r>8)id=brass;
   else if(Math.min(a,b)<3&&r>8)id=(a+b)%2?'red_nether_brick':red;
   else if(r<5&&(!a||!b||a===b))id=a===b?moon:gold;
   if(a>=8&&a<=10&&Math.abs(b-8)<=11-a)id='cyan_glazed_terracotta';
  }else if(a===3||b===4)id=gold;
  if(hall&&!previous&&a===b&&r>5&&r<9)id='gold_block';
  put(x,-1,z,id);
 }
 if(!hall){
  // Paired curved pediments, illuminated goal and disc silhouettes.
  for(const s of sides){
   const x=10*s,t=s<0?red:cool,l=s<0?sun:sky;
   cube(x-2,-1,-3,x+2,-1,11,t);
   for(const q of sides){
    const u=x+4*q;
    cube(u-1,0,-6,u+1,10,-4,rim);cube(u,1,-3,u,9,-3,t);
    cube(u,2,-2,u,7,-2,l);
    for(const y of [0,8,10])cube(u-1,y,-6,u+1,y,-3,gold);
    lamp(u,12,-5,l);
   }
   for(let i=0;i<5;i++){
    cube(x-6+i,9+i*2,-6,x+6-i,10+i*2,-4,i%2?brass:t);
    cube(x-6+i,10+i*2,-3,x+6-i,10+i*2,-3,gold);
   }
   cube(x-5,7,-3,x+5,16,-3,dark);
   crest(x,15,-2,s<0?['...###...','.##...##.','##.###.##','#.#####.#','.#.###.#.','##.....##','.##.#.##.','...###...']:['.........','......###','...###..#','.##...###','#...###..','#####....','..##.....','.........'],sky);
   for(let i=0;i<3;i++){
    cube(s*(15+i),0,-6,s*(15+i),7-i,-4,t);
    put(s*(15+i),8-i,-4,gold);cube(s*(15+i),1,-3,s*(15+i),6-i,-3,l);
   }
   for(const z of [0,5,10]){cube(14*s,0,z,14*s,2,z,brass);lamp(14*s,4,z,l)}
   arch(x,-5,'juegos',s<0?red:'cyan_concrete');
  }
  cube(-1,0,0,1,0,1,brass);cube(-1,1,0,1,1,1,gold);
  put(0,2,0,'warland:gruta_mando');put(0,2,1,sky);
  crest(0,9,0,['...#...','...#...','..###..','#######','..###..','...#...','...#...'],moon);
  for(const s of sides){
   cube(s*5,0,-7,s*5,7,-7,rim);cube(s*5,1,-6,s*5,6,-6,brass);
   cube(s*4,7,-7,s,7,-7,brass);lamp(s*5,8,-7);
  }
  if(!previous){
   // Two running lanes, split colours, team pennants and covered benches.
   for(const s of sides){
    const lane=s<0?'red_concrete':'cyan_concrete';
    for(let i=0;i<=9;i++){
     const x=s*(2+i),z=8-Math.floor(i/2);
     cube(x,-1,z-1,x,-1,z+1,lane);
     if(!(i%2))put(x,-1,z,'white_concrete');
    }
    for(const t of sides)cube(10*s+t*2,-1,-4,10*s+t*2,-1,5,'smooth_quartz');
    for(const z of [1,9]){
     cube(s*16,0,z,s*16,4,z,'polished_andesite');
     cube(s*16,1,z,s*16,3,z,'sea_lantern');
    }
    cube(s*15,0,2,s*16,0,8,'spruce_planks');
    cube(s*16,1,2,s*16,1,8,'stripped_spruce_log');
    for(let z=1;z<=9;z++)cube(s*14,5,z,s*17,5,z,z%3?lane:'white_concrete');
    for(let i=0;i<3;i++)cube(s*(2+i),0,-11+i,s*(2+i),2-i,-10+i,'moss_block');
    cube(s*2,0,-10,s*2,9,-10,'polished_andesite');
    for(let i=0;i<4;i++)cube(s*(3+i),7+i%2,-10,s*(3+i),9,-10,i===1?'white_wool':lane);
   }
  }
  arch(0,h-4,'juegos',ivory);return plan;
 }
 // Observatorio. Deep blue colonnade, stained windows, crescent and open dome.
 function pillar(x,z,h){
  cube(x-1,0,z-1,x+1,h,z+1,wall);
  for(const y of [0,1,h-2,h-1,h])cube(x-1,y,z-1,x+1,y,z+1,y===1||y===h-2?gold:brass);
  for(const s of sides){
   for(const q of sides)cube(x+s,2,z+q,x+s,h-3,z+q,brass);
   cube(x,3,z+s,x,h-4,z+s,moon);cube(x+s,3,z,x+s,h-4,z,gold);
  }
 }
 for(const s of sides){
  for(const q of sides){
   pillar(12*s,8*q,12);
   for(let j=0;j<3;j++){
    const x=s*(14+j*2);
    cube(x,0,8*q,x,4-j,8*q,brass);lamp(x,5-j,8*q);
   }
  }
  for(const z of [-14,-7,0,7,14])pillar(19*s,z,11);
  for(const z of [-14,-7,0,7]){
   cube(19*s,10,z,19*s,11,z+7,wall);cube(19*s,12,z,19*s,12,z+7,gold);
   for(let i=2;i<=5;i++){
    const top=i===2||i===5?5:7;
    cube(19*s,1,z+i,19*s,top,z+i,i%2?cool:'blue_concrete');
    cube(18*s,2,z+i,18*s,top-1,z+i,i%2?sky:'light_blue_stained_glass');
    put(19*s,top+1,z+i,gold);put(19*s,9,z+i,brass);
   }
   lamp(19*s,8,z+3);
  }
  for(const x of [5,9,14]){
   const y=x===5?6:x===9?8:5;
   cube(s*x,0,-12,s*x,y,-12,brass);lamp(s*x,y+1,-12);
  }
  for(let i=0;i<6;i++){
   const x=19-2*i,z=15-i,y=12+i;
   cube(-x,y,s*z,x,y,s*z,i%2?brass:wall);
   cube(s*x,y,-z,s*x,y,z,i%2?brass:wall);
   cube(s*(x-1),y,-z,s*(x-1),y,z,gold);
   if(i%2===0)cube(-x,y,s*z,x,y,s*z,gold);
  }
 }
 for(const x of [-16,-8,0,8,16])pillar(x,-16,12);
 for(const s of sides)for(let j=0;j<7;j++){
  const x=s*(8+j),h=7-Math.abs(3-j);
  cube(x,0,-15,x,h,-15,j%2?cool:'blue_concrete');
  cube(x,2,-14,x,h-1,-14,j%2?sky:'light_blue_stained_glass');
  put(x,h+1,-14,gold);
 }
 cube(-16,11,-16,16,12,-16,wall);cube(-16,13,-16,16,13,-16,gold);
 for(let i=0;i<3;i++)cube(-6+i,i,-14,6-i,i,-9-i,i===1?brass:rim);
 for(let i=-6;i<=6;i++){
  const y=15-Math.floor(i*i/9);
  cube(i,1,-14,i,y,-14,i%2?wall:dark);put(i,y+1,-14,gold);
 }
 for(let x=-6;x<=6;x++)for(let y=-6;y<=6;y++){
  const r=Math.hypot(x,y);
  if(r<6.4)put(x,y+10,-13,dark);
  if(Math.abs(r-5.6)<.53)put(x,y+10,-12,(x*y)%3?brass:gold);
  if(r<=4.3&&Math.hypot(x-1.8,y-1.4)>3.7)put(x,y+10,-12,moon);
 }
 crest(2,13,-12,['.#.','###','.#.'],sky);
 for(const r of [4,6])for(let x=-r;x<=r;x++)for(let z=-r;z<=r;z++){
  if(Math.abs(Math.hypot(x,z)-r)>.48)continue;
  const y=r===4?13:15;
  put(x,y,z,gold);
  if(Math.abs(x)>=3&&(!z||Math.abs(x)===Math.abs(z)))lamp(x,y-2,z);
 }
 for(const x of [-14,-8,0,8,14])for(const z of [-5,0,5]){
  if(!x)continue;
  const y=Math.abs(x)===8?10:8;
  cube(x,y+1,z,x,16,z,brass);lamp(x,y,z);
 }
 for(const t of tables)put(t.x,0,t.z,'warland:gruta_mando');
 arch(0,h-4,'reserva',gold);
 return plan;
}
export function slot(points){
 return points[0]===points[1]&&points[1]===points[2]?12:new Set(points).size===2?3:0;
}
export function roulette(i){return i===0?'Verde':i%2?'Rojo':'Negro'}

