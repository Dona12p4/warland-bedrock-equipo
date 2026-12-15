import { system } from '@minecraft/server';
import { HERALD_ENTRANCE as cue } from '../config/HeraldEntrance.js';
import { RIFT_HERALD_GATE_Z } from '../config/RiftFootprint.js';
import { offset } from '../core/RiftLayout.js';
let current;
export function stopHeraldEntrance(id) {
    if (current?.id !== id)
        return;
    system.clearRun(current.timer);
    current = undefined;
}
// The wall edits belong to this encounter. Cancel its timer before the two
// snapshots are restored. A failed sound/particle must never keep the gate shut.
export function startHeraldEntrance(d, center, id, boss) {
    if (current)
        stopHeraldEntrance(current.id);
    const start = system.currentTick;
    const gate = offset(center, 0, 0, RIFT_HERALD_GATE_Z);
    let opened = false;
    boss.setProperty(cue.clock, 0);
    const timer = system.runInterval(() => {
        if (!boss.isValid) {
            stopHeraldEntrance(id);
            return;
        }
        const tick = system.currentTick - start;
        if (tick % 4 === 0 || tick === cue.breach || tick >= cue.end)
            boss.setProperty(cue.clock, Math.min(tick, cue.end));
        if (tick >= cue.breach && !opened) {
            for (let x = -1; x <= 1; x++)
                for (let y = 0; y < 4; y++) {
                    const b = d.getBlock(offset(gate, x, y, 0));
                    if (!b)
                        return; // Loaded area may be recovering. Retry the remaining cells.
                    if (b.typeId === 'minecraft:cracked_deepslate_bricks')
                        b.setType('minecraft:air');
                }
            opened = true;
            feedback(d, gate, 'breach');
        }
        else if (tick === cue.firstContact)
            feedback(d, gate, 'strike');
        else if (tick === cue.scrape)
            feedback(d, gate, 'scrape');
        if (opened && tick >= cue.end)
            stopHeraldEntrance(id);
    }, 1);
    current = { id, timer };
}
function feedback(d, gate, moment) {
    const at = offset(gate, 0, moment === 'strike' ? 1.85 : moment === 'scrape' ? 1.45 : .85, 1.06);
    try {
        if (moment === 'breach') {
            d.playSound('dig.deepslate', at, { volume: 1.9, pitch: .68 });
            for (const [x, y] of [[-.65, .45], [.45, 1.6], [1.4, .8], [.3, 2.75]])
                d.spawnParticle('warland_venue:herald_stone', offset(gate, x, y, 1.12));
        }
        else {
            d.playSound(moment === 'strike' ? 'random.anvil_land' : 'hit.deepslate', at, { volume: moment === 'strike' ? .75 : 1.1, pitch: moment === 'strike' ? 1.18 : .72 });
            d.spawnParticle('warland_venue:void_sweep_hit', at);
        }
    }
    catch (error) {
        console.warn('[Venue/grieta/portón] ' + String(error));
    }
}
