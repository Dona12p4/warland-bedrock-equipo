import { colossusParticle } from './ColossusReach.js';
// A shared colour language for the five encounters. Keep particles outside the torso.
const silhouettes = {
    gorilla: [2.1, 2.8], coastal_crab: [2.8, 1.5], geode_colossus: [2.7, 3.4],
    astral_centipede: [1.8, 1.4], golden_owl: [1.8, 2.3],
};
export const phaseParticle = {
    gorilla: 'coloso_hoja', geode_colossus: 'coloso_dorado', golden_owl: 'coloso_pluma',
    astral_centipede: 'coloso_placa', coastal_crab: 'coloso_gota',
};
export function showCombatCue(mob, kind, cue, tick) {
    const [radius, height] = silhouettes[kind], at = mob.location, d = mob.dimension;
    const phase = cue === 'phase', count = phase ? 12 : 7;
    const particle = phase ? phaseParticle[kind] : 'coloso_abertura';
    for (let i = 0; i < count; i++) {
        const angle = i * 2 * Math.PI / count + tick * .04;
        const x = radius * Math.cos(angle), z = radius * Math.sin(angle);
        colossusParticle(d, particle, { x: at.x + x, y: at.y + height * (phase ? 1 : .62) + .28 * Math.sin(angle * 3), z: at.z + z });
        if (phase && i % 2 === 0) {
            const dust = kind === 'coastal_crab' ? 'coast_foam' : kind === 'astral_centipede' ? 'arena_ciempies' :
                kind === 'golden_owl' ? 'owl_wind' : 'polvo_coloso';
            colossusParticle(d, dust, { x: at.x + x * 1.16, y: at.y + .18, z: at.z + z * 1.16 });
        }
    }
    if (phase)
        d.playSound('warland_venue.rage_' + kind, at, { volume: .85 });
}
const impactAccent = {
    gorilla: 'impact_leaf', geode_colossus: 'impact_prism', golden_owl: 'impact_feather',
    astral_centipede: 'impact_plate', coastal_crab: 'coast_foam',
};
function terrainDebris(id) {
    if (/:(flowing_)?water$/.test(id))
        return 'impact_water';
    if (/:(flowing_)?lava$/.test(id))
        return 'impact_lava';
    if (/snow|ice$/.test(id))
        return 'impact_snow';
    if (/sand$|sandstone|gravel/.test(id))
        return 'impact_sand';
    if (/grass_block|moss_block|leaves|azalea/.test(id))
        return 'impact_grass';
    if (/dirt|mud|clay|farmland|podzol|mycelium|rooted/.test(id))
        return 'impact_dirt';
    if (/_(log|wood|stem|hyphae|planks)$|bamboo_block$/.test(id))
        return 'impact_wood';
    return 'impact_stone';
}
// Use the actual surface (including slabs and shallow water). One short ray,
// two emitters at most. An unloaded edge or a miss must not create a cloud in air.
export function impactDust(mob, at, kind) {
    try {
        const d = mob.dimension, from = { x: at.x, y: at.y + .65, z: at.z };
        if (!d.isChunkLoaded(from))
            return;
        const hit = d.getBlockFromRay(from, { x: 0, y: -1, z: 0 }, { maxDistance: 3, includeLiquidBlocks: true, includePassableBlocks: false });
        if (!hit)
            return;
        const y = hit.block.y + hit.faceLocation.y;
        if (!Number.isFinite(y) || y > at.y + .55 || y < at.y - 2)
            return;
        const point = { x: at.x, y: y + .1, z: at.z };
        const debris = terrainDebris(hit.block.typeId);
        colossusParticle(d, debris, point);
        if (debris !== 'impact_lava')
            colossusParticle(d, impactAccent[kind], point);
    }
    catch { /* Optional scenery cannot abort a strike at a chunk boundary. */ }
}
