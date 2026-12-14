import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root=new URL('../packs/behavior_packs/WARLAND_BP/scripts/',import.meta.url);
const text=fs.readFileSync(new URL('past-passages-policy.js',root),'utf8');
const {LAND,contact,sector}=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));
test('No landing goes back through a portal and the route does not overlap the city or market',()=>{
 for(const [label,at]of Object.entries(LAND)){
  assert.equal(contact(at),undefined,label);
  const area=['intact','ruins'].includes(label)?undefined:label==='west'?'b':label.startsWith('back')?'ice':label;
  assert.equal(sector(at),area,label);
 }
 for(const x of [212,1236])assert.equal(contact({x:x+.5,y:63,z:-781.5}).to,'ice');
 for(const x of [250,1274,4104])assert.equal(sector({x,y:64,z:-782}),undefined);
});
test('The station with the sign can be bypassed without leaving the tunnel',()=>{
 for(const [x0,z0,x1,z1]of [[28,-96,-135,-96],[-135,-96,-135,-31],[-135,-31,-255,-31],[-255,-31,-255,-34],[-255,-34,-265,-34],[-265,-34,-265,-31],[-265,-31,-349,-31],[-135,-96,-135,-221]]){
  const dx=x1-x0,dz=z1-z0,steps=4*(Math.abs(dx)+Math.abs(dz));
  for(let i=0;i<=steps;i++){
   const at={x:x0+.5+dx*i/steps,y:115,z:z0+.5+dz*i/steps};
   assert.equal(sector(at),'ice');
   assert.equal(contact(at),undefined);
  }
 }
 for(const [x,z]of [[-112,-125],[-110,-123],[-135,-66],[-135,-31]]){
  assert.equal(contact({x:x+.5,y:115,z:z+.5}),undefined);
 }
});
test('Both base perimeters cover the requested landmarks and stop in every direction',()=>{
 for(const [x,y,z,label]of [[-2832,65,-260,'b'],[-2832,126,-212,'b'],[-1314,-38,-1768,'d']]){
  assert.equal(sector({x,y,z}),label);
 }
 for(const [x,z,r,label] of [[-2007,-263,828,'b'],[-1055,-1771,291,'d']]){
  for(let angle=0;angle<360;angle++){
   const a=angle*Math.PI/180;
   const at=length=>({x:x+length*Math.cos(a),y:80,z:z+length*Math.sin(a)});
   assert.equal(sector(at(r-.1)),label);
   assert.equal(sector(at(r+.1)),undefined);
  }
 }
});
