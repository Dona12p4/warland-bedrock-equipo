// Bake per-bone inverse emissive weights for Bedrock's entity_emissive.
// Eye palette is local to the six luminous head cubes. All other RGB stays untouched. Avoid a second actor, viewport overlay or global night vision.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const rp=new URL('../packs/resource_packs/WARLAND_UmbralLoading_RP/',import.meta.url);
const file=new URL('textures/entity/pasado_coloso.tga',rp);
const data=fs.readFileSync(file);
const [model]=JSON.parse(fs.readFileSync(new URL('models/entity/pasado_coloso.geo.json',rp)))['minecraft:geometry'];
const {texture_width:w,texture_height:h}=model.description;
assert(data[2]===2 && data[16]===32 && data[17]===40 && data.readUInt16LE(12)===w && data.readUInt16LE(14)===h);
const weight=new Uint8Array(w*h).fill(255);
for(const {name,cubes=[]} of model.bones){
 if(name==='r4_orb')continue;
 const a=/finger|hand|thumb/.test(name)?122:/forearm/.test(name)?148:/head|jaw|neck/.test(name)?165:
   /cape|skirt|foot|calf/.test(name)?210:184;
 for(const {uv} of cubes)for(const {uv:[u,v],uv_size:[du,dv]} of Object.values(uv)){
  assert(du>=0 && dv>=0 && u>=0 && v>=0 && u+du<=w && v+dv<=h);
  for(let y=v;y<v+dv;y++)for(let x=u;x<u+du;x++){
   const i=y*w+x;
   weight[i]=Math.min(weight[i],a);
  }
 }
}
// Palette parameters for the native material. Rebuild from either the original
// palette or the finished one. The violet spell shares the same emissive alpha.
const palette=new Map([[0x6bbee9,0x99000b],[0xf5fbff,0xf00812]]);
const eyesUV=new Set(),parts=[0,0];
for(const c of model.bones.find(b=>b.name==='head').cubes){
 const [x,y,z]=c.origin;
 if(Math.abs(x)<1.7||Math.abs(x)>2.85||y<121.65||y>121.91||z< -12.02||z> -11.89)continue;
 const core=z< -12,source=core?0xf5fbff:0x6bbee9;
 parts[Number(x>0)]++;
 for(const {uv:[u,v],uv_size:[du,dv]} of Object.values(c.uv)){
  for(let j=v;j<v+dv;j++)for(let i=u;i<u+du;i++){
   const index=j*w+i,off=18+4*index;
   assert([source,palette.get(source)].includes(data.readUInt32LE(off)));
   eyesUV.add(index);
  }
 }
}
assert.deepEqual(parts,[3,3]);assert.equal(eyesUV.size,120);
let eyes=0,changed=0,recolored=0;
const stats={};
for(let i=0;i<w*h;i++){
 const offset=18+i*4,alpha=offset+3,a=weight[i];
 if(eyesUV.has(i)){
  const rgb=data.readUInt32LE(offset);
  if(palette.has(rgb)){data.writeUIntLE(palette.get(rgb),offset,3);recolored++}
  eyes++;continue;
 }
 if(!data[alpha])continue;
 if(a===255)continue;
 const sum=stats[a]??={n:0,rgb:0};
 sum.n++;sum.rgb+=(data[offset]+data[offset+1]+data[offset+2])/3;
 if(data[alpha]!==a){data[alpha]=a;changed++}
}
assert(eyes>0 && stats[122].n>1000);
console.log(JSON.stringify({eyes,recolored,changed,levels:Object.entries(stats).map(([alpha,{n,rgb}])=>[alpha,n,Math.round(rgb/n)])}));
if(process.argv.includes('--write'))fs.writeFileSync(file,data);
else assert.equal(changed+recolored,0);
