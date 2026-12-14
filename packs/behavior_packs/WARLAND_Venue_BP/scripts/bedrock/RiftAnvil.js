import { system, world } from '@minecraft/server';
import { recoverRiftAnvil } from './RiftAnvilTransaction.js';
// Finish an interrupted 0.1.108 transaction when its owner returns.
// Bedrock handles every interaction with the anvil.
export function registerRiftAnvilRecovery() {
    function recover(p) {
        if (!p.isValid)
            return;
        const result = recoverRiftAnvil(p);
        if (result)
            p.sendMessage('[Yunque] ' + result.message);
    }
    world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => { if (initialSpawn)
        system.run(() => recover(player)); });
    for (const p of world.getAllPlayers())
        recover(p);
}
