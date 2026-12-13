// Extensión de comportamiento: conserva intacto el arte aceptado de R5.
export function withForgeInteraction(files){
 const entity=files['behavior_packs/entities/smith_preview_npc.json']['minecraft:entity'];
 entity.components['minecraft:collision_box']={width:.6,height:1.95};
 entity.components['minecraft:interact']={interactions:[{
  interact_text:'Ver intercambios',swing:false,use_item:false,hurt_item:0,
  on_interact:{event:'warland_venue:forge_interact',target:'self',filters:{test:'is_family',subject:'other',value:'player'}},
 }]};
 // La transacción la atiende beforeEvents.playerInteractWithEntity y cancela el evento nativo.
 entity.events={...entity.events,'warland_venue:forge_interact':{}};
 return files;
}
