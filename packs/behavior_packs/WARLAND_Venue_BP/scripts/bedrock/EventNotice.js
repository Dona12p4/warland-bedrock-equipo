import {world} from '@minecraft/server';
export let eventNotice = text => world.sendMessage('§f' + text);
export function registerEventNotice(send) { eventNotice = send; }
