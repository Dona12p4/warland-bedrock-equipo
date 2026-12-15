// Categoría de creativo del equipo: todo va en «Equipamiento»; los grupos nativos
// acomodan cada pieza junto a su equivalente vanilla.
const GROUPS={boots:'boots',leggings:'leggings',chestplate:'chestplate',helmet:'helmet',shadow_daggers:'sword',void_scythe:'axe',zephyr_cloak:'chestplate'};
export function equipmentMenu(id){
  const name=id.replace(/^[^:]*:/,''),key=Object.keys(GROUPS).find(k=>name===k||name.endsWith('_'+k));
  return key?{category:'equipment',group:'minecraft:itemGroup.name.'+GROUPS[key]}:{category:'equipment'};
}
