// The combined pack connects navigation and Bitácora to the same per-player cue.
export let routeNotice = (player, text) => player.sendMessage('§f' + text);
export function registerRouteNotice(send) { routeNotice = send; }
