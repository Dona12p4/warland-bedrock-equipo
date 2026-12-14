// Los otros eventos consultan la reserva sin cargar el adaptador, los formularios ni los assets de la grieta.
import type {Entity} from '@minecraft/server';
let busy=()=>false;
let combat=(_victim:Entity,_attacker?:Entity)=>false;
export const riftBusy=()=>busy();
export const riftBlocksCombat=(victim:Entity,attacker?:Entity)=>combat(victim,attacker);
export function bindRiftActivity(read:typeof busy,protection:typeof combat){busy=read;combat=protection;}

// Se consulta solo al iniciar el gesto, antes de reservar la recarga del tótem.
let ownsSneak=(_player:Entity)=>false;
export function bindRiftSneak(read:typeof ownsSneak){ownsSneak=read;}
export const riftOwnsSneak=(player:Entity)=>ownsSneak(player);
