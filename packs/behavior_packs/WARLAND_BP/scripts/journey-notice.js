import {ActionFormData,FormCancelationReason} from '@minecraft/server-ui';

// Keep the form useful with vanilla server forms as well as with the combined RP.
// Bedrock settings are local. Neither acknowledge nor change them for the player.
export const SETUP_TITLE='WARLAND · Antes de empezar';
export const SETUP_BODY=[
 '§eVideo§r',
 'Brillo al 100 % y HUD visible.',
 '',
 '§bAudio§r',
 'Activa Audio ambiental, Efectos de sonido, Clima y Jugadores.',
 'Usa audífonos a un volumen cómodo.',
 '',
 '§eLa introducción incluye destellos y truenos.§r',
 'Para cambiar algo, abre Pausa > Ajustes.'
].join('\n');
export async function setupNotice(p){
 const response=await new ActionFormData().title(SETUP_TITLE).body(SETUP_BODY)
  .button('Empezar').button('Ajustar primero').show(p);
 if(response.canceled && response.cancelationReason===FormCancelationReason.UserBusy)return 'busy';
 return !response.canceled && response.selection===0?'start':'adjust';
}
