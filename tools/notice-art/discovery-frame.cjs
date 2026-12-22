// Native 154x34 HUD frame. Reuse the same sprite in every discovery card.
const path=require('node:path'),fs=require('node:fs');
const canvas=require('@napi-rs/canvas').createCanvas(154,34),c=canvas.getContext('2d');
function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
for(const [d,ink] of ['#08090c','#616268','#202127'].entries()){
 box(2+d,d,150-2*d,34-2*d,ink);box(d,2+d,154-2*d,30-2*d,ink);
}
box(4,4,26,26,'#4e4d53');box(4,4,26,25,'#0b0c10');box(5,5,24,24,'#16171a');
box(34,16,111,1,'#37353a');
fs.writeFileSync(path.resolve(__dirname,'../../packs/resource_packs/WARLAND_UmbralLoading_RP/textures/ui/warland_personal/discovery.png'),canvas.toBuffer('image/png'));
