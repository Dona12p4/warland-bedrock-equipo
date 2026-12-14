// Drain only the two locations that 0.1.110 could have registered. Never creates chests or loot.
import { GameMode, system, world } from '@minecraft/server';
import { writeConfirmed } from '../core/Persistence.js';
const key = 'warland_venue:rift_chest_trials';
const near = (a, b, r = 0) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z)) <= r;
const faces = { Up: [0, 1, 0], Down: [0, -1, 0], North: [0, 0, -1], South: [0, 0, 1], West: [-1, 0, 0], East: [1, 0, 0] };
const inventory = (b) => b.getComponent('minecraft:inventory')?.container;
export function retireLegacyTrialChests() {
    const raw = world.getDynamicProperty(key);
    if (raw === undefined)
        return;
    const records = JSON.parse(String(raw));
    if (!Array.isArray(records) || records.length > 2 || records.some(s => !s || typeof s.owner !== 'string' || ![s.x, s.y, s.z].every(Number.isInteger)))
        throw Error('Registro de cofres de prueba incompatible.');
    let stations = records;
    if (!stations.length) {
        world.setDynamicProperty(key, undefined);
        return;
    }
    const dimension = world.getDimension('overworld');
    const station = (b) => b.dimension.id === dimension.id ? stations.find(s => near(s, b)) : undefined;
    const interact = world.beforeEvents.playerInteractWithBlock.subscribe(e => {
        if (e.cancel || !stations.length || e.block.dimension.id !== 'minecraft:overworld')
            return;
        const own = station(e.block), p = e.player;
        if (own) {
            if (own.owner === p.id && e.isFirstEvent)
                system.run(() => { if (p.isValid)
                    p.sendMessage('[Grieta] Ensayo retirado. Recoge tus objetos y aléjate para retirar el cofre vacío.'); });
            if (own.owner === p.id && p.getGameMode() !== GameMode.Spectator && e.block.typeId === 'minecraft:chest' && inventory(e.block)?.size === 27 && !(p.isSneaking && e.itemStack))
                return;
            e.cancel = true;
            if (e.isFirstEvent)
                system.run(() => { if (p.isValid)
                    p.sendMessage(own.owner === p.id ? '[Grieta] Abre tu cofre con la mano vacía.' : '[Grieta] Este cofre pertenece a otro defensor.'); });
        }
        else if (e.itemStack && stations.some(s => near(s, e.block, 3))) {
            const [x, y, z] = faces[e.blockFace], dest = e.block.offset({ x, y, z });
            if (dest && stations.some(s => near(s, dest, 2)))
                e.cancel = true;
        }
    });
    const breaking = world.beforeEvents.playerBreakBlock.subscribe(e => { if (station(e.block))
        e.cancel = true; });
    const explosion = world.beforeEvents.explosion.subscribe(e => {
        if (!stations.length || e.dimension.id !== 'minecraft:overworld')
            return;
        const blocks = e.getImpactedBlocks(), safe = blocks.filter(b => !station(b));
        if (safe.length !== blocks.length)
            e.setImpactedBlocks(safe);
    });
    const timer = system.runInterval(() => {
        for (const s of [...stations]) {
            if (!dimension.isChunkLoaded(s) || dimension.getPlayers({ location: s, maxDistance: 12 }).length)
                continue;
            const b = dimension.getBlock(s);
            if (!b)
                continue;
            if (b.typeId === 'minecraft:chest') {
                const bag = inventory(b);
                if (!bag || bag.size !== 27 || bag.emptySlotsCount !== 27)
                    continue;
                // If someone changed the pedestal, release the empty block in place.
                if (b.below()?.typeId === 'minecraft:stone')
                    b.setType('minecraft:air');
            }
            const rest = stations.filter(other => other !== s);
            writeConfirmed(world, key, JSON.stringify(rest));
            stations = rest;
        }
        if (!stations.length) {
            world.setDynamicProperty(key, undefined);
            world.beforeEvents.playerInteractWithBlock.unsubscribe(interact);
            world.beforeEvents.playerBreakBlock.unsubscribe(breaking);
            world.beforeEvents.explosion.unsubscribe(explosion);
            system.clearRun(timer);
        }
    }, 100);
}
