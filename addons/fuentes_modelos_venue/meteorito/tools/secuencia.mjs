// Se ejecuta después de las funciones del motor bb-render instalado por el MCP.
// Mantiene una cámara fija durante la caída y reutiliza una única instancia GPU.
// Renderiza keyframes del .bbmodel. El modo de partículas es una aproximación visual.
const job = JSON.parse(await readFile(process.argv[2], 'utf8'));
const opts = resolveOptions({
  input: job.model, output: job.output + '/frame_000.png',
  width: job.width, height: job.height, supersample: 1,
  background: '#15151f', toneMapping: 'neutral', textureFilter: 'nearest',
  camera: {view:'three-quarter',orthographic:true,padding:1.08,fit:job.clip?'box':'sphere'},
  lighting: {preset:'studio',shadows:true,ground:job.crater?'none':'shadow'},
});
const gpu = await createFrameRenderer({width:opts.width,height:opts.height,supersample:1,toneMapping:opts.toneMapping,exposure:.85,background:opts.background});
const model = await loadModel(opts.input,{textureFilter:'nearest'});
model.warnings.forEach(w=>process.stderr.write(w+'\n'));
const clip = job.clip ? findClip(model.clips,job.clip) : undefined;
const poser = clip ? model.play(clip) : undefined;
const times = Array.from({length:job.frames},(_,i)=>(job.start??0)+i/job.fps);
const bounds = measureBounds(model.root,poser,times);
const falling=job.clip?.endsWith('.caida');
// Misma cámara para ambas caídas; incluye el alcance del anillo de polvo.
if(falling){bounds.min[0]=Math.min(bounds.min[0],-17);bounds.max[0]=Math.max(bounds.max[0],17);bounds.min[2]=Math.min(bounds.min[2],-17);bounds.max[2]=Math.max(bounds.max[2],17);delete bounds.points;}
if(job.closeup){bounds.min=[-16,-8,-16];bounds.max=[16,18,16];delete bounds.points;}
const stage = await createStage({model:model.root,bounds,width:opts.width,height:opts.height,azimuth:35,elevation:job.crater?28:(falling?8:18),camera:opts.camera,lighting:opts.lighting,renderer:gpu.renderer});
const effects=job.effects?await crearVistaEfectos(stage,job):undefined;
const terrain=job.crater?crearCraterPreview(stage):undefined;
await mkdir(job.output,{recursive:true});
process.stdout.write(JSON.stringify({bounds:{min:bounds.min,max:bounds.max},frames:job.frames})+'\n');
try {
  for(let i=0;i<job.frames;i++) {
    poser?.pose(times[i]);
    stage.aim(job.crater ? 35 : (falling ? 18 : (job.clip?35:35+i*360/job.frames)));
    if(!job.clip){stage.camera.zoom=1.3;stage.camera.updateProjectionMatrix();}
    effects?.update(times[i]);
    terrain?.update(times[i]);
    const frame=await gpu.render(stage.scene,stage.camera);
    await writeFile(job.output+'/frame_'+String(i).padStart(3,'0')+'.png',encodePng(frame,opts.width,opts.height));
    if(i%20===0) process.stdout.write(`${i}/${job.frames}\n`);
  }
} finally {terrain?.dispose();effects?.dispose();stage.dispose();model.dispose();await gpu.dispose();}
