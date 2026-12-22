import {ActionFormData,FormCancelationReason} from '@minecraft/server-ui';
import {world,system} from '@minecraft/server';
import {requireAccess} from './operators.js';
import {previewTrack} from './journey-loading.js';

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
 '§eDistancia de renderizado§r',
 'Mínimo 8 chunks · Máximo 30 chunks.',
 'Recomendado: de 12 a 16 chunks.',
 'Para cambiar algo, abre Pausa > Ajustes.'
].join('\n');
export async function setupNotice(p,review=false){
 // A readable body marker selects the static review on this player's form.
 const body=review?'Revisa tus ajustes.\n'+SETUP_BODY:SETUP_BODY;
 const response=await new ActionFormData().title(SETUP_TITLE).body(body)
  .button('Empezar').button('Ajustar primero').show(p);
 if(response.canceled && response.cancelationReason===FormCancelationReason.UserBusy)return 'busy';
 return !response.canceled && response.selection===0?'start':'adjust';
}

// Reuse the full welcome form. Either choice or closing the preview returns
// control immediately. Only the real entry flow may start the Past film.
const previews=new Map();
function previewBlocked(p){
 return p.getDynamicProperty('warland:first_journey_wait_v1')||
  ['warland_past_film','warland_lobby_cinematic','warland_lobby_arrival','warland_heart_spectator'].some(tag=>p.hasTag(tag));
}
function endPreview(id,session){
 if(!session||previews.get(id)!==session)return;
 previews.delete(id);
 session.stop?.();session.stop=undefined;
}
export async function previewNotice(p){
 requireAccess(p);
 const id=p.id;
 if(previews.has(id)||previewBlocked(p))
  throw Error('Espera a que termine la escena actual.');
 const session={};
 previews.set(id,session);
 try{
  for(let n=0;n<6;n++){
   await new Promise(resolve=>system.runTimeout(resolve,2));
   if(!p.isValid||previews.get(id)!==session)return;
   requireAccess(p);
   if(previewBlocked(p))return;
   const answer=setupNotice(p);
   // Give a busy or dismissed form the same six ticks as the real notice.
   const early=await Promise.race([answer,new Promise(resolve=>system.runTimeout(()=>resolve(null),6))]);
   if(early===null){
    if(!p.isValid||previews.get(id)!==session)return;
    requireAccess(p);
    if(previewBlocked(p))return;
    session.stop=previewTrack(p);
   }
   if((early??await answer)!=='busy')return;
   session.stop?.();session.stop=undefined;
  }
  throw Error('Cierra el chat o inventario y vuelve a abrir el aviso.');
 }finally{endPreview(id,session)}
}
world.afterEvents.playerLeave.subscribe(({playerId})=>endPreview(playerId,previews.get(playerId)));
