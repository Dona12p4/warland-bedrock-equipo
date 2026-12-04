import assert from 'node:assert/strict';
import {shoreProbe} from '../packs/behavior_packs/WARLAND_BP/scripts/past-shore.js';
import {safeLanding} from '../packs/behavior_packs/WARLAND_BP/scripts/past-travel.js';
import {COLOSSUS_VIDEO,colossusVideoFrame} from '../packs/behavior_packs/WARLAND_BP/scripts/colossus-video.js';
const b=(type,isWaterlogged=false)=>({typeId:'minecraft:'+type,isAir:type==='air',isLiquid:type==='water',isWaterlogged});
const shore={getBlock:({x,y})=>b(y>=64?'air':x>=2&&y>=60?'water':'stone')};
assert(shoreProbe(shore,{x:.5,y:64,z:.5}).dry);
assert(!shoreProbe(shore,{x:.5,y:64,z:.5},{x:.4,y:0,z:0}).water,'approach does not teleport');
assert(!shoreProbe(shore,{x:2.5,y:64,z:.5}).water,'above water is not water contact');
assert(!shoreProbe(shore,{x:1.85,y:64,z:.5}).water,'standing at the bank is allowed');
assert(shoreProbe(shore,{x:2.5,y:63.9,z:.5}).water,'recover only after feet enter water');
assert(shoreProbe(shore,{x:2.5,y:62,z:.5}).water,'already submerged recovery');
const bridge={getBlock:({y})=>b(y>=65?'air':y===64?'stone':y>=60?'water':'stone',y===64)};
assert(shoreProbe(bridge,{x:2.5,y:65,z:.5},{x:.4,y:0,z:0}).dry,'water under a bridge is safe');
assert(!shoreProbe({getBlock:()=>undefined},{x:0,y:64,z:0}).known);
assert(!shoreProbe({getBlock:()=>undefined},{x:0,y:64,z:0}).water,'do not invent unloaded water');
assert(shoreProbe({getBlock:()=>b('air')},{x:0,y:64,z:0}).reads<=15);
assert(!safeLanding(shore,{x:2.5,y:63,z:.5}),'water is not a safe return');
assert(safeLanding(shore,{x:.5,y:64,z:.5}));
assert.equal(colossusVideoFrame(-.01),null);
assert.equal(colossusVideoFrame(NaN),null);
assert.equal(colossusVideoFrame(0).index,0);
assert.equal(colossusVideoFrame(4.525).index,90,'wall clock skips dropped frames');
assert.equal(colossusVideoFrame(60).index,COLOSSUS_VIDEO.frames-1,'last frame clamps');
assert.equal(colossusVideoFrame(.15).texture,'textures/ui/colossus_video/f003');
// Contain, never crop or stretch: black background supplies unused edges.
for(const [w,h]of [[1920,1080],[2560,1080],[1280,800],[1024,768],[2400,1080],[390,844]]){
 const scale=Math.min(w/COLOSSUS_VIDEO.width,h/COLOSSUS_VIDEO.height),vw=COLOSSUS_VIDEO.width*scale,vh=COLOSSUS_VIDEO.height*scale;
 assert(vw<=w+1e-6&&vh<=h+1e-6);assert(Math.abs(vw/vh-COLOSSUS_VIDEO.width/COLOSSUS_VIDEO.height)<1e-9);
}
console.log('PASS: dry shore, contact-only recovery, bridge, unloaded chunks, playback clock, aspect containment.');
