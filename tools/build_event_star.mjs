// Genera el atlas de glifos, planos y controladores de la estrella de WARLAND.
// node tools/build_event_star.mjs
import {writeFileSync, mkdirSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {deflateSync, crc32} from 'node:zlib';

const rp = fileURLToPath(new URL('../packs/resource_packs/WARLAND_Venue_RP/',import.meta.url));
function save(relative, value) {
    const path=resolve(rp,relative);
    mkdirSync(dirname(path),{recursive:true});
    writeFileSync(path,Buffer.isBuffer(value) ? value : JSON.stringify(value,null,2)+'\n');
}
const row=256*4+1, atlas=Buffer.alloc(16*row);
function px(index,x,y,color) {
    const i=y*row+1+4*(index*16+x);
    if(x>=0 && x<16 && y>=0 && y<16) atlas.writeUInt32BE(parseInt(color+'ff',16),i);
}
function sprite(slot,points) {
    for(const [x,y] of points) for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++)
        px(slot,x+i,y+j,'221d33');
    for(const [x,y,c] of points) px(slot,x,y,c);
}
const glyphs=['75557','26227','71747','71717','55711','74717','74757','71111','75757','75717'];
for(const [d,shape] of glyphs.entries()) {
    const points=[];
    for(let y=0;y<5;y++) for(let x=0;x<3;x++) if(Number(shape[y])&(4>>x))
        for(let j=0;j<2;j++) for(let i=0;i<2;i++) points.push([5+x*2+i,3+y*2+j,'fff9df']);
    sprite(d,points);
}
// Meteorito, fisura, herrero y coloso. Cuatro puntas, sin fondo ni guía transversal.
const colors=[['e47a1d','ffd066'],['8b58ee','e4a9ff'],['c5664b','ffb695'],['088a9a','53f6eb']];
for (const [i,[border,light]] of colors.entries()) {
    const points=[];
    for(let x=0;x<16;x++) for(let y=0;y<16;y++) {
        const dx=Math.abs(x-7.5),dy=Math.abs(y-7.5);
        const l=Math.max(dx,dy), w=Math.min(dx,dy);
        if (l+w*2>7.5) continue;
        points.push([x,y,l+w*2<=3.5?'fffdf3':l+w*2<=5.5?light:border]);
    }
    sprite(10+i,points);
}
function word(n){const buf=Buffer.alloc(4);buf.writeUInt32BE(n);return buf}
function chunk(name,data){
    const body=Buffer.concat([Buffer.from(name),data]);
    return Buffer.concat([word(data.length),body,word(crc32(body))]);
}
save('textures/warland_venue/event_star.png',Buffer.concat([
    Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([word(256),word(16),Buffer.from([8,6,0,0,0])])),
    chunk('IDAT',deflateSync(atlas)),chunk('IEND',Buffer.alloc(0))
]));
const digits=Array.from({length:8},(_,i)=>i);
const plane=(name,parent,x,y,w)=>({name,parent,pivot:[0,0,0],cubes:[{
    origin:[x-w/2,y-w/2,0],size:[w,w,0],uv:{north:{uv:[0,0],uv_size:[16,16]}}
}]});
save('models/entity/event_star.geo.json',{format_version:'1.12.0','minecraft:geometry':[{
    description:{identifier:'geometry.warland_venue.event_star',texture_width:16,texture_height:16,
        visible_bounds_width:64,visible_bounds_height:64,visible_bounds_offset:[0,0,0]},
    bones:[{name:'pivot',pivot:[0,0,0]},plane('star','pivot',0,0,16),
        {name:'digits',parent:'pivot',pivot:[0,0,0]},
        ...digits.map(i=>plane('d'+i,'digits',-6*i,-14,12))]
}]});
// Compensación relativa a cámara de Advanced Waypoints (Endermen76428).
// Una unidad delante del ojo. La posición del ancla en el servidor se mantiene fija.
save('animations/event_star.animation.json',{format_version:'1.8.0',animations:{
    'animation.warland_venue.event_star':{loop:true,bones:{
        pivot:{position:['16*(v.dx*v.inv-v.rx)','16*(v.dy*v.inv-v.ry)','-16*(v.dz*v.inv+v.rz)'],
            rotation:['v.pitch','v.yaw',0],scale:'v.detail ? 0.038 : 0.029'},
        digits:{position:['3*(v.digits-1)',0,0],scale:'v.detail'}
    }}
}});
const controllers={};
function layer(bone,index) {
    controllers['controller.render.warland_venue.'+bone]={
        ignore_lighting:true,geometry:'Geometry.default',materials:[{'*':'Material.default'}],
        textures:['Texture.default'],uv_anim:{scale:[0.0625,1],offset:['('+index+')/16',0]},
        part_visibility:[{'*':false},{[bone]:true}]
    };
}
layer('star','9+v.style');
for(const i of digits) layer('d'+i,'math.mod(math.floor(v.blocks/'+10**i+'),10)');
save('render_controllers/event_star.render.json',{format_version:'1.8.0',render_controllers:controllers});
