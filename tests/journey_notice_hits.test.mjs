import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const book=JSON.parse(readFileSync(new URL('../packs/resource_packs/WARLAND_Cajero_RP/ui/warland_book.json',import.meta.url)));
const children=q=>Object.assign({},...q.controls);
const dimensions=(pct,ref)=>typeof pct==='number'?pct:parseFloat(pct)*ref/100;
const stage=children(children(book.notice).fit).stage;
const {first,review}=children(stage);
const near=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
const sizes=[[320,180],[320,240],[344,258],[352,288],[384,384],[480,270],[427,190],[640,288],[640,360],[1280,720]];
test('welcome choices stay outside the screen before the reveal on tablets too',()=>{
 const start=book[children(first).choices.offset.split('.')[1]];
 const arrive=book[start.next.split('.')[1]];
 assert.deepEqual(start.from,start.to);
 assert.deepEqual(arrive.from,start.to);
 near(parseFloat(arrive.to[1]),parseFloat(children(review).choices.offset[1]));
 for(const [w,h] of sizes){
  const height=Math.min(h,w*9/16);
  assert.ok((h-height)/2+dimensions(start.from[1],height)>=h,w+'x'+h);
 }
});
test('welcome choices have disjoint targets and preserve every original button image',()=>{
 for(const [w,h] of sizes){
  const width=Math.min(w,h*16/9);
  const targets=book.notice_choice.controls.map((item,i)=>{
   const panel=Object.values(item)[0],button=children(panel).press;
   const boxWidth=dimensions(panel.size[0],width),boxX=dimensions(panel.offset[0],width);
   const hitX=boxX+dimensions(button.offset[0],boxWidth),hitW=dimensions(button.size[0],boxWidth);
   assert(button.button_mappings.every(m=>m.to_button_id==='button.form_button_click'));
   assert.equal(button.sound_name,'random.click');
   assert.equal(button.tts_name,i?'Ajustar primero':'Empezar');
   for(const state of ['rest','over','down']){
    const image=children(button)[state],artW=dimensions(image.size[0],hitW);
    assert.equal(image.anchor_from,'center');assert.equal(image.anchor_to,'center');
    near(artW,181/640*width);
    near(hitX+(hitW-artW)/2+dimensions(image.offset[0],hitW),(i?140:319)/640*width);
   }
   assert(hitW>=boxWidth*.95);return {left:hitX,right:hitX+hitW};
  });
  assert.ok(targets[0].left-targets[1].right>=2,w+'x'+h);
 }
});
