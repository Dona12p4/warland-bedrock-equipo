export const DISTANT_SITE_LIMITS = { minDistance: 128, maxDistance: 256, maxCandidates: 128, maxDraws: 1024, maxAnchors: 16 };
/** Mínimo respecto a TODOS; máximo respecto al más próximo, no a jugadores en otras regiones. */
export function isDistantSite(site, players) {
    const distances = players.filter(p => Number.isFinite(p.x) && Number.isFinite(p.z)).map(p => Math.hypot(site.x - p.x, site.z - p.z));
    return distances.length > 0 && distances.every(d => d >= DISTANT_SITE_LIMITS.minDistance) && Math.min(...distances) <= DISTANT_SITE_LIMITS.maxDistance;
}
export function generateDistantCandidates(players, random = Math.random) {
    const valid = players.filter(p => Number.isFinite(p.x) && Number.isFinite(p.z)), anchors = [...valid];
    for (let i = anchors.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [anchors[i], anchors[j]] = [anchors[j], anchors[i]];
    }
    anchors.length = Math.min(anchors.length, DISTANT_SITE_LIMITS.maxAnchors);
    const result = [], seen = new Set();
    for (let draw = 0; draw < DISTANT_SITE_LIMITS.maxDraws && result.length < DISTANT_SITE_LIMITS.maxCandidates && anchors.length; draw++) {
        const anchor = anchors[draw % anchors.length], angle = random() * Math.PI * 2;
        const { minDistance: min, maxDistance: max } = DISTANT_SITE_LIMITS, radius = Math.sqrt(min * min + random() * (max * max - min * min));
        const p = { x: Math.floor(anchor.x + Math.cos(angle) * radius), y: Number.isFinite(anchor.y) ? Math.floor(anchor.y) : 64, z: Math.floor(anchor.z + Math.sin(angle) * radius) };
        const key = `${Math.floor(p.x / 16)},${Math.floor(p.z / 16)}`;
        if (seen.has(key) || Math.abs(p.x) > 29_999_950 || Math.abs(p.z) > 29_999_950 || !isDistantSite(p, valid))
            continue;
        seen.add(key);
        result.push(p);
    }
    return result;
}
