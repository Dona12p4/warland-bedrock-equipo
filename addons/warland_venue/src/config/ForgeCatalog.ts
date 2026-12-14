import {FORGE_RECIPES,ASSEMBLY_RECIPES,isAssembly,type RecipeId} from '../equipment/ForgePlan.js';
import {FORGE_FUEL} from '../equipment/ForgePurchase.js';
export type ForgeOfferId=RecipeId;
export const SAMPLE_OFFERS=['spear','scythe','bow','daggers'] as const;
export const FORGE_OFFERS:readonly ForgeOfferId[]=[...SAMPLE_OFFERS,
 'geode_helmet','geode_chestplate','geode_leggings','geode_boots','telluric_hammer',
 'chitin_helmet','chitin_chestplate','chitin_leggings','chitin_boots','chitin_staff',
 'astral_light_helmet','astral_light_chestplate','astral_light_leggings','astral_light_boots',
 'astral_dark_helmet','astral_dark_chestplate','astral_dark_leggings','astral_dark_boots'];
const icon=(id:ForgeOfferId)=>id==='bow'?'horizon_bow_standby':
 (isAssembly(id)?ASSEMBLY_RECIPES[id]:FORGE_RECIPES[id]).outputId.split(':')[1];
export const FORGE_ICONS=Object.fromEntries(FORGE_OFFERS.map(id=>[id,'textures/items/warland_meteor_'+icon(id)])) as Record<ForgeOfferId,string>;
export const FORGE_CATALOG={
 title:'Herrero · Intercambios',
 body:`Elige una oferta y la pieza de tu inventario. Cada trabajo consume también ${FORGE_FUEL.count} polvos de blaze.\n\nMuestras y objetos propios no se mezclan. Para fabricar Dagas con materiales propios, guarda primero los palos y lingotes de muestra.`,
 pieceTitle:'Herrero · Elige tu pieza',
 pieceBody:'Elige la pieza del inventario que quieres mejorar. No necesitas llevarla en la mano.\nSe conservarán nombre, encantamientos y desgaste compatible.',
 noPiece:'[Venue] No tienes una pieza admitida para esta oferta. Necesitas la pieza base indicada en la oferta dentro de tu inventario.',
 back:'Volver a las ofertas',close:'Cerrar',
} as const;
export const offerLabel=(id:ForgeOfferId)=>(isAssembly(id)?ASSEMBLY_RECIPES[id]:FORGE_RECIPES[id]).label;
const bases:Record<string,string>={bow:'Arco',netherite_spear:'Lanza de netherite',netherite_axe:'Hacha de netherite',
 netherite_helmet:'Casco de netherite',netherite_chestplate:'Peto de netherite',netherite_leggings:'Pantalones de netherite',netherite_boots:'Botas de netherite'};
const ingots:Record<string,string>={dark_ingot:'Oscuridad',light_ingot:'Luz',resonant_geode_ingot:'Geoda Resonante',tempered_chitin_ingot:'Quitina Templada'};
export function offerCost(id:ForgeOfferId):string{
 const fuel=` + ${FORGE_FUEL.count} polvos de blaze`;
 if(isAssembly(id)){
  const [base,ingot]=ASSEMBLY_RECIPES[id].ingredients;
  return `${base.count} ${id==='daggers'?'palos':'varas de blaze'} + ${ingot.count} lingotes de ${ingots[ingot.typeId.split(':')[1]!]}`+fuel;
 }
 const r=FORGE_RECIPES[id];
 return `${bases[r.baseId.split(':')[1]!]} + ${r.count} lingote${r.count===1?'':'s'} de ${ingots[r.materialId.split(':')[1]!]}`+fuel;
}
export function pieceLabel(slot:number,name:string|undefined,damage:number,max:number,enchants:string):string{
 const chars=Array.from(name?.replace(/[\r\n]+/g,' ').trim()||'Sin nombre');
 const label=chars.length>16?chars.slice(0,15).join('')+'…':chars.join('');
 const count=enchants?enchants.split(', ').length:0;
 return `${label} · ranura ${slot+1}\n${damage}/${max} desgaste · ${count} enc.`;
}
