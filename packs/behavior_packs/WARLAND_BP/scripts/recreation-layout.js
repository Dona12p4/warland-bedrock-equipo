// Islands at 160 in the empty territory of El Pasado. Cells are local.
export const islands={
 casino:{x:8200,z:8200,y:160,w:23,h:21,color:'purple',name:'Salón del Eclipse'},
 paseo:{x:9416,z:8200,y:160,w:18,h:16,color:'blue',name:'Plaza del encuentro'},
 futbol:{x:9288,z:8200,y:160,w:43,h:37,color:'red',name:'Estadio Brasa'},
 disco:{x:9544,z:8200,y:160,w:43,h:37,color:'cyan',name:'Estadio Fulgor'}
};
export const ring=[[0,-6],[3,-5],[5,-3],[6,0],[5,3],[3,5],[0,6],[-3,5],[-5,3],[-6,0],[-5,-3],[-3,-5]];
export const symbols=['diamond_block','emerald_block','gold_block','redstone_block','lapis_block'];
export const tables=[
 {x:0,z:-10,kind:'rodillos',name:'Tres joyas',icon:'textures/blocks/gold_block'},
 {x:-10,z:1,kind:'ruleta',name:'Ruleta de doce luces',icon:'textures/blocks/redstone_block'},
 {x:10,z:2,kind:'memoria',name:'Memoria de nácar',icon:'textures/blocks/amethyst_block'},
 {x:10,z:-7,kind:'reflejos',name:'Pulso de oro',icon:'textures/blocks/emerald_block'}
];
export function layout(key){
 const {w,h,color}=islands[key],plan=[];
 const cube=(x,y,z,X,Y,Z,id)=>plan.push([x,y,z,X,Y,Z,id.includes(':')?id:'minecraft:'+id]);
 const put=(x,y,z,id)=>cube(x,y,z,x,y,z,id);
 const base='polished_blackstone_bricks',dark='polished_blackstone',gold='gold_block',white='smooth_quartz',lamp='sea_lantern';
 const stadium=key==='futbol'||key==='disco',tint=color+'_concrete';
 cube(-w,-2,-h,w,-2,h,base);
 cube(-w+2,-3,-h+2,w-2,-3,h-2,dark);
 cube(-w+6,-4,-h+6,w-6,-4,h-6,base);
 cube(-w,-1,-h,w,-1,h,stadium?'stone':dark);
 for(const sign of [-1,1]){
  for(const vert of [true,false]){
   const side=(n,y,a,Y,b,id)=>vert?cube(n,y,a,n,Y,b,id):cube(a,y,n,b,Y,n,id);
   const r=vert?w:h,l=vert?h:w;
   side(r*sign,0,-l,1,l,base);side(r*sign,2,-l,2,l,tint);
   side((r-1)*sign,-1,-l+1,-1,l-1,stadium?white:gold);
   for(let i=4-l;i<l;i+=5)side(r*sign,1,i,1,i,lamp);
  }
  for(const back of [-1,1]){
   const x=(w-3)*sign,z=(h-3)*back;
   cube(x-1,0,z-1,x+1,1,z+1,base);
   cube(x,2,z,x,11,z,white);
   cube(x-1,10,z-1,x+1,10,z+1,tint);
   cube(x-1,11,z-1,x+1,11,z+1,lamp);
   cube(x-1,12,z-1,x+1,12,z+1,base);
   cube(x,13,z,x,14,z,gold);
  }
 }
 // Return arch is solid underfoot and uses the real animated lobby material.
 const arch=(x,z,k,trim)=>{
  for(const s of [-1,1]){
   cube(x+s*3,0,z,x+s*3,5,z,base);
   put(x+s*3,1,z,lamp);put(x+s*3,4,z,trim);
  }
  cube(x-3,5,z,x+3,5,z,trim);cube(x-2,6,z,x+2,6,z,base);put(x,6,z,lamp);
  cube(x-2,0,z,x+2,4,z,'warland:umbral_lobby_'+k);
  cube(x-2,-1,z-1,x+2,-1,z+1,trim);
 };
 if(stadium){
  // Leave the entire existing sport template, the goals and the locker entrance to Sports.
  arch(0,34,'juegos',tint);
  for(const a of [-1,1]){
   cube(a*39,0,-26,a*39,9,26,base);
   for(let j=-25;j<=25;j+=5){
    cube(a*38,0,j,a*38,11,j,white);
    cube(a*38,6,j,a*38,8,j,lamp);
   }
   cube(a*39,10,-26,a*39,10,26,tint);
   for(const b of [-1,1]){
    cube(a>0?9:-29,9,b*30,a>0?29:-9,9,b*30,white);
    cube(a>0?9:-29,10,b*30,a>0?29:-9,10,b*30,tint);
    for(let x=10;x<=28;x+=6){cube(a*x,0,b*30,a*x,9,b*30,base);put(a*x,8,b*30,lamp)}
   }
  }
  // Crossbars frame the stands. The open sky and entire playing volume stay clear.
  for(const s of [-1,1]){
   cube(-32,13,s*33,32,13,s*33,base);
   cube(-32,12,s*33,32,12,s*33,tint);
   for(let x=-30;x<=30;x+=10){
    cube(x-3,11,s*33,x+3,11,s*33,lamp);
    cube(x,9,s*33,x,12,s*33,white);
    if(Math.abs(x)>5)cube(x,0,s*33,x,12,s*33,base);
   }
  }
  cube(-3,-1,30,3,-1,31,tint);
  put(5,0,31,'warland:gruta_mando');put(-5,0,31,'warland:gruta_mando');
  return plan;
 }
 const hall=key==='casino';
 for(let x=1-w;x<w;x++)for(let z=1-h;z<h;z++){
  const r=Math.hypot(x,z);
  if(Math.abs(r-8)<.53||Math.abs(r-14)<.42)put(x,-1,z,Math.abs(x*z)%7?gold:lamp);
  else if(Math.abs(x)<=2||Math.abs(z)<=1)put(x,-1,z,(x+z)%7===0?lamp:tint);
  else if((Math.floor(x/3)+Math.floor(z/3))%2===0)put(x,-1,z,base);
 }
 for(const s of [-1,1]){
  for(let j=-12;j<15;j+=6){
   const x=(w-3)*s;cube(x-1,0,j-1,x+1,1,j+1,base);
   cube(x,2,j,x,8,j,tint);cube(x,4,j,x,6,j,lamp);cube(x-1,8,j-1,x+1,8,j+1,gold);
  }
  cube((w-3)*s,9,-h+3,(w-3)*s,10,h-3,base);
 }
 arch(0,h-4,hall?'reserva':'juegos',hall?gold:white);
 if(!hall){
  // Fabric crests and contrasting floor bands present a concrete choice.
  for(const sign of [-1,1]){
   const x=sign*10,t=sign<0?'red_concrete':'cyan_concrete';
   arch(x,-5,'juegos',t);
   cube(x-2,-1,-3,x+2,-1,4,t);cube(x-2,-1,4,x+2,-1,4,lamp);
   cube(x-3,7,-5,x+3,11,-5,base);
   for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)if(sign===1?Math.abs(j)<1+Number(i===0):i*i+j*j<=5)
    put(x+i,9+j,-4,sign<0&&((i===0&&j===0)||Math.abs(i)+Math.abs(j)>=3)?'black_concrete':sign<0?white:lamp);
  }
  cube(-2,0,-2,2,0,2,base);cube(-1,1,-1,1,1,1,gold);put(0,2,0,'warland:gruta_mando');
  return plan;
 }
 // Stepped, inward-sloping roof, luminous rings and a faceted hanging lantern.
 for(let y=0;y<=7;y++){
  const x=w-3-y*2,z=h-3-y*2;
  cube(-x,10+y,-z,x,10+y,z,y%2?base:tint);
  if(y>0)cube(-x+1,9+y,-z+1,x-1,9+y,z-1,'air');
  for(const s of [-1,1])cube(-x+1,10+y,s*z,x-1,10+y,s*z,y%3===1?gold:base);
 }
 cube(0,11,0,0,17,0,gold);
 for(let i=0;i<ring.length;i++){
  const [x,z]=ring[i];put(x,10,z,gold);put(x,9,z,lamp);put(x,11,z,base);
  if(i%3===0)cube(x,11,z,x,15,z,gold);
 }
 cube(-2,10,-2,2,10,2,gold);cube(-1,9,-1,1,11,1,lamp);put(0,8,0,'amethyst_block');
 // A stepped gold eclipse with a dark core on the two side galleries.
 for(const sign of [-1,1]){
  for(let z=-4;z<=4;z++)for(let y=-3;y<=3;y++){
   const r=z*z+y*y;
   if(r<=10)put(sign*(w-2),y+5,z,r>=6?gold:r<=1?lamp:base);
  }
  for(let z=-15;z<=15;z+=6){
   cube(sign*(w-3),7,z,sign*(w-3),8,z,base);
   put(sign*(w-3),6,z,lamp);
  }
 }
 // Slot cabinet; the windows change blocks independently during a spin.
 cube(-5,0,-13,5,6,-13,base);cube(-5,6,-12,5,6,-12,gold);
 cube(-4,7,-13,4,7,-13,tint);cube(-2,8,-13,2,8,-13,gold);put(0,8,-12,lamp);
 for(const sign of [-1,1]){cube(5*sign,0,-12,5*sign,5,-12,tint);cube(4*sign,0,-12,4*sign,5,-12,gold)}
 for(let i=-1;i<=1;i++){
  put(i*2,3,-12,symbols[i+1]);put(i*2,4,-12,lamp);put(i*2,2,-12,white);
 }
 cube(-3,0,-11,3,0,-11,base);cube(-3,1,-11,3,1,-11,gold);
 cube(-3,1,-10,3,1,-10,tint);
 for(const [i,[a,b]]of ring.entries()){
  const x=-10+a,z=1+b;
  put(x,0,z,base);put(x,1,z,i===0?'emerald_block':i%2?'red_concrete':'black_concrete');
 }
 for(let j=0;j<4;j++){
  put(8+j*2,0,0,base);put(8+j*2,1,0,symbols[j]);
 }
for(let j=0;j<7;j++){put(7+j,0,-9,j===3?gold:base);put(7+j,1,-9,base)}
 for(const table of tables){put(table.x,0,table.z,base);put(table.x,1,table.z,'warland:gruta_mando')}
 return plan;
}
export function slot(points){
 return points[0]===points[1]&&points[1]===points[2]?12:new Set(points).size===2?3:0;
}
export function roulette(i){return i===0?'Verde':i%2?'Rojo':'Negro'}

