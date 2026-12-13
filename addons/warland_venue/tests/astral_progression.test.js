import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

// Mismo acceso a tools desde tests originales y desde npm test (.test/tests).
const parent=path.resolve(import.meta.dirname,'..');
const root=path.basename(parent)==='.test'?path.dirname(parent):parent;
const {ASTRAL_FORMATS,ASTRAL_CATALOG,ASTRAL_ITEMS,ASTRAL_RECIPES,ASTRAL_ATLAS_ENTRIES,ASTRAL_TEXTS}=
  await import(pathToFileURL(path.join(root,'tools/astral_progression.mjs')));

const FRAGMENT='warland_meteor:fragment';
const BRANCHES=[
  {raw:'warland_meteor:raw_light_ingot',refined:'warland_meteor:light_ingot',catalyst:'minecraft:echo_shard'},
  {raw:'warland_meteor:raw_dark_ingot',refined:'warland_meteor:dark_ingot',catalyst:'minecraft:wither_rose'},
];
const shaped=Object.values(ASTRAL_RECIPES).flatMap(file=>file['minecraft:recipe_shaped']?[file['minecraft:recipe_shaped']]:[]);
const furnaces=Object.values(ASTRAL_RECIPES).flatMap(file=>file['minecraft:recipe_furnace']?[file['minecraft:recipe_furnace']]:[]);

// Oráculos del contrato JSON; no simulan ni validan el motor de Bedrock.
const grid=catalyst=>[
  [FRAGMENT,FRAGMENT,FRAGMENT],[FRAGMENT,catalyst,FRAGMENT],[FRAGMENT,FRAGMENT,FRAGMENT],
];
function shapedResult(station,input){
  return shaped.filter(recipe=>recipe.tags.includes(station)&&input.length===recipe.pattern.length&&
    recipe.pattern.every((row,y)=>input[y]?.length===row.length&&[...row].every((key,x)=>recipe.key[key].item===input[y][x])))
    .map(recipe=>recipe.result);
}
const furnaceResult=(station,input)=>furnaces.filter(recipe=>recipe.tags.includes(station)&&recipe.input===input).map(recipe=>recipe.output);

test('Progresión: cuatro IDs reservados, objetos simples apilables a64 e iconos/textos propios',()=>{
  assert.deepEqual(ASTRAL_CATALOG.map(item=>item.id).sort(),BRANCHES.flatMap(b=>[b.raw,b.refined]).sort());
  assert.equal(Object.keys(ASTRAL_ITEMS).length,4);assert.equal(new Set(ASTRAL_CATALOG.map(i=>i.icon)).size,4);
  assert.deepEqual(ASTRAL_FORMATS,{item:'1.21.80',recipe:'1.20.10'});
  for(const item of ASTRAL_CATALOG){
    const file=ASTRAL_ITEMS[item.filename],definition=file['minecraft:item'];
    assert.equal(file.format_version,'1.21.80');assert.equal(definition.description.identifier,item.id);
    assert.deepEqual(definition.description.menu_category,{category:'items'});
    assert.deepEqual(Object.keys(definition.components).sort(),['minecraft:display_name','minecraft:icon','minecraft:max_stack_size']);
    assert.equal(definition.components['minecraft:max_stack_size'],64);
    assert.equal(definition.components['minecraft:icon'],item.icon);
    assert.equal(definition.components['minecraft:display_name'].value,item.displayName);
    assert.equal(ASTRAL_ATLAS_ENTRIES[item.icon].textures,`textures/items/${item.icon}`);
    for(const locale of ['es_ES','es_MX','en_US']){
      const line=`${item.displayName}=${item.names[locale]}`;
      assert.ok(item.names[locale].length>0);assert.equal(ASTRAL_TEXTS[locale].trimEnd().split('\n').filter(s=>s===line).length,1);
    }
  }
  assert.equal(Object.keys(ASTRAL_ATLAS_ENTRIES).length,4);
  for(const text of Object.values(ASTRAL_TEXTS))assert.equal(text.trimEnd().split('\n').length,4);
});

test('Mesa: ocho fragmentos rodean un único catalizador y entregan un lingote crudo de la rama correcta',()=>{
  assert.equal(shaped.length,2);assert.equal(furnaces.length,2);assert.equal(Object.keys(ASTRAL_RECIPES).length,4);
  const recipeIDs=Object.values(ASTRAL_RECIPES).map(file=>Object.entries(file).find(([key])=>key.startsWith('minecraft:recipe_'))[1].description.identifier);
  assert.equal(new Set(recipeIDs).size,4);assert.ok(recipeIDs.every(id=>id.startsWith('warland_meteor:')));
  for(const branch of BRANCHES){
    const recipe=shaped.find(r=>r.result.item===branch.raw);
    const ingredients=recipe.pattern.flatMap(row=>[...row].map(symbol=>recipe.key[symbol].item));
    assert.equal(ingredients.filter(id=>id===FRAGMENT).length,8);
    assert.equal(ingredients.filter(id=>id===branch.catalyst).length,1);
    assert.equal(recipe.key[recipe.pattern[1][1]].item,branch.catalyst);
    assert.deepEqual(recipe.tags,['crafting_table']);assert.deepEqual(recipe.unlock,[{item:FRAGMENT}]);
    assert.deepEqual(shapedResult('crafting_table',grid(branch.catalyst)),[{item:branch.raw,count:1}]);
  }
});

