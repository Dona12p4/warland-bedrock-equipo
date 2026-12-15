import {world} from '@minecraft/server';

// Avisos globales de Venue. Un complemento superior puede sustituir el envío.
export let eventNotice:(text:string)=>void=text=>world.sendMessage('§f'+text);
export function registerEventNotice(send:(text:string)=>void):void{eventNotice=send;}
