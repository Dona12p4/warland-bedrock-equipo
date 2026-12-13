import { aquaticPlant } from './AquaticPlants.js';
import { LIMITS, IDS, TOOLS } from "../config/Constants.js";
import { liquidKind } from './Fluids.js';
import { clearPendingLimit, clearGroupWindow, isClearTarget } from './GroupedClear.js';
export const distanceXZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function inCylinder(p, dimension, e, radius = LIMITS.protectionRadius) {
    return dimension === e.dimension && distanceXZ(p, e.center) <= radius &&
        p.y >= e.center.y + LIMITS.floor && p.y <= e.center.y + LIMITS.ceiling;
}
export function intersectsSite(center, dimension, boxes, ceiling = 60) {
    return boxes.some(b => b.dimension === dimension &&
        center.x + 50 >= b.min.x && center.x - 50 <= b.max.x && center.z + 50 >= b.min.z && center.z - 50 <= b.max.z &&
        center.y + ceiling >= b.min.y && center.y - 14 <= b.max.y);
}
export function lifecycle(e, now) {
    if (e.expiresAt !== undefined && now >= e.expiresAt)
        return "expire";
    if (e.phase === "sealed" && e.sealUntil !== undefined && now >= e.sealUntil)
        return "open";
    return "wait";
}
export function canMine(type, slot, tool, e, now) {
    if (!TOOLS.has(tool ?? ""))
        return "tool";
    if (slot === 0)
        return type === IDS.rock ? "allow" : "reserved";
    if (!e || e.slot !== slot || !["sealed", "open"].includes(e.phase) || now >= (e.expiresAt ?? 0))
        return "reserved";
    if (type === IDS.core && now < (e.sealUntil ?? Infinity))
        return "sealed";
    return "allow";
}
export function assertState(value) {
    if (!value || typeof value !== "object")
        throw Error("schema");
    const s = value;
    if (s.event?.terrainPolicy !== undefined && !['containers', 'body_on_surface'].includes(s.event.terrainPolicy))
        throw Error('terrain-policy');
    if (s.event?.randomMode !== undefined && s.event.randomMode !== 'distant')
        throw Error('random-mode');
    if (s.event?.visualOffsetY !== undefined && (!Number.isFinite(s.event.visualOffsetY) || s.event.visualOffsetY < 0 || s.event.visualOffsetY > 6))
        throw Error('visual-offset');
    if (s.event?.terrainFallback !== undefined && s.event.terrainFallback !== 'body_only')
        throw Error('terrain-fallback');
    if (s.event?.randomSite !== undefined && typeof s.event.randomSite !== 'boolean')
        throw Error('random-site');
    if (s.settings?.adaptiveTerrain !== undefined && typeof s.settings.adaptiveTerrain !== "boolean")
        throw Error("terrain-settings");
    if (s.event?.adaptiveTerrain !== undefined && typeof s.event.adaptiveTerrain !== "boolean")
        throw Error("terrain-event");
    if (s.settings?.adaptiveCrater !== undefined && typeof s.settings.adaptiveCrater !== "boolean")
        throw Error("adaptive-crater-settings");
    if (s.event?.adaptiveCrater !== undefined && typeof s.event.adaptiveCrater !== "boolean")
        throw Error("adaptive-crater-event");
    if (s.settings?.formationV2 !== undefined && typeof s.settings.formationV2 !== "boolean")
        throw Error("formation-settings");
    if (s.event?.formationV2 !== undefined && typeof s.event.formationV2 !== "boolean")
        throw Error("formation-event");
    if (s.event?.formationV2 && (!s.event.adaptiveCrater || !s.event.impactV3))
        throw Error("formation-variant");
    if (s.settings?.contactDestruction !== undefined && typeof s.settings.contactDestruction !== 'boolean')
        throw Error('contact-settings');
    if (s.event?.contactDestruction !== undefined && typeof s.event.contactDestruction !== 'boolean')
        throw Error('contact-event');
    if (s.event?.contactDestruction && (!s.event.formationV2 || s.event.terrainPolicy !== 'body_on_surface'))
        throw Error('contact-variant');
    if (s.settings?.fluidHandoff !== undefined && typeof s.settings.fluidHandoff !== 'boolean')
        throw Error('fluid-settings');
    if (s.event?.fluidHandoff !== undefined && typeof s.event.fluidHandoff !== 'boolean')
        throw Error('fluid-event');
    if (s.event?.fluidHandoff && !s.event.contactDestruction)
        throw Error('fluid-variant');
    if (s.event?.groupedClear !== undefined && typeof s.event.groupedClear !== 'boolean')
        throw Error('group-clear-event');
    if (s.event?.obliqueEntry !== undefined && typeof s.event.obliqueEntry !== 'boolean')
        throw Error('oblique-event');
    if (s.event?.obliqueEntry && (!s.event.groupedClear || !s.event.impactV3))
        throw Error('oblique-variant');
    if (s.event?.groupedClear && !s.event.fluidHandoff)
        throw Error('group-clear-variant');
    if (s.event?.clueAnnounced !== undefined && typeof s.event.clueAnnounced !== 'boolean')
        throw Error('clue-announced');
    if (s.event?.sceneWarmupTicks !== undefined && (!Number.isInteger(s.event.sceneWarmupTicks) || s.event.sceneWarmupTicks < 0 || s.event.sceneWarmupTicks > 40))
        throw Error("scene-warmup");
    if (s.settings?.impactV3 !== undefined && typeof s.settings.impactV3 !== "boolean")
        throw Error("impact-settings");
    if (s.event?.fallHeight !== undefined && (!Number.isFinite(s.event.fallHeight) || s.event.fallHeight < 48 || s.event.fallHeight > 384))
        throw Error("fall-height");
    if (s.event?.terrainEnvironment !== undefined && !['dry', 'water', 'lava'].includes(s.event.terrainEnvironment))
        throw Error("terrain-environment");
    if (s.event?.fluidSurfaceY !== undefined && (!Number.isSafeInteger(s.event.fluidSurfaceY) || s.event.fluidSurfaceY < -64 || s.event.fluidSurfaceY > 320))
        throw Error("fluid-surface");
    if (s.event?.impactV3 !== undefined && typeof s.event.impactV3 !== "boolean")
        throw Error("impact-event");
    if (s.settings?.presentationV2 !== undefined && typeof s.settings.presentationV2 !== "boolean")
        throw Error("presentation-settings");
    if (s.event?.presentationV2 !== undefined && typeof s.event.presentationV2 !== "boolean")
        throw Error("presentation-event");
    if (s.event?.aquaticPlants !== undefined && (typeof s.event.aquaticPlants !== 'boolean' || !s.event.obliqueEntry))
        throw Error('aquatic-variant');
    if (![1, 2, 3, 4, 5, 6, 7].includes(s.schema) || s.schema === 2 && !s.event?.formationV2 || s.schema === 3 && (!s.event?.contactDestruction || s.event.fluidHandoff) || s.schema === 4 && (!s.event?.fluidHandoff || s.event.groupedClear) || s.schema === 5 && (!s.event?.groupedClear || s.event.obliqueEntry) || s.schema === 6 && (!s.event?.obliqueEntry || s.event.aquaticPlants) || s.schema === 7 && !s.event?.aquaticPlants || s.event?.contactDestruction && s.schema !== (s.event.aquaticPlants ? 7 : s.event.obliqueEntry ? 6 : s.event.groupedClear ? 5 : s.event.fluidHandoff ? 4 : 3) || !Number.isSafeInteger(s.serial) || s.serial < 0 || !s.settings)
        throw Error("schema");
    for (const k of ["enabled", "reduced", "diagnostics", "crater", "camera", "knockback"])
        if (typeof s.settings[k] !== "boolean")
            throw Error("settings");
    const vec = (p) => !!p && [p.x, p.y, p.z].every(n => Number.isSafeInteger(n) && Math.abs(n) < 30_000_000);
    if (!Array.isArray(s.settings.exclusions) || s.settings.exclusions.length > 100)
        throw Error("exclusions");
    for (const b of s.settings.exclusions)
        if (!vec(b.min) || !vec(b.max) || typeof b.dimension !== "string")
            throw Error("box");
    if (s.settings.site && (!vec(s.settings.site.center) || s.settings.site.dimension !== "minecraft:overworld"))
        throw Error("site");
    if (!s.event)
        return;
    const e = s.event;
    for (const k of ['visualComplete', 'impactApplied'])
        if (e[k] !== undefined && typeof e[k] !== 'boolean')
            throw Error('contact-marker');
    for (const n of [e.sceneElapsed, e.contactImpactTick])
        if (n !== undefined && (!Number.isSafeInteger(n) || n < 0))
            throw Error('contact-clock');
    if (e.contactDestruction && (e.sceneElapsed === undefined || e.sceneElapsed > 10000))
        throw Error('contact-clock');
    if (!e.clue || ![e.clue.x, e.clue.z].every(Number.isSafeInteger))
        throw Error('clue');
    if (e.type !== "meteor" || typeof e.id !== "string" || e.slot !== 1 || !vec(e.center) || e.dimension !== "minecraft:overworld" ||
        !["survey", "ready", "falling", "building", "sealed", "open", "cleaning", "rollback", "conflict"].includes(e.phase) ||
        !Array.isArray(e.cells) || e.cells.length > LIMITS.maxCells)
        throw Error("event");
    for (const n of [e.cursor, e.pendingEnd, e.cleanupCursor])
        if (!Number.isSafeInteger(n) || n < 0 || n > e.cells.length)
            throw Error("cursor");
    if (e.pendingEnd < e.cursor || !Number.isFinite(e.createdAt) || !Number.isFinite(e.deadline) ||
        typeof e.hadImpact !== "boolean" || typeof e.hadWrites !== "boolean" || typeof e.short !== "boolean")
        throw Error("phase");
    if (e.groupedClear && e.pendingEnd > e.cursor + 1)
        throw Error('group-solid-cursor');
    for (const n of [e.impactAt, e.sealUntil, e.expiresAt])
        if (n !== undefined && !Number.isFinite(n))
            throw Error("time");
    if (e.hadImpact && (e.impactAt === undefined || e.sealUntil === undefined || e.expiresAt === undefined || e.impactAt > e.sealUntil || e.sealUntil >= e.expiresAt))
        throw Error('active-time');
    if (['sealed', 'open'].includes(e.phase) && !e.hadImpact)
        throw Error('impact');
    if (e.phase === 'conflict' && !['cleaning', 'rollback'].includes(e.resumePhase ?? ''))
        throw Error('resume');
    const seen = new Set();
    if (e.contactPlan) {
        const p = e.contactPlan;
        if (!e.contactDestruction || !Number.isSafeInteger(p.bodyEnd) || p.bodyEnd < 0 || p.bodyEnd > e.cells.length || !Array.isArray(p.gates) || p.gates.length > 1000)
            throw Error('contact-plan');
        let tick = -1, end = 0;
        for (const gate of p.gates) {
            if (!Number.isSafeInteger(gate.tick) || gate.tick <= tick || gate.tick > 10000 || !Number.isSafeInteger(gate.end) || gate.end <= end || gate.end > e.cells.length)
                throw Error('contact-gate');
            tick = gate.tick;
            end = gate.end;
        }
        if (end !== p.bodyEnd || e.cells.some((c, i) => c.kind === 'meteor' && i >= p.bodyEnd))
            throw Error('contact-plan');
    }
    else if (e.contactDestruction && e.cells.length)
        throw Error('contact-plan');
    if (e.fluidHandoff) {
        const p = e.clearPlan;
        for (const n of [e.clearCursor, e.clearPendingEnd])
            if (!Number.isSafeInteger(n) || n < 0 || n > (p?.indices.length ?? 0))
                throw Error('clear-cursor');
        if (e.clearPendingEnd < e.clearCursor || e.clearPendingEnd > e.clearCursor + clearPendingLimit(e))
            throw Error('clear-cursor');
        if (!p) {
            if (e.cells.length)
                throw Error('clear-plan');
        }
        else {
            if (!Array.isArray(p.indices) || !Array.isArray(p.gates) || p.indices.length > e.cells.length || p.gates.length > 1000)
                throw Error('clear-plan');
            let prior = -1;
            for (const i of p.indices) {
                if (!Number.isSafeInteger(i) || i <= prior || i >= e.cells.length || !e.cells[i]?.intermediate ||
                    i >= (e.contactPlan?.bodyEnd ?? 0) && (!e.groupedClear || !isClearTarget(e.cells[i].after)))
                    throw Error('clear-index');
                prior = i;
            }
            let tick = -1, end = 0;
            for (const g of p.gates) {
                if (!Number.isSafeInteger(g.tick) || g.tick <= tick || g.tick > 10000 || !Number.isSafeInteger(g.end) || g.end <= end || g.end > p.indices.length)
                    throw Error('clear-gate');
                tick = g.tick;
                end = g.end;
            }
            if (end !== p.indices.length)
                throw Error('clear-gate');
            if (e.groupedClear && e.clearPendingEnd > e.clearCursor)
                clearGroupWindow(e, p.indices.length);
            if (e.phase !== 'survey' && e.phase !== 'ready' && e.phase !== 'falling' && e.phase !== 'rollback' && e.phase !== 'conflict' && e.clearCursor !== p.indices.length)
                throw Error('clear-incomplete');
            if (e.phase === 'falling' && e.cells.slice(0, e.cursor).some(c => c.after.type !== 'minecraft:air' && !liquidKind(c.after.type)))
                throw Error('solid-before-impact');
        }
    }
    else if (e.clearPlan !== undefined || e.clearCursor !== undefined || e.clearPendingEnd !== undefined)
        throw Error('clear-legacy');
    for (const cell of e.cells) {
        if (cell.intermediate !== undefined && (!e.fluidHandoff || !cell.intermediate || !cell.intermediate.states || typeof cell.intermediate.states !== 'object' || (cell.intermediate.type !== 'minecraft:air' && !liquidKind(cell.intermediate.type))))
            throw Error('intermediate');
        if (cell.cleared !== undefined && (!e.fluidHandoff || typeof cell.cleared !== 'boolean' || !cell.intermediate))
            throw Error('cleared');
        if (cell.cleanupTarget !== undefined && (!e.adaptiveCrater || cell.kind !== 'meteor' || cell.restoreOnCleanup === true ||
            !cell.cleanupTarget || !liquidKind(cell.cleanupTarget.type) || !cell.cleanupTarget.states || typeof cell.cleanupTarget.states !== 'object'))
            throw Error('cleanup-target');
        if (cell.restoreOnCleanup !== undefined && typeof cell.restoreOnCleanup !== 'boolean')
            throw Error('restore-policy');
        if (!['excavate', 'meteor', 'decoration'].includes(cell.kind) || (cell.touched !== undefined && typeof cell.touched !== 'boolean'))
            throw Error('kind');
        if (!vec(cell.p) || Math.abs(cell.p.x - e.center.x) > (e.obliqueEntry ? 48 : e.contactDestruction ? 32 : 10) || Math.abs(cell.p.z - e.center.z) > (e.obliqueEntry ? 48 : e.contactDestruction ? 32 : 10) || cell.p.y - e.center.y < -12 || cell.p.y - e.center.y > (e.contactDestruction ? (e.fallHeight ?? 120) + 12 : e.formationV2 ? 20 : 12))
            throw Error("cell");
        const key = JSON.stringify(cell.p);
        if (seen.has(key))
            throw Error('duplicate-cell');
        seen.add(key);
        for (const block of [cell.before, cell.after])
            if (block?.waterlogged !== undefined && (!e.aquaticPlants || !aquaticPlant(block.type) || typeof block.waterlogged !== 'boolean'))
                throw Error('aquatic-block');
        for (const block of [cell.before, cell.after])
            if (!block || typeof block.type !== "string" || !block.states || typeof block.states !== "object")
                throw Error("block");
    }
}