test('Mesa: patrón incompleto, catalizador cambiado de sitio, material sustituto y cuadrícula 2×2 no producen lingotes',()=>{
  for(const branch of BRANCHES){
    for(let missing=0;missing<9;missing++){
      const input=grid(branch.catalyst);input[Math.floor(missing/3)][missing%3]=undefined;
      assert.deepEqual(shapedResult('crafting_table',input),[]);
    }
    const misplaced=grid(branch.catalyst);[misplaced[0][0],misplaced[1][1]]=[misplaced[1][1],misplaced[0][0]];
    assert.deepEqual(shapedResult('crafting_table',misplaced),[]);
    const substitute=grid(branch.catalyst);substitute[0][0]='minecraft:amethyst_shard';
    assert.deepEqual(shapedResult('crafting_table',substitute),[]);
    assert.deepEqual(shapedResult('crafting_table',grid(branch.catalyst).slice(0,2).map(row=>row.slice(0,2))),[]);
    assert.deepEqual(shapedResult('stonecutter',grid(branch.catalyst)),[]);
  }
  for(const substitute of [FRAGMENT,'minecraft:amethyst_shard','minecraft:nether_star',undefined])
    assert.deepEqual(shapedResult('crafting_table',grid(substitute)),[]);
});

test('Refinado: exclusivo del alto horno, una entrada/salida y sin transformación cruzada o directa del fragmento',()=>{
  for(const branch of BRANCHES){
    const recipe=furnaces.find(r=>r.input===branch.raw);
    assert.deepEqual(recipe.tags,['blast_furnace']);
    assert.equal(recipe.output,branch.refined);assert.equal(typeof recipe.input,'string');assert.equal(typeof recipe.output,'string');
    assert.deepEqual(furnaceResult('blast_furnace',branch.raw),[branch.refined]);
    for(const station of ['furnace','smoker','campfire','soul_campfire','crafting_table'])
      assert.deepEqual(furnaceResult(station,branch.raw),[]);
    assert.deepEqual(furnaceResult('blast_furnace',branch.refined),[]);
  }
  for(const input of [FRAGMENT,'minecraft:echo_shard','minecraft:wither_rose','minecraft:netherite_ingot'])
    assert.deepEqual(furnaceResult('blast_furnace',input),[]);
});

test('Economía: 24 fragmentos permiten 3 lingotes combinados entre ramas; no hay receta inversa ni salida múltiple',()=>{
  for(let light=0;light<=3;light++){
    const dark=3-light;
    const spent=BRANCHES.map((branch,i)=>{
      const recipe=shaped.find(r=>r.result.item===branch.raw),crafts=i===0?light:dark;
      const perCraft=recipe.pattern.flatMap(row=>[...row]).filter(key=>recipe.key[key].item===FRAGMENT).length;
      assert.equal(recipe.result.count,1);return crafts*perCraft;
    }).reduce((a,b)=>a+b,0);
    assert.equal(spent,24);
  }
  assert.ok(shaped.every(r=>BRANCHES.some(b=>b.raw===r.result.item)));
  assert.ok(furnaces.every(r=>BRANCHES.some(b=>b.raw===r.input&&b.refined===r.output)));
});

test('Contrato nativo mínimo: sin tiempo/XP no documentados, herrero, equipo, eventos ni recetas adicionales',()=>{
  for(const file of Object.values(ASTRAL_RECIPES)){
    assert.equal(file.format_version,'1.20.10');assert.equal(Object.keys(file).length,2);
    const recipe=file['minecraft:recipe_furnace'];
    if(recipe)assert.deepEqual(Object.keys(recipe).sort(),['description','input','output','tags']);
  }
  assert.ok(ASTRAL_CATALOG.every(item=>item.name.endsWith('_ingot')));
  assert.throws(()=>{shaped[0].result.count=8;},TypeError);
  assert.throws(()=>{furnaces[0].tags.push('furnace');},TypeError);
  assert.throws(()=>{ASTRAL_ITEMS['light_ingot.json']['minecraft:item'].components['minecraft:max_stack_size']=1;},TypeError);
});
