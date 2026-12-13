// Altura del punto más bajo de la malla animada, en bloques.
import {Box3 as GorillaBounds} from 'three/webgpu';
const [assetFile]=process.argv.slice(2);
const shifts={};
for(const clipName of ['reposo','marcha','manotazo','carga','salto']){
 const model=await loadModel(assetFile,{textureFilter:'nearest'});
 const clip=findClip(model.clips,'animation.warland_venue.gorila.'+clipName);
 const poser=model.play(clip), samples=[];
 for(let i=0;i<=Math.round(clip.duration*30);i++){
   poser.pose(i/30);
   model.root.updateMatrixWorld(true);
   samples.push(new GorillaBounds().setFromObject(model.root,true).min.y);
 }
 shifts[clipName]=samples;
 model.dispose();
}
console.log(JSON.stringify(shifts));
