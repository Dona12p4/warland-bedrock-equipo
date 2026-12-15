import type {Player} from '@minecraft/server';

function silenced(player:Player):boolean{
  // Si la dimensión no se puede leer, se conserva el comportamiento anterior: escribir.
  try{
    return player.dimension?.id==='warland:el_pasado'&&
      (player.getDynamicProperty('warland:first_journey_v1')==='guide'||player.hasTag('warland_past_film'));
  }catch{return false;}
}
// El aviso inferior del caminante pertenece a la historia, también en una repetición.
export function showEquipmentHint(player:Player,text:string):boolean{
  if(silenced(player))return false;
  player.onScreenDisplay.setActionBar(text);
  return true;
}
