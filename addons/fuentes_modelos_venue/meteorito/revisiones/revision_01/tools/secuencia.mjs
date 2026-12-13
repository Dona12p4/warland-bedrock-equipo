// Se ejecuta después de las funciones del motor bb-render instalado por el MCP.
// Mantiene una cámara fija durante la caída y reutiliza una única instancia GPU.
// Renderiza los keyframes reales del .bbmodel. No simula Bedrock ni partículas.
const job = JSON.parse(await readFile(process.argv[2], 'utf8'));
const opts = resolveOptions({
  input: job.model, output: job.output + '/frame_000.png',
  width: job.width, height: job.height, supersample: 1,
  background: '#15151f', toneMapping: 'neutral', textureFilter: 'nearest',
  camera: {view:'three-quarter',orthographic:true,padding:1.16,fit:'sphere'},
  lighting: {preset:'studio',shadows:true,ground:'shadow'},
});
const gpu = await createFrameRenderer({width:opts.width,height:opts.height,supersample:1,toneMapping:opts.toneMapping,exposure:.85,background:opts.background});
const model = await loadModel(opts.input,{textureFilter:'nearest'});
model.warnings.forEach(w=>process.stderr.write(w+'\n'));
const clip = job.clip ? findClip(model.clips,job.clip) : undefined;
const poser = clip ? model.play(clip) : undefined;
const times = Array.from({length:job.frames},(_,i)=>i/job.fps);
const bounds = measureBounds(model.root,poser,times);
const stage = await createStage({model:model.root,bounds,width:opts.width,height:opts.height,azimuth:35,elevation:job.clip?8:18,camera:opts.camera,lighting:opts.lighting,renderer:gpu.renderer});
await mkdir(job.output,{recursive:true});
process.stdout.write(JSON.stringify({bounds:{min:bounds.min,max:bounds.max},frames:job.frames})+'\n');
try {
  for(let i=0;i<job.frames;i++) {
    poser?.pose(times[i]);
    stage.aim(job.clip ? 18 : 35+i*360/job.frames);
    const frame=await gpu.render(stage.scene,stage.camera);
    await writeFile(job.output+'/frame_'+String(i).padStart(3,'0')+'.png',encodePng(frame,opts.width,opts.height));
    if(i%20===0) process.stdout.write(`${i}/${job.frames}\n`);
  }
} finally {stage.dispose();model.dispose();await gpu.dispose();}
