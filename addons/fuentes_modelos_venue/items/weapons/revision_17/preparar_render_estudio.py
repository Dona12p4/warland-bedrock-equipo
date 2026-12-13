from pathlib import Path
root=Path('/tmp/venue-r17-render');root.mkdir(exist_ok=True)
engine=Path('/var/home/TheDarkness6859/.cache/blockbench-mcp-headless/render');link=root/'node_modules'
if not link.exists():link.symlink_to(engine/'node_modules',target_is_directory=True)
code=(engine/'cli.mjs').read_text();code=code[:code.rindex('main().catch')]
code+='''
const input=process.argv[2],output=process.argv[3],elevation=Number(process.argv[4]??8);
const options=resolveOptions({input,output:output+'/placeholder.png',width:640,height:720,supersample:1,textureFilter:'nearest',toneMapping:'neutral',background:'#171c27',camera:{view:'front',elevation,orthographic:true,padding:1.12},lighting:{preset:'studio',shadows:false,ground:'none'}});
const gpu=await createFrameRenderer({width:640,height:720,supersample:1,toneMapping:'neutral',exposure:1,background:'#171c27'});
const model=await loadModel(input,{textureFilter:'nearest'});
const poser=model.play(findClip(model.clips,'animation.warland_venue.scythe.attack_first_person'));
const bounds=measureBounds(model.root,poser,Array.from({length:101},(_,i)=>i/100));
const stage=await createStage({model:model.root,bounds,width:640,height:720,azimuth:0,elevation,camera:options.camera,lighting:options.lighting,renderer:gpu.renderer});
stage.aim(0);
await mkdir(output,{recursive:true});
for(let i=0;i<=168;i++){
 poser.pose(i/168);
 const frame=await gpu.render(stage.scene,stage.camera);
 await writeFile(output+'/'+String(i).padStart(3,'0')+'.png',encodePng(frame,640,720));
 if(i%42===0)process.stdout.write('frame '+i+'/168\\n');
}
stage.dispose();model.dispose();await gpu.dispose();
'''
(root/'render.mjs').write_text(code)
