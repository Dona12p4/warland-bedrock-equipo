import { claimTouchesSanctuary } from './sanctuary.js';
export const CONFIG = { coinsEveryMs: 30 * 60 * 1000, chunksPerMember: 4, bufferBlocks: 16, maxMembers: 10 };
export const ADMIN_NAMES = Object.freeze(["danielgamersc", "hatsudemiku"]);
export const emptyCounters = () => ({ playMs: 0, survivalMs: 0, earned: 0, deaths: 0, kills: 0, mobs: 0, broken: 0, placed: 0, joins: 0 });
export function newPlayer(id, name, now) {
    return { ...emptyCounters(), id, name, coins: 0, firstSeen: now, lastSeen: now, adminInitialized: false, days: {} };
}
export const dayKey = (ms) => new Date(ms - 5 * 3600000).toISOString().slice(0, 10);
export function count(p, key, amount, now) {
    p[key] += amount;
    const d = p.days[dayKey(now)] ??= emptyCounters();
    d[key] += amount;
}
// Divide el intervalo a medianoche de Colombia y conserva fracciones entre sesiones.
export function creditTime(p, start, end, survival, mint = true) {
    if (end <= start)
        return 0;
    let rewarded = 0;
    while (start < end) {
        const nextDay = (Math.floor((start - 5 * 3600000) / 86400000) + 1) * 86400000 + 5 * 3600000;
        const to = Math.min(end, nextDay);
        const before = Math.floor(p.playMs / CONFIG.coinsEveryMs);
        count(p, "playMs", to - start, start);
        if (survival)
            count(p, "survivalMs", to - start, start);
        const earned = Math.floor(p.playMs / CONFIG.coinsEveryMs) - before;
        if (earned && mint) {
            count(p, "earned", earned, start);
            p.coins += earned;
            rewarded += earned;
        }
        start = to;
    }
    p.lastSeen = end;
    return rewarded;
}
export const chunkAt = (dimension, x, z) => ({ dimension, x: Math.floor(x / 16), z: Math.floor(z / 16) });
export const sameChunk = (a, b) => a.dimension === b.dimension && a.x === b.x && a.z === b.z;
export const teamFor = (teams, id) => teams.find(t => t.members.includes(id));
export function zoneAt(teams, dimension, x, z, buffer = 0) {
    return teams.find(t => t.claims.some(c => c.dimension === dimension && x >= c.x * 16 - buffer && x < c.x * 16 + 16 + buffer && z >= c.z * 16 - buffer && z < c.z * 16 + 16 + buffer));
}
export function canAccess(teams, id, dimension, x, z, buffer = 0) {
    // Comprobar todos los márgenes que se solapan evita eludir un permiso por orden de equipos.
    return !teams.some(t => !t.members.includes(id) && t.claims.some(c => c.dimension === dimension && x >= c.x * 16 - buffer && x < c.x * 16 + 16 + buffer && z >= c.z * 16 - buffer && z < c.z * 16 + 16 + buffer));
}
export function validateClaim(teams, team, claim) {
    if (claimTouchesSanctuary(claim, CONFIG.bufferBlocks))
        throw new Error('El santuario y sus alrededores no se pueden reclamar.');
    if (!Number.isInteger(claim.x) || !Number.isInteger(claim.z))
        throw new Error("Coordenadas de parcela inválidas.");
    if (team.claims.some(c => sameChunk(c, claim)))
        throw new Error("Esta parcela ya pertenece a tu equipo.");
    if (team.claims.length >= team.members.length * CONFIG.chunksPerMember)
        throw new Error("Tu equipo agotó su superficie. Cada miembro aporta hasta " + CONFIG.chunksPerMember + " chunks.");
    validateSeparation(teams, team, claim);
}
export function validateSeparation(teams, team, claim) {
    // The gap protects one full chunk between teams, including corners.
    for (const other of teams) {
        if (other === team) continue;
        if (other.claims.some(c => c.dimension === claim.dimension && Math.abs(c.x - claim.x) <= 1 && Math.abs(c.z - claim.z) <= 1))
            throw Error('Terreno ocupado o demasiado cerca de otro equipo. Deja 16 bloques de separación.');
    }
}
export function claimLand(teams, team, claim) {
    validateClaim(teams, team, claim);
    team.claims.push({ ...claim });
}
export function leaveTeam(team, id, persist = () => {}) {
    if (!team.members.includes(id)) throw Error('Ya no perteneces al equipo.');
    const members = team.members.filter(m => m !== id);
    // A connected boundary may contain several authors. Old uncredited land
    // stays protected while the team exists and still counts against its quota.
    const released = team.claims.filter(c => !members.length || c.contributor === id);
    const next = { ...team, members, owner: team.owner === id ? members[0] ?? '' : team.owner,
        claims: members.length ? team.claims.filter(c => c.contributor !== id) : [],
        invites: members.length ? {...team.invites} : {} };
    delete next.invites[id];
    persist(next);
    Object.assign(team, next);
    return released;
}
export const canReleaseClaim = (team, id, claim) => team.owner === id || claim.contributor === id;
export function releaseClaim(team, id, claim) {
    if (!team.members.includes(id))
        throw Error('Ya no perteneces a este equipo.');
    const index = team.claims.findIndex(c => sameChunk(c, claim));
    if (index < 0)
        throw Error('Esta parcela ya no pertenece a tu equipo.');
    const current = team.claims[index];
    if (!canReleaseClaim(team, id, current))
        throw Error('Solo quien aportó esta parcela o el líder puede liberarla. Las parcelas antiguas sin autor registrado las gestiona el líder.');
    team.claims.splice(index, 1);
    return current;
}
export function acceptInvite(teams, team, id, now) {
    if (teamFor(teams, id))
        throw new Error("Ya perteneces a un equipo. Sal de él primero.");
    if (!team.invites[id] || team.invites[id] < now)
        throw new Error("No tienes una invitación vigente.");
    if (team.members.length >= CONFIG.maxMembers)
        throw new Error("El equipo alcanzó el máximo de miembros.");
    team.members.push(id);
    delete team.invites[id];
}

// A contribution is managed as one property. Older saves keep their exact cells.
export function plotZones(team) {
    const groups = new Map();
    for (const c of team?.claims ?? []) {
        const key = JSON.stringify([c.dimension, c.contributor ?? null]);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(c);
    }
    return [...groups.values()];
}
export const zoneKey = zone => JSON.stringify(zone.map(c=>[c.dimension,c.contributor??null,c.x,c.z,c.grant??null]).sort());
export function releaseZone(team, owner, anchor, expected, persist) {
    if (!team.members.includes(owner)) throw Error('Ya no perteneces al equipo.');
    const zone = plotZones(team).find(cells=>cells.some(c=>sameChunk(c,anchor)));
    if (!zone || (expected !== undefined && expected !== zoneKey(zone))) throw Error('La zona cambió. Vuelve a Mis zonas.');
    if (!zone.every(c=>canReleaseClaim(team,owner,c))) throw Error('Solo el titular o el líder pueden liberar la zona.');
    const old=team.claims;
    team.claims=old.filter(c=>!zone.includes(c));
    try { persist(team); } catch(e) { team.claims=old; throw e; }
    return zone;
}
