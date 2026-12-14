// Bake the approved cuboids at 16 model pixels/block. Only scene decoration is
// client geometry. The plaza, stairs, void protection and light are real blocks.
const fs=require('fs'),path=require('path'),zlib=require('zlib')
const {elements,lamps,pigment}=require('./mercado-cubos.json')
// Historical V1 export. Its outputs cannot replace the V2 shops, signs and portal.
const root=path.resolve(__dirname,'../.local/market-v1-reference'),bp=root+'/packs/behavior_packs/WARLAND_BP/',rp=root+'/packs/resource_packs/WARLAND_Lobby_RP/'
function write(f,obj){fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,typeof obj==='string'||Buffer.isBuffer(obj)?obj:JSON.stringify(obj)+'\n')}
const colors=Object.keys(pigment),rgb=k=>pigment[k].split(' ')[0].match(/../g).map(v=>parseInt(v,16))
const atlas=Buffer.alloc(256*256*4)
function pixel(x,y,c){atlas.set([...c.map(v=>Math.max(0,Math.min(255,Math.round(v)))),255],(y*256+x)*4)}
function uv(k){const i=colors.indexOf(k);return [i%12*20+2,Math.floor(i/12)*20+2]}
let seed=731
function noise(){seed=1664525*seed+1013904223>>>0;return seed/4294967296-.5}
for(const k of colors){
 const [x0,y0]=uv(k),kind=pigment[k].split(' ')[1]
 for(let u=-2;u<18;u++)for(let v=-2;v<18;v++){
  const x=(u+16)%16,y=(v+16)%16
  let t=.93+noise()*.08
  if(kind==='rock')t+=Math.sin((x>>2)*48+(y>>1)*13)*.025
  if(kind==='log'||kind==='plank'){
   const i=kind==='log'?x:y,j=kind==='log'?y:x
   t+=Math.sin(16*i+Math.floor((i*3+j)/10)*.8)*.068
   if(kind==='plank'&&i%4===3)t-=.19
   if((j+((i>>2)%3)*5)%16===0)t-=.075
  }
  if(kind==='tiles'||kind==='brick')t+=y%4===3||(x+(y>>2)%2*4)%8===7?-.22:y%4===0?.07:0
  if(kind==='brass'||kind==='metal')t+=Math.cos((x+y)*.72)*.053
  if(kind==='fabric')t+=x%3===0?-.06:.025
  if(kind==='lit')t=1
  pixel(x0+u,y0+v,rgb(k).map(v=>v*t))
 }
}
for(let x=0;x<48;x++)for(let y=0;y<48;y++){
 const a=x-23.5,b=y-23.5,v=Math.sin(Math.hypot(a,b)*.78+Math.atan2(b,a)*2+noise()*.26)
 pixel(3+x,146+y,v>.76?[255,255,223]:v>.05?[255,246,153]:v>-.61?[255,217,72]:[255,155,34])
}
const rows=Array.from({length:41},()=>Array(41).fill(null))
for(const [g,x,y,z,w,h,d,k] of elements)if(g===2){
 const ix=Math.round(x*4+20),iz=Math.round((z-7)*4+20)
 rows[iz][ix]=k;pixel(90+ix,146+iz,rgb(k))
}
const int=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b}
function chunk(type,bytes){
 const data=Buffer.concat([Buffer.from(type),bytes])
 return Buffer.concat([int(bytes.length),data,int(zlib.crc32(data))])
}
function png(){
 const rows=[]
 for(let i=0;i<256;i++)rows.push(Buffer.from([0]),atlas.subarray(i*1024,(i+1)*1024))
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([int(256),int(256),Buffer.from([8,6,0,0,0])])),chunk('IDAT',zlib.deflateSync(Buffer.concat(rows))),chunk('IEND',Buffer.alloc(0))])
}
write(rp+'textures/entity/mercado.png',png())
// entity_emissive uses TGA alpha as inverse luminance. Keep the other eight
// models on the shaded atlas. The solid surface glows on both sides of the arch.
const header=Buffer.alloc(18),bgra=Buffer.alloc(atlas.length)
header[2]=2;header.writeUInt16LE(256,12);header.writeUInt16LE(256,14)
header[16]=32;header[17]=0x28 // BGRA, eight bits of alpha, top-left origin
for(let i=0;i<atlas.length;i+=4){
 const x=(i>>2)%256,y=i>>10,key=colors[Math.floor(y/20)*12+Math.floor(x/20)]
 const glow=x>=3&&x<51&&y>=146&&y<194?0:
  ['flame','star','hot'].includes(key)?40:['gold','brass','honey'].includes(key)?138:255
 bgra[i]=atlas[i+2];bgra[i+1]=atlas[i+1];bgra[i+2]=atlas[i];bgra[i+3]=glow
}
write(rp+'textures/entity/mercado_retorno.tga',Buffer.concat([header,bgra]))
const fix=x=>Math.round(x*1000)/1000
const specs=[
 ['borde',1,0,0,0],['rosa',2,0,0,7],['gradas',3,0,1,-1],
 ['provisiones',4,0,1.5,-4.25,1],['moneda',5,0,7,-7],
 ['salud',6,-10.6,1.5,-4.25,0],['estilo',7,10.6,1.5,-4.25,2],['retorno',8,17.75,0,-2.05],['faroles',9,0,4,-3]
]
const anchors=[],geos=[]
for(const [name,id,cx,cy,cz,shop]of specs){
 const type='warland:mercado_'+name,geo='geometry.warland.mercado_'+name
 const cubes=[]
 for(const [g,x,y,z,w,h,d,k,a] of elements){
  if((g!==id&&!(id===9&&g===10))||id===2||id===1&&(y<0&&y>=-2.2&&k!=='iron'||y<0&&w>=1||y>=0&&h<=.55&&w===1)||id===3&&w>=5)continue
  const center=[(x-cx)*16,(y-cy)*16,-(z-cz)*16],size=[w*16,h*16,d*16]
  const origin=center.map((v,i)=>fix(v-(i===1?0:size[i]/2)))
  const tex=k==='portal'?[3.5,146.5]:uv(k).map(c=>c+.125),len=k==='portal'?47:15.75
  const face={uv:tex,uv_size:[len,len]},faces={}
  for(const side of ['north','south','west','east','up','down'])faces[side]=face
  const box={origin,size:size.map(fix),uv:faces}
  // Bedrock reflects the model X axis and negates Y rotation. At
  // entity yaw 0 that maps (x,y,z) to (x,y,-z) and angle a to -a.
  if(a){box.pivot=center.map(fix);box.rotation=[0,fix(-a*180/Math.PI),0]}
  cubes.push(box)
 }
 if(id===2)cubes.push({origin:[-82,.36,-82],size:[164,.1,164],uv:{up:{uv:[90,187],uv_size:[41,-41]}}})
 const width=id===9?124:id===1?54:id===3?34:id===5||id===4?23:16
 geos.push({description:{identifier:geo,texture_width:256,texture_height:256,visible_bounds_width:width,visible_bounds_height:id===9?64:28,visible_bounds_offset:[0,id===9?6:0,0]},bones:[{name:'raiz',pivot:[0,0,0],cubes}]})
 const components={'minecraft:type_family':{family:['wl_market_set']},'minecraft:collision_box':{width:shop===undefined?0:2.25,height:shop===undefined?0:2.67},'minecraft:physics':{has_gravity:false,has_collision:false},'minecraft:pushable':{is_pushable:false,is_pushable_by_piston:false},'minecraft:persistent':{},'minecraft:damage_sensor':{triggers:[{cause:'all',deals_damage:'no'}]}}
 if(shop!==undefined)components['minecraft:interact']={interactions:[{on_interact:{event:'warland:visit',target:'self'},interact_text:'action.interact.trade',swing:true}]}
 write(bp+'entities/mercado/'+name+'.json',{format_version:'1.26.0','minecraft:entity':{description:{identifier:type,is_spawnable:false,is_summonable:true},components,...(shop===undefined?{}:{events:{'warland:visit':{}}})}})
 write(rp+'entity/mercado/'+name+'.entity.json',{format_version:'1.10.0','minecraft:client_entity':{description:{identifier:type,materials:{default:id===8?'entity_emissive':'entity_alphatest'},textures:{default:id===8?'textures/entity/mercado_retorno':'textures/entity/mercado'},geometry:{default:geo},render_controllers:['controller.render.wl_mercado']}}})
 anchors.push({type,x:cx,y:cy,z:cz,shop})
}
write(rp+'models/entity/mercado.geo.json',{format_version:'1.12.0','minecraft:geometry':geos})
write(rp+'render_controllers/mercado.json',{format_version:'1.8.0',render_controllers:{'controller.render.wl_mercado':{geometry:'Geometry.default',materials:[{'*':'Material.default'}],textures:['Texture.default']}}})
write(bp+'scripts/market-anchors.js','// Generated from the approved island by tools/build_market.cjs.\nexport const anchors='+JSON.stringify(anchors,null,1)+';\n')
console.log(geos.map(g=>g.description.identifier+' '+g.bones[0].cubes.length))
