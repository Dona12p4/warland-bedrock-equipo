import {separateFaces} from './root-faces.mjs';
// Four free-hanging models. Local Y=16 touches the underside of the support.
export function grottoArt({cube,model,json,compact,bp,rp,sounds}){
 const defs=[
  ['ambar_colgante','Ámbar colgante',12,6],
  ['trenza_viva','Trenza de La Cuna',0,4],
  ['barba_de_raiz','Raicillas de La Cuna',0,4],
  ['brote_de_cuna','Brote de La Cuna',0,6]
 ];
 json(bp+'loot_tables/blocks/raicilla.json',{pools:[]});
 for(const [i,[id,name,light,r]] of defs.entries()){
  const C=[];
  // Angled profile by stepped, interlocking rings. Side shoots use all four faces.
  const box=(m,x,y,z,w,h,d)=>C.push(cube([x-w/2,y,z-d/2],[w,h,d],m));
  function sprig(x,y,z,side){
   box('moss',x,y,z,3,2,3);
   box('moss',x+side*2,y-.75,z,2,2,2);
   box('moss',x+side*3,y-2,z,1,2,1);
  }
  if(i===0){
   box('bark',0,12,0,5,4,5);
   box('wood',0,11,0,8,3,7);
   box('bud',0,4,0,8,8,8);
   box('gold',0,3,0,7,7.5,9);
   box('gold',0,3.5,0,9,7.25,6.5);
   box('gold',0,1.5,0,5,2,5);
   box('fire',0,.5,0,3,1.25,3);
   for(const s of [-1,1]){
    box('fire',-s,5,s*4.5,3,4,1);
    box('fire',s,8.5,s*4.6,1.5,1.5,1);
    box('fire',s*4.5,6,s,1,3,2);
    box('bark',s*3.5,9,-s*2,3,4,5);
    box('wood',s*4.5,6,-s*2.5,1.5,4,2);
    box('wood',s*3.5,4,-s*3.5,2,3,1.5);
    box('bark',s*1.75,10,s*4,2.5,3,1.5);
    sprig(s*3.5,12,s*1.5,s);
   }
  }else if(i===1){
   box('bark',0,0,0,2.5,16,2.5);
   for(let n=0;n<4;n++){
    const x=[-1,0,1,0][n],z=[0,1,0,-1][n];
    box('wood',x*1.6,n*4,z*1.6,2,4,2);
    box('bark',-x*1.5,n*4,-z*1.5,2,4,2);
   }
   sprig(2,11,0,1);sprig(-2,5,-1,-1);
   box('moss',0,9,-2,3,4,2);
   box('moss',-1,7,-3,2,4,1);
   box('wood',2.25,6,1.5,1,5,1);
   box('bud',-2.5,3,0,1,2,1);
  }else if(i===2){
   box('bark',0,11,0,3,5,3);
   box('wood',-.5,7,1,2,5,2);
   box('bark',-1,2,1,1.25,6,1.25);
   box('bud',-1,1,1,1.5,1.5,1.5);
   box('wood',1.75,9,-1,1.75,4,1.75);
   box('bark',2.5,5,-1.5,1,5,1);
   box('bark',-2,10,-1,1.5,4,1.5);
   sprig(-2,12,-1,-1);
  }else{
   box('bark',0,8,0,3,8,3);
   for(const s of [-1,1]){
    sprig(s*2.5,13,s,s);sprig(s*2,10,-s*2,s);
    box('moss',s*2,6,s,3,4,3);box('moss',s*2,3,s,1,3,1);
   }
   box('wood',0,5,0,1,4,1);
  }
  separateFaces(C);
  compact(rp+'models/blocks/'+id+'.geo.json',model(id,[{name:'raiz',pivot:[0,8,0],cubes:C}],true));
  const mats={'*':{texture:'wl_raiz_bark',render_method:'opaque'}};
  for(const c of C){
   const k=c.uv.north.material_instance;
   mats[k]={texture:'wl_raiz_'+k,render_method:'opaque',...['gold','fire'].includes(k)?{ambient_occlusion:0,face_dimming:false}:{}};
  }
  json(bp+'blocks/raiz/'+id+'.json',{format_version:'1.26.0','minecraft:block':{
   description:{identifier:'warland:'+id},components:{
    'minecraft:display_name':name,'minecraft:geometry':'geometry.warland.'+id,
    'minecraft:material_instances':mats,'minecraft:light_dampening':0,'minecraft:light_emission':light,
    'minecraft:collision_box':false,'minecraft:selection_box':{origin:[-r,0,-r],size:[2*r,16,2*r]},
    'minecraft:placement_filter':{conditions:[{allowed_faces:['down'],block_filter:['minecraft:dark_oak_log','warland:trenza_viva']}]},
    'minecraft:destructible_by_mining':{seconds_to_destroy:i?.45:3},
    'minecraft:destructible_by_explosion':{explosion_resistance:i?1:4},
    'minecraft:loot':'loot_tables/blocks/'+(i?'raicilla':'ambar')+'.json',
    ...i?{}:{'tag:minecraft:is_pickaxe_item_destructible':{},'tag:minecraft:stone_tier_destructible':{}}
   }
  }});
  sounds['warland:'+id]={sound:i?'wood':'amethyst_block'};
 }
}
