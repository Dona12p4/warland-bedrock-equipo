// WARLAND · El Fundidor. Pixel atlas with distinct cut basalt, bronze and lava strips.
import fs from 'node:fs';
import {deflateSync,crc32} from 'node:zlib';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const bp='packs/behavior_packs/WARLAND_Dark_BP/',rp='packs/resource_packs/WARLAND_Dark_RP/';
function file(p,b){fs.mkdirSync(p.slice(0,p.lastIndexOf('/')),{recursive:true});fs.writeFileSync(p,b)}
const json=(p,d)=>file(p,JSON.stringify(d,null,2)+'\n');
const namespace='warland:fundidor',prop='warland:martillo';
const components={
 type_family:{family:['fundidor','monster','mob']},health:{value:180,max:180},
 boss:{name:'El Fundidor',hud_range:32,should_darken_sky:false},fire_immune:{},
 collision_box:{width:1.55,height:2.64},physics:{},pushable:{is_pushable:false,is_pushable_by_piston:false},
 knockback_resistance:{value:.9},'movement.basic':{},movement:{value:.235},'jump.static':{},
 'navigation.walk':{can_path_over_water:false,avoid_water:true,can_walk:true},follow_range:{value:28},
 'behavior.nearest_attackable_target':{priority:1,must_see:true,reselect_targets:true,entity_types:[{filters:{test:'is_family',subject:'other',value:'player'},max_dist:26}]},
 'behavior.move_towards_target':{priority:2,speed_multiplier:1,within_radius:27},
 'behavior.look_at_player':{priority:3,look_distance:24,probability:1}
};
json(bp+'entities/fundidor.json',{format_version:'1.21.80','minecraft:entity':{
 description:{identifier:namespace,is_spawnable:false,is_summonable:true,is_experimental:false,
 properties:{[prop]:{type:'int',range:[0,3],default:0,client_sync:true}}},
 components:Object.fromEntries(Object.entries(components).map(([k,v])=>['minecraft:'+k,v])),
 component_groups:{'warland:plantado':{'minecraft:movement':{value:0}}},
 events:{'warland:fijar':{add:{component_groups:['warland:plantado']}},'warland:andar':{remove:{component_groups:['warland:plantado']}}}
}});
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b};
function png(p,rows,pal){
 const chunk=(s,b)=>{const c=Buffer.concat([Buffer.from(s),b]);return Buffer.concat([u32(b.length),c,u32(crc32(c))])};
 const w=rows[0].length,h=rows.length,bytes=[];
 for(const row of rows){if(row.length!==w)throw Error(row);bytes.push(0);
  for(const k of row)bytes.push(...(k==='.'?[0,0,0,0]:[...Buffer.from(pal[parseInt(k,16)],'hex'),255]))}
 file((p.startsWith('ui/')?'packs/resource_packs/WARLAND_Cajero_RP/':rp)+'textures/'+p+'.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([u32(w),u32(h),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(Buffer.from(bytes))),chunk('IEND',Buffer.alloc(0))]));
}
const pal='140f19 211d29 302937 453744 5d515b 76616a 562422 87351e b45725 e48b30 fe5820 ff9225 ffd550 fff2a6'.split(' ');
// The hidden silhouette uses the same mesh as the walking portrait.
const atlas=Array.from({length:144},(_,y)=>Array.from({length:64},(_,x)=>{
 const n=((x*481+y*131+x*y*153+Math.floor(y/3)*8191)%97)/97;
 const k=[2,3,7,10,0,12][Math.floor(y/24)];
 return (k===0?0:k+(n>.87?2:n>.49?1:0)).toString(16);
}).join(''));
png('entity/fundidor',atlas,pal.concat('fffaf0'));
const bones=[];
const cube=(x,y,z,w,h,d,t=0)=>({origin:[x,y,z],size:[w,h,d],uv:[0,t*24]});
const bone=(name,parent,pivot,...cubes)=>bones.push({name,...parent&&{parent},pivot,cubes});
bone('base',null,[0,0,0]);
bone('tronco','base',[0,15,0],cube(-7,14,-4,14,6,8),cube(-9,20,-5,18,10,10,1),
 cube(-7,17,-5,14,2,10,2),cube(-6,21,-6,12,8,1,4),cube(-5,22,-6.1,10,6,1,3),
 ...[-4,-1,2].map(x=>cube(x,21,-6.8,2,8,1)),cube(-8,28,-6,16,2,12,2),
 cube(-5,20,4,10,10,2),cube(-4,22,6,8,1,1,3),cube(-4,25,6,8,1,1,3));
bone('cabeza','tronco',[0,30,0],cube(-6,29,-5,12,10,10),cube(-6,35,-6,12,2,11,1),
 cube(-6,37,-6,12,1,11,2),cube(-5,32,-5.5,10,3,1,4),cube(-4,33,-6,3,1,1,5),cube(1,33,-6,3,1,1,5),
 cube(-3,29,-6,6,3,1,1),cube(-1,29,-6.5,2,2,1,3));
for(const side of [-1,1]){
 const x=(v,w)=>side<0?-v-w:v,name=side>0?'i':'d';
 bones.at(2).cubes.push(cube(x(6,3),35,-1,3,4,3,2),cube(x(8,2),38,-1,2,4,3,1));
 bone('brazo_'+name,'tronco',[side*10,28,0],
  cube(x(9,6),17,-3,6,12,6),cube(x(8,9),25,-5,9,6,10,1),cube(x(9,8),24,-5,8,1,10,2),
  cube(x(10,5),27,-5.5,5,1,1,3),cube(x(10,6),15,-4,6,3,8,3),
  cube(x(8,9),8,-5,9,8,10),cube(x(8,9),14,-5.2,9,1,10,2),cube(x(9,7),9,-5.3,7,4,1,1),
  cube(x(10,5),11,-5.5,5,1,1,3));
 bone('pierna_'+name,'base',[side*4,15,0],cube(x(1,6),5,-3,6,11,6),cube(x(.5,7),5,-4,7,3,8,2),
  cube(x(0,8),0,-6,8,5,10,1),cube(x(1,6),2,-6.3,6,1,1,3));
}
for(const b of bones)for(const {size:[w,h,d]} of b.cubes){if(h+d>22||2*(w+d)>64)throw Error('UV '+b.name+' '+w+' '+h+' '+d)}
json(rp+'models/entity/fundidor.geo.json',{format_version:'1.12.0','minecraft:geometry':[{description:{identifier:'geometry.warland.fundidor',texture_width:64,texture_height:144,visible_bounds_width:5,visible_bounds_height:5,visible_bounds_offset:[0,1.4,0]},bones}]});
const mode="q.property('warland:martillo')",stride='math.sin(q.modified_distance_moved * 32) * math.min(1,q.ground_speed * .55)';
const limb=v=>({rotation:[v,0,0]});
const anim={
 reposo:{loop:true,bones:{
  tronco:{position:[0,'0.23*math.sin(q.life_time*108)',0]},cabeza:{rotation:['math.clamp(q.target_x_rotation,-20,20)','math.clamp(q.target_y_rotation,-38,38)',0]},
  pierna_i:limb(stride+' * 34'),pierna_d:limb(stride+' * -34'),brazo_i:limb(stride+' * -20'),brazo_d:limb(stride+' * 20')}},
 golpe:{loop:'hold_on_last_frame',animation_length:.6,bones:{brazo_d:{rotation:{'0':[0,0,0],'.44':[-134,0,-9],'.6':[-58,0,0]}},brazo_i:{rotation:{'0':[0,0,0],'.44':[-18,0,0],'.6':[-58,0,0]}},tronco:{rotation:{'0':[0,0,0],'.44':[-5,18,0],'.6':[16,0,0]}}}},
 anillo:{loop:'hold_on_last_frame',animation_length:1.2,bones:{...Object.fromEntries(['i','d'].map((a,i)=>['brazo_'+a,{rotation:{'0':[0,0,0],'.8':[-157,0,i?16:-16],'1.04':[-165,0,i?14:-14],'1.2':[-58,0,0]}}])),tronco:{rotation:{'0':[0,0,0],'1':[-12,0,0],'1.2':[16,0,0]}}}},
 volver:{loop:'hold_on_last_frame',animation_length:.4,bones:{tronco:{rotation:{'0':[16,0,0],'.4':[0,0,0]}},brazo_d:{rotation:{'0':[-58,0,0],'.4':[0,0,0]}},brazo_i:{rotation:{'0':[-58,0,0],'.4':[0,0,0]}}}}
};
const names=Object.keys(anim),map=Object.fromEntries(names.map(n=>[n,'animation.warland.fundidor.'+n]));
json(rp+'animations/fundidor.animation.json',{format_version:'1.8.0',animations:Object.fromEntries(names.map(n=>[map[n],anim[n]]))});
json(rp+'entity/fundidor.entity.json',{format_version:'1.10.0','minecraft:client_entity':{description:{identifier:namespace,materials:{default:'entity_alphatest'},textures:{default:'textures/entity/fundidor'},geometry:{default:'geometry.warland.fundidor'},animations:map,scripts:{animate:names.map((n,i)=>({[n]:mode+' == '+i}))},render_controllers:['controller.render.default']}}});


// Render the authored mesh into the 20-frame journal strip with a depth buffer.
function frame(t,size=102){
 const angle=.38+.35*Math.sin(t),cy=Math.cos(angle),sy=Math.sin(angle),stride=Math.sin(2*t)*.34;
 const depth=new Float32Array(size*size).fill(-999);
 const pixels=Array.from({length:size},()=>Array(size).fill('.'));
 for(const b of bones){
  const sign=b.name.endsWith('_i')?1:-1;
  const pitch=b.name.startsWith('pierna')?stride*sign:b.name.startsWith('brazo')?-.15-stride*.75*sign:0;
  const cp=Math.cos(pitch),sp=Math.sin(pitch),[,Y,Z]=b.pivot;
  for(const {origin:[x,y,z],size:[w,h,d],uv:[,v]} of b.cubes){
   function dot(A,B,C,u,j,shade){
    let yy=(B-Y)*cp-(C-Z)*sp+Y,zz=(B-Y)*sp+(C-Z)*cp+Z;
    const dx=A*cy+zz*sy,dz=zz*cy-A*sy;
    const i=Math.floor(size*(.5+dx/51)),k=Math.floor(size*(.5-(yy-20+dz*.15)/51));
    const q=k*size+i;
    if(k<0||k>=size||i<0||i>=size||-dz+yy*.15<=depth[q])return;
    depth[q]=-dz+yy*.15;
    const code=parseInt(atlas[v+Math.floor(j)][Math.floor(u)],16);
    pixels[k][i]=(code>=10?code:Math.max(0,code+shade)).toString(16);
   }
   for(let i=0;i<w;i+=.19)for(let j=0;j<h;j+=.19)dot(x+i,y+h-j,z,d+i,d+j,0);
   for(let i=0;i<d;i+=.19)for(let j=0;j<h;j+=.19)dot(x+w,y+h-j,z+i,i,d+j,-1);
   for(let i=0;i<w;i+=.19)for(let j=0;j<d;j+=.19){
    dot(x+i,y+h,z+j,d+i,j,1);
    if(pitch<-.14)dot(x+i,y,z+j,d+i,j,-1);
   }
  }
 }
 return pixels.map(r=>r.join(''));
}
png('ui/bitacora/mob_fundidor',frame(0,112),pal.concat('fffaf0'));
const frames=Array.from({length:20},(_,i)=>frame(i*Math.PI/10));
png('ui/bitacora/motion_fundidor',frames[0].map((_,i)=>frames.map(f=>f[i]).join('')),pal.concat('fffaf0'));
// Render the locked icon with the same one-pixel rim and glyph as the other journal entries.
const silhouette=frame(0,38);
const mark=['01110','11011','00011','00110','00100','00000','00100'];
const locked=silhouette.map((row,y)=>Array.from(row,(pixel,x)=>{
 if(mark[Math.floor((y-8)/3)]?.[Math.floor((x-11)/3)]==='1')return '2';
 if(pixel!=='.')return '0';
 for(let dy=-1;dy<=1;dy++)
  if(/[^.]/.test(silhouette[y+dy]?.slice(Math.max(0,x-1),x+2)??''))return '1';
 return '.';
}).join(''));
png('ui/bitacora/locked_mob_fundidor',locked,['181624','aa8f6b','ffe7af']);
