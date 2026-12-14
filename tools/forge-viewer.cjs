// NODE_PATH: three r180, esbuild. Generate the offline studio from the compiled pack.
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild');
const out=path.resolve(process.argv[2]||'.local/studio'), rp=path.resolve(process.argv[3],'WARLAND_RP');
fs.mkdirSync(out,{recursive:true});
const png=p=>'data:image/png;base64,'+fs.readFileSync(path.join(rp,'textures',p+'.png')).toString('base64');
const assets=[
 ['brasa','casco','brasa_en_bruto','lingote_brasa','Lingote de Brasa','Hierro de Brasa en bruto','Fúndelo en un horno o alto horno.','Nether · Y 15 a 96','#ff985a'],
 ['eco','yelmo','geoda_eco','prisma_eco','Prisma de Eco','Geoda de Eco','Combínala con un fragmento de amatista.','Hondonada Silente','#53eee2'],
 ['corona','diadema','opalo_corona','sello_corona','Sello de Corona','Ópalo de Corona','Combínalo con dos lingotes de oro.','Bóveda de Nácar','#d2a3ff']
].map(([id,helm,raw,mat,unit,ore,desc,band,tint])=>({
 id,unit,ore,desc,band,tint,where:({brasa:'Netherrack del Nether · Y 15 a 96',eco:'Suelo de la Hondonada Silente, en el Umbral',corona:'Bóveda de Nácar, tras el Jardín de Esporas en las cuevas del Vacío'})[id],block:png('blocks/veta_'+id),ingot:png('items/'+mat),raw:png('items/'+raw),tex:png('models/armor/'+id),
 parts:[helm,'coraza','grebas','botas'].map((part,i)=>{
  const k=part+'_'+id;
  return {part,icon:png('items/'+k),cost:[1,2,2,1][i],model:JSON.parse(fs.readFileSync(path.join(rp,'models/entity/'+k+'.geo.json')))['minecraft:geometry'][0]};
 })
}));
const js=esbuild.buildSync({entryPoints:[path.resolve('tools/forge-scene.js')],nodePaths:process.env.NODE_PATH.split(path.delimiter),write:false,bundle:true,minify:true,format:'iife',define:{ASSETS:JSON.stringify(assets)}}).outputFiles[0].text;
const html=fs.readFileSync('tools/forge-studio.html','utf8').replace('/*INJECT*/',()=>js.replaceAll('</script','<\\/script'));
fs.writeFileSync(path.join(out,'Armaduras.html'),html.replace('/*LICENSE*/',()=>fs.readFileSync(path.join(path.dirname(require.resolve('three')),'../LICENSE'),'utf8')));
