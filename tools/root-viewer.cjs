// NODE_PATH points to the local renderer with three@0.180 and esbuild.
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild');
const out=path.resolve(process.argv[2]||'.local/viewer');
fs.mkdirSync(out,{recursive:true});
const packs=process.argv[3]?path.resolve(process.argv[3],'WARLAND_RP'):path.resolve('packs/resource_packs/WARLAND_Lobby_RP');
const png=p=>'data:image/png;base64,'+fs.readFileSync(path.join(packs,'textures',p+'.png')).toString('base64');
const geo=(dir,k)=>JSON.parse(fs.readFileSync(path.join(packs,'models',dir,k+'.geo.json')) )['minecraft:geometry'][0];
const assets={models:{},textures:{},icons:{}};
for(const k of ['capucha_raiz','coraza_raiz','grebas_raiz','botas_raiz']){
 assets.models[k]=geo('entity',k);assets.icons[k]=png('items/'+k);
}
assets.icons.ambar=png('items/ambar_ancestral');
for(const k of ['ambar_colgante','trenza_viva','barba_de_raiz','brote_de_cuna'])assets.models[k]=geo('blocks',k);
for(const k of ['moss','gold','shale','bark','wood','bud','fire'])assets.textures[k]=png('blocks/raiz/'+k);
assets.textures.armor=png('models/armor/raiz');
const js=esbuild.buildSync({entryPoints:[path.resolve('tools/root-scene.js')],nodePaths:process.env.NODE_PATH.split(path.delimiter),write:false,bundle:true,minify:true,format:'iife',target:'es2021',define:{ASSETS:JSON.stringify(assets)}}).outputFiles[0].text;
const html=fs.readFileSync('tools/root-viewer.html','utf8').replace('/*INJECT*/',()=>js.replaceAll('</script','<\\/script'));
fs.writeFileSync(path.join(out,'Raices.html'),html);fs.copyFileSync(path.join(path.dirname(require.resolve('three')),'../LICENSE'),path.join(out,'THREE-LICENSE.txt'));
