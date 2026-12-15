// node tools/guide_export.cjs <destination> after python tools/catalog.py
// One offline reader with only the player-facing content. Models decompress on demand.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {groups,rows,extras,diagrams}=require('./guide_data.cjs');
const out=process.argv[2],root=path.resolve(__dirname,'..');
if(!out)throw Error('Indica una carpeta de destino.');
const str=name=>fs.readFileSync(path.join(root,name),'utf8');
const data=JSON.parse(str('catalogo/data.js').split(/^[^=]+=/)[1].trim().slice(0,-1));
const packs=fs.readdirSync(path.join(root,'packs/resource_packs'));
const imgs={},models={},labels={},recipes={};
function img(pathname){
 if(imgs[pathname])return pathname;
 let found=packs.map(p=>path.join(root,'packs/resource_packs',p,pathname+'.png')).find(f=>fs.existsSync(f));
 assert(found,pathname);imgs[pathname]='data:image/png;base64,'+fs.readFileSync(found).toString('base64');return pathname;
}
function nativeIcon(id){
 const key=data.entries.find(e=>e.id===id&&e.category==='items')?.image;
 if(key){const res=key.replace(/^packs\/resource_packs\/[^/]+\//,'').replace(/\.png$/,'');if(key.endsWith('.png'))return img(res)}
}
const partNames={
 amethyst_shard:'Fragmento de amatista',blaze_powder:'Polvo de blaze',blue_dye:'Tinte azul',bone:'Hueso',book:'Libro',compass:'Brújula',copper_ingot:'Lingote de cobre',echo_shard:'Fragmento de eco',ender_pearl:'Perla de Ender',feather:'Pluma',glass_bottle:'Frasco',glowstone_dust:'Polvo de piedra luminosa',gold_ingot:'Lingote de oro',golden_carrot:'Zanahoria dorada',green_dye:'Tinte verde',gunpowder:'Pólvora',iron_ingot:'Lingote de hierro',paper:'Papel',phantom_membrane:'Membrana de fantasma',red_dye:'Tinte rojo',redstone:'Polvo de redstone',sculk_sensor:'Sensor de sculk',sculk_shrieker:'Chillador de sculk',string:'Hilo',wither_rose:'Rosa de Wither',
 brasa_en_bruto:'Brasa en bruto',claridad_umbral_i:'Claridad I',geoda_eco:'Geoda de Eco',opalo_corona:'Ópalo de Corona',centipede_fragment:'Fragmento quitinoso',colossus_fragment:'Fragmento lítico',fragment:'Fragmento astral',raw_dark_ingot:'Lingote de Oscuridad sin refinar',raw_light_ingot:'Lingote de Luz sin refinar',raw_resonant_geode_alloy:'Mezcla de geoda',raw_tempered_chitin_alloy:'Mezcla de quitina',zephyr_feather:'Pluma del Céfiro',zephyr_panel:'Paño del Céfiro',molt_claw:'Pinza de muda'
};
function label(id){
 if(!labels[id]){const title=partNames[id.split(':')[1]];assert(title,id);labels[id]={title,icon:nativeIcon(id)}}
 return id;
}
for(const e of data.entries.filter(e=>e.category==='recipes')){
 const r=e.details,product=r.result?.item??r.output;
 const slots=r.pattern?r.pattern.flatMap(line=>[...line.padEnd(3)].map(key=>key===' '?null:label(r.key[key].item))):r.ingredients?r.ingredients.flatMap(a=>Array(a.count||1).fill(label(a.item))):[label(r.input)];
 assert(!recipes[product],product);
 recipes[product]={slots,type:r.pattern?'Mesa de trabajo':r.ingredients?'Sin orden fijo':r.tags.includes('furnace')?'Horno o alto horno':'Alto horno',input:r.input};
}
const locations=['Sabana','Desierto','Playa','Picos escarpados','Selva','Oleadas I, II y IV','Oleadas I y II','Oleada II','Oleada III','Oleada III','Oleada IV','Raicero Resonante','El Umbral','Hondonada Silente','Mundo normal','Sepulcro de Niebla','El Umbral','El Pasado','Imitación','Bosque distorsionado','Sepulcro de Niebla','Cuenca de Ceniza','Reservado','Hondonada Silente','Reservado'];
const interactions=['colossus_fragment','centipede_fragment','molt_claw','zephyr_feather','primordial_totem'];
const gear=['resonant_geode_ingot','tempered_chitin_ingot','molt_hook','zephyr_panel','primordial_totem'];
const clips=['walk','marcha','marcha','planeo','marcha','strike','release','cast','strike','strike','guardia','listen','walk','walk','attack','glide','search','idle','inspect'];
const seen=new Set();let mob=0;
for(const row of [...rows,...extras]){
 const {id,icon,chapter}=row;img(icon);if(recipes[id]){
  const r=recipes[id];row.steps=[];
  if(r.input&&recipes[r.input]){row.steps.push(recipes[r.input]);seen.add(r.input)}
  row.steps.push(r);seen.add(id);
 }
 if(chapter===1){
  row.motion=img(icon.replace('/mob_','/motion_'));
  row.place=locations[mob];row.family=mob<5?'Colosos errantes':mob<11?'Grietas del Vacío':mob>=19||mob===12?'Creepers':'Otros encuentros';
  if(mob<5){
   const part=data.entries.find(e=>e.category==='items'&&e.id.endsWith(':'+interactions[mob]));
   row.reward={title:partNames[interactions[mob]]||'Tótem del Rugido Primordial',icon:nativeIcon(part.id),link:rows.find(x=>x.id.endsWith(':'+gear[mob])).id};
  }else if(mob<11)row.related='event_rift';
  const src=data.models[id];assert(src,id);
  const js=str('catalogo/'+src.asset);
  const raw=JSON.parse(js.slice(js.indexOf(']=')+2).trim().replace(/;$/,''));
  let texture=data.images[raw.texture];
  if(texture&&!texture.startsWith('data:'))texture='data:image/png;base64,'+fs.readFileSync(path.join(root,'catalogo',texture)).toString('base64');
  assert(texture,'Texture '+id);raw.inline=texture;
  const clip=Object.keys(raw.clips).find(k=>k.endsWith('.'+clips[mob]));
  // Other clips, including runtime-only Molang, remain available in the full Atlas.
  raw.clips=clip?{[clip]:raw.clips[clip]}:{};
  models[id]=zlib.gzipSync(JSON.stringify(raw)).toString('base64');
  mob++;
 }
 const setId=/^warland:(?:botas_raiz|coraza_(?:brasa|eco|corona))$/.test(id)?id.split('_').at(-1):null;
 if(setId){
  row.material='warland:'+({raiz:'ambar_ancestral',brasa:'lingote_brasa',eco:'prisma_eco',corona:'sello_corona'}[setId]);
  const hat={raiz:'capucha',brasa:'casco',eco:'yelmo',corona:'diadema'}[setId];
  row.suit=[hat,'coraza','grebas','botas'].map((s,i)=>({icon:img('textures/items/'+s+'_'+setId),name:['Casco','Peto','Grebas','Botas'][i],cost:[1,2,2,1][i]}));
 }
 if(chapter===5&&id.endsWith('_chestplate')){
  row.material=row.links.find(id=>id.startsWith('warland_meteor:')&&id.endsWith('_ingot'));
  row.suit=['helmet','chestplate','leggings','boots'].map((s,i)=>({icon:nativeIcon(id.replace(/chestplate$/,s)),name:['Casco','Peto','Grebas','Botas'][i],cost:[2,3,2,1][i]}));
 }
 if(chapter===6){
  if(id==='warland:soccer_ball')row.variants=['classic','retro','neon'].map(x=>img('textures/items/soccer_ball_'+x));
  if(id==='warland:frisbee')row.variants=['blue','white','red','gold'].map(x=>img('textures/items/frisbee_'+x));
 }
}
assert.equal(seen.size,Object.keys(recipes).length);
const all=[...rows,...extras],ids=new Set(all.map(row=>row.id));
assert.equal(ids.size,all.length);
for(const row of all){
 assert(!row.id.startsWith('minecraft:')&&row.runs.map(run=>run[0]).join('')===row.body,row.id);
 for(const id of row.links)assert(ids.has(id)&&id!==row.id,id);
 if(row.guard)row.date=rows.find(r=>r.id===row.guard)?.date;
 if(row.suit)assert(row.material,row.id);
}
for(const id of Object.keys(labels))assert(id.startsWith('minecraft:')||ids.has(id),id);
const ui=JSON.parse(str('packs/resource_packs/WARLAND_Cajero_RP/ui/warland_book.json'));
const layout=Object.fromEntries(ui.diagram_entry.controls.map(c=>{
 const [key,el]=Object.entries(c)[0];
 const icon=el.controls.at(-1).icon;
 return [key,{xy:el.offset,wh:el.size,pad:icon.offset,icon:icon.size}];
}));
const diagramBase='textures/ui/bitacora/';
for(const k of ['logo','back','close','button_rest'])img(diagramBase+k);
for(const d of Object.values(diagrams)){
 d.sheet=img(diagramBase+'diagram/'+d.type+(d.count>1?d.count:''));
 for(const cell of d.cells){
  if(cell.id?.startsWith('minecraft:'))assert.equal(cell.view,'fixed',cell.id);
  if(cell.view==='build')assert(diagrams[cell.id],cell.id);
  if(!cell.icon.startsWith('textures/items/')&&!cell.icon.startsWith('textures/blocks/')||packs.some(p=>fs.existsSync(path.join(root,'packs/resource_packs',p,cell.icon+'.png'))))img(cell.icon);
 }
}
const dataset={groups,rows:all,diagrams,layout,imgs,models,labels,nRecipes:seen.size};
const html=str('tools/guide_reader.html').replace('/*DATA*/',()=>JSON.stringify(dataset).replaceAll('<','\\u003c')).replace('/*DIAGRAMS*/',()=>str('tools/diagram_reader.js')).replace('/*ENGINE*/',()=>str('catalogo/viewer.js').replaceAll('</script','<\\/script')).replace('<!--THREE-->',()=>'<!--'+str('catalogo/THREE-LICENSE.txt')+'-->');
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'Guia.html'),html);
console.log({cards:all.length,links:all.reduce((n,r)=>n+r.links.length,0),mobs:mob,recipes:seen.size,pictures:Object.keys(imgs).length,bytes:Buffer.byteLength(html)});
