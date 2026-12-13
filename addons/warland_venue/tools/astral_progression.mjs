// Catálogo declarativo: importarlo no escribe archivos ni registra recetas.
// Integrado mediante tools/assets.mjs; arte R1/R4 aprobado por el usuario.
// Contrato y fuentes oficiales: ../../evidencias/progresion_astral/recetas.md.
const freeze=value=>{
  if(value&&typeof value==='object'){
    for(const child of Object.values(value))freeze(child);
    Object.freeze(value);
  }
  return value;
};

export const ASTRAL_FORMATS=freeze({item:'1.21.80',recipe:'1.20.10'});
const fragment='warland_meteor:fragment';
const branches=[
  {branch:'light',catalyst:'minecraft:echo_shard',es:'Luz',en:'Light'},
  {branch:'dark',catalyst:'minecraft:wither_rose',es:'Oscuridad',en:'Darkness'},
];

export const ASTRAL_CATALOG=freeze(branches.flatMap(({branch,es,en})=>[
  {stage:'raw',name:`raw_${branch}_ingot`,es:`Lingote de ${es} sin refinar`,en:`Unrefined ${en} Ingot`},
  {stage:'refined',name:`${branch}_ingot`,es:`Lingote de ${es} Refinado`,en:`Refined ${en} Ingot`},
].map(item=>({
  name:item.name,branch,stage:item.stage,id:`warland_meteor:${item.name}`,
  filename:`${item.name}.json`,icon:`warland_meteor_${item.name}`,
  texture:`textures/items/warland_meteor_${item.name}`,
  displayName:`item.warland_meteor:${item.name}.name`,
  names:{es_ES:item.es,es_MX:item.es,en_US:item.en},
}))));

export const ASTRAL_ITEMS=freeze(Object.fromEntries(ASTRAL_CATALOG.map(item=>[
  item.filename,{
    format_version:ASTRAL_FORMATS.item,
    'minecraft:item':{
      description:{identifier:item.id,menu_category:{category:'items'}},
      components:{
        'minecraft:icon':item.icon,
        'minecraft:display_name':{value:item.displayName},
        'minecraft:max_stack_size':64,
      },
    },
  },
])));

export const ASTRAL_RECIPES=freeze(Object.fromEntries(branches.flatMap(({branch,catalyst})=>{
  const raw=ASTRAL_CATALOG.find(item=>item.branch===branch&&item.stage==='raw');
  const refined=ASTRAL_CATALOG.find(item=>item.branch===branch&&item.stage==='refined');
  return[
    [raw.filename,{
      format_version:ASTRAL_FORMATS.recipe,
      'minecraft:recipe_shaped':{
        description:{identifier:raw.id},
        tags:['crafting_table'],pattern:['FFF','FCF','FFF'],
        key:{F:{item:fragment},C:{item:catalyst}},
        unlock:[{item:fragment}],result:{item:raw.id,count:1},
      },
    }],
    [`${refined.name}_from_blasting.json`,{
      format_version:ASTRAL_FORMATS.recipe,
      'minecraft:recipe_furnace':{
        description:{identifier:`${refined.id}_from_blasting`},
        tags:['blast_furnace'],input:raw.id,output:refined.id,
      },
    }],
  ];
})));

export const ASTRAL_ATLAS_ENTRIES=freeze(Object.fromEntries(ASTRAL_CATALOG.map(item=>[
  item.icon,{textures:item.texture},
])));

// Fragmentos .lang para añadir a los tres idiomas existentes; no sustituirlos.
export const ASTRAL_TEXTS=freeze(Object.fromEntries(['es_ES','es_MX','en_US'].map(locale=>[
  locale,ASTRAL_CATALOG.map(item=>`${item.displayName}=${item.names[locale]}`).join('\n')+'\n',
])));
