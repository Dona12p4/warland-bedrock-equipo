import { world } from '@minecraft/server';
// Avisos globales de Venue. Un complemento superior puede sustituir el envío.
export let eventNotice = text => world.sendMessage('§f' + text);
export function registerEventNotice(send) { eventNotice = send; }
