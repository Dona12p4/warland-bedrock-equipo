/** Contrato puro: solo se transforma una pieza; los materiales conservan su metadata al reducir cantidad. */
const geodeIngot='warland_meteor:resonant_geode_ingot';
const chitinIngot='warland_meteor:tempered_chitin_ingot';
function netheriteUpgrade(base:string,materialId:string,output:string,count:number,label:string){
  return {baseId:'minecraft:netherite_'+base,materialId,outputId:'warland_meteor:'+output,count,label};
}
export const FORGE_RECIPES = {
  bow: {baseId:'minecraft:bow',materialId:'warland_meteor:light_ingot',outputId:'warland_meteor:horizon_bow',count:1,label:'Arco de Horizonte'},
  spear: {baseId:'minecraft:netherite_spear',materialId:'warland_meteor:light_ingot',outputId:'warland_meteor:astral_spear',count:1,label:'Lanza Astral'},
  scythe: {baseId:'minecraft:netherite_axe',materialId:'warland_meteor:dark_ingot',outputId:'warland_meteor:void_scythe',count:3,label:'Guadaña del Vacío'},
  astral_light_helmet: netheriteUpgrade('helmet','warland_meteor:light_ingot','astral_light_helmet',2,'Casco de Luz'),
  astral_light_chestplate: netheriteUpgrade('chestplate','warland_meteor:light_ingot','astral_light_chestplate',3,'Peto de Luz'),
  astral_light_leggings: netheriteUpgrade('leggings','warland_meteor:light_ingot','astral_light_leggings',2,'Pantalones de Luz'),
  astral_light_boots: netheriteUpgrade('boots','warland_meteor:light_ingot','astral_light_boots',1,'Botas de Luz'),
  astral_dark_helmet: netheriteUpgrade('helmet','warland_meteor:dark_ingot','astral_dark_helmet',2,'Casco de la Oscuridad'),
  astral_dark_chestplate: netheriteUpgrade('chestplate','warland_meteor:dark_ingot','astral_dark_chestplate',3,'Peto de la Oscuridad'),
  astral_dark_leggings: netheriteUpgrade('leggings','warland_meteor:dark_ingot','astral_dark_leggings',2,'Pantalones de la Oscuridad'),
  astral_dark_boots: netheriteUpgrade('boots','warland_meteor:dark_ingot','astral_dark_boots',1,'Botas de la Oscuridad'),
  geode_helmet: netheriteUpgrade('helmet',geodeIngot,'geode_helmet',2,'Casco Sísmico de Geoda'),
  geode_chestplate: netheriteUpgrade('chestplate',geodeIngot,'geode_chestplate',3,'Peto Sísmico de Geoda'),
  geode_leggings: netheriteUpgrade('leggings',geodeIngot,'geode_leggings',2,'Pantalones Sísmicos de Geoda'),
  geode_boots: netheriteUpgrade('boots',geodeIngot,'geode_boots',1,'Botas Sísmicas de Geoda'),
  chitin_helmet: netheriteUpgrade('helmet',chitinIngot,'chitin_helmet',2,'Casco del Ciempiés'),
  chitin_chestplate: netheriteUpgrade('chestplate',chitinIngot,'chitin_chestplate',3,'Peto del Ciempiés'),
  chitin_leggings: netheriteUpgrade('leggings',chitinIngot,'chitin_leggings',2,'Pantalones del Ciempiés'),
  chitin_boots: netheriteUpgrade('boots',chitinIngot,'chitin_boots',1,'Botas del Ciempiés'),
  telluric_hammer: netheriteUpgrade('axe',geodeIngot,'telluric_hammer',3,'Martillo Telúrico'),
} as const;
export type ConversionRecipeId=keyof typeof FORGE_RECIPES;
export const DAGGERS_FORGE_RECIPE={
  outputId:'warland_meteor:shadow_daggers',label:'Dagas de Sombra',
  ingredients:[{typeId:'minecraft:stick',count:2},{typeId:'warland_meteor:dark_ingot',count:2}],
} as const;
export const ASSEMBLY_RECIPES={
  daggers:DAGGERS_FORGE_RECIPE,
  chitin_staff:{
    outputId:'warland_meteor:chitin_staff',label:'Báculo de Quitina',
    ingredients:[{typeId:'minecraft:blaze_rod',count:2},{typeId:chitinIngot,count:2}],
  },
} as const;
export type AssemblyId=keyof typeof ASSEMBLY_RECIPES;
export type RecipeId=ConversionRecipeId|AssemblyId;
export const isAssembly=(id:string):id is AssemblyId=>Object.hasOwn(ASSEMBLY_RECIPES,id);
export type ForgeItem={typeId:string;amount:number;metadata:Record<string,unknown>};
export type SlotChange={slot:number;before:ForgeItem|null;after:ForgeItem|null};
export type ForgePlan={recipe:RecipeId;baseSlot:number;changes:SlotChange[]};
export class ForgeError extends Error {constructor(public readonly code:'materials'|'changed'|'incompatible'|'metadata'|'pending'){super(code);}}
export function canonical(value:unknown):string {
  if(value===null||typeof value!=='object')return JSON.stringify(value)??'null';
  if(Array.isArray(value))return `[${value.map(canonical).join(',')}]`;
  const v=value as Record<string,unknown>;
  return `{${Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>`${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
}
export const sameItem=(a:ForgeItem|null,b:ForgeItem|null):boolean=>canonical(a)===canonical(b);
export function proportionalDamage(damage:number,from:number,to:number):number {
  if(!Number.isSafeInteger(damage)||!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from<1||to<1||damage<0||damage>=from)throw new ForgeError('incompatible');
  const result=damage*to/from;
  if(!Number.isSafeInteger(result)||result>=to)throw new ForgeError('incompatible');
  return result;
}
export function makeForgePlan(recipe:ConversionRecipeId,baseSlot:number,slots:ReadonlyArray<ForgeItem|null>,output:ForgeItem):ForgePlan {
  const r=FORGE_RECIPES[recipe],base=slots[baseSlot];
  if(!r||!Number.isInteger(baseSlot)||!base||base.typeId!==r.baseId||base.amount!==1||output.typeId!==r.outputId||output.amount!==1)throw new ForgeError('changed');
  let remaining:number=r.count;
  const changes:SlotChange[]=[];
  for(let slot=0;slot<slots.length&&remaining;slot++){
    const item=slots[slot];if(slot===baseSlot||!item||item.typeId!==r.materialId)continue;
    const count=Math.min(remaining,item.amount);remaining-=count;
    changes.push({slot,before:item,after:count===item.amount?null:{...item,amount:item.amount-count}});
  }
  if(remaining)throw new ForgeError('materials');
  // Base al final; ningún estado parcial se entrega ni reembolsa de forma especulativa.
  changes.push({slot:baseSlot,before:base,after:output});
  return {recipe,baseSlot,changes};
}

/** Fabricación desde cero. `slots` contiene solo materiales autorizados por el
 * adaptador; null también puede ocultar un objeto personal. Por eso los huecos
 * reales se suministran aparte y nunca se infieren de los slots filtrados.
 * `baseSlot` conserva el nombre del esquema1 y aquí identifica la entrega.
 */
export function makeDaggersForgePlan(slots:ReadonlyArray<ForgeItem|null>,output:ForgeItem,emptySlots:ReadonlyArray<number>):ForgePlan {
  return makeAssemblyPlan('daggers',slots,output,emptySlots);
}
export function makeAssemblyPlan(recipe:AssemblyId,slots:ReadonlyArray<ForgeItem|null>,output:ForgeItem,emptySlots:ReadonlyArray<number>):ForgePlan {
  const spec=ASSEMBLY_RECIPES[recipe];
  if(slots.length!==36||output.typeId!==spec.outputId||output.amount!==1||
    new Set(emptySlots).size!==emptySlots.length||emptySlots.some(slot=>!Number.isInteger(slot)||slot<0||slot>=slots.length||slots[slot]!==null))throw new ForgeError('changed');
  const changes:SlotChange[]=[];
  for(const ingredient of spec.ingredients){
    let remaining:number=ingredient.count;
    for(let slot=0;slot<slots.length&&remaining;slot++){
      const item=slots[slot];if(!item||item.typeId!==ingredient.typeId)continue;
      if(!Number.isInteger(item.amount)||item.amount<1||item.amount>255)throw new ForgeError('changed');
      const count=Math.min(remaining,item.amount);remaining-=count;
      changes.push({slot,before:item,after:count===item.amount?null:{...item,amount:item.amount-count}});
    }
    if(remaining)throw new ForgeError('materials');
  }
  // Reutilizar una pila consumida por completo no exige huecos adicionales.
  const freed=changes.find(c=>c.after===null),baseSlot=freed?.slot??emptySlots[0];
  if(baseSlot===undefined)throw new ForgeError('incompatible');
  const delivery:SlotChange={slot:baseSlot,before:freed?.before??null,after:output};
  return {recipe,baseSlot,changes:[...changes.filter(c=>c!==freed),delivery]};
}
