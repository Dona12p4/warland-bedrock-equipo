import { tickPlayers } from './TickPlayers.js';
import { hasCoastalCamera, releasePlayerCoastalCamera } from './CoastalCamera.js';
import { world, system, Player, EasingType } from "@minecraft/server";
import { IDS, PRESENTATION } from "../config/Constants.js";
import { PRESENTATION_V3, PRESENTATION_V3_MSG } from "../config/PresentationV3.js";
import { MSG, cameraRangeMessage } from "../config/Messages.js";
import { cameraPose, cameraPoseForEvent, cameraReason, visualPositionForEvent, physicalVisualPositionForEvent, lightAnchorForEvent, visualFrame, impactTick, soundGainV3, sceneWarmupTicks, fallElapsed, elapsedForEvent, visualSettledTick, VISUAL_SETTLED_FRAME, sameCameraPose } from "../events/meteor/PresentationPlan.js";
import { formationCameraReleaseTick } from '../events/meteor/ImpactFormation.js';
import { distanceXZ } from "../core/Rules.js";
import { add } from "../core/Types.js";
const CAMERA = "warland_venue:camera_until", SESSION = "warland_venue:camera_session";
const recentDamage = new Map();
const followers = new Map();
const dustSteps = new WeakMap();
const formationDust = new WeakMap();
const trailSteps = new WeakMap();
const handoffs = new WeakMap();
const progress = new WeakMap();
const visualFrames = new WeakMap();
const settledVisuals = new WeakMap();
const scenes = new WeakMap();
const cameraChecks = new WeakMap();
const cameraTracks = new WeakMap();
const returning = new Map();
export function registerPresentation() {
    world.afterEvents.entityHurt.subscribe(e => { if (e.hurtEntity instanceof Player)
        recentDamage.set(e.hurtEntity.id, Date.now()); });
    world.afterEvents.playerSpawn.subscribe(({ player }) => system.run(() => { if (hasOwnedCamera(player))
        clearOwnedCamera(player, true); }));
    world.afterEvents.playerLeave.subscribe(e => { recentDamage.delete(e.playerId); followers.delete(e.playerId); returning.delete(e.playerId); });
}
export function hasOwnedCamera(player) { return hasCoastalCamera(player) || player.getDynamicProperty(CAMERA) !== undefined || followers.has(player.id) || returning.has(player.id); }
// Marca retenida para recuperación no equivale a una cinemática todavía activa.
export function isCameraActive(player) {
    if (hasCoastalCamera(player))
        return true;
    if (returning.has(player.id))
        return false;
    const follow = followers.get(player.id);
    if (follow?.event.impactV3) {
        const moved = progress.get(follow.event);
        return !!moved && Date.now() - moved.at < PRESENTATION_V3.cameraStallMs;
    }
    const until = player.getDynamicProperty(CAMERA);
    return typeof until === 'number' && until > Date.now();
}
export function clearOwnedCamera(player, explicit = false) {
    if (hasCoastalCamera(player)) {
        if (explicit)
            releasePlayerCoastalCamera(player);
        if (player.getDynamicProperty(CAMERA) === undefined && !followers.has(player.id) && !returning.has(player.id))
            return;
    }
    if (!explicit && !hasOwnedCamera(player))
        return;
    const pending = returning.get(player.id);
    const quiet = !explicit && (followers.get(player.id)?.event.formationV2 === true || returning.get(player.id)?.quiet === true);
    followers.delete(player.id);
    if (explicit && player.getDynamicProperty(CAMERA) === undefined)
        player.setDynamicProperty(CAMERA, Date.now());
    if (pending?.transition?.fadeAt !== undefined)
        try {
            player.camera.fade({ fadeColor: { red: 0, green: 0, blue: 0 }, fadeTime: { fadeInTime: 0, holdTime: 0, fadeOutTime: .1 } });
        }
        catch { /* El fundido nunca bloquea la devolución urgente. */ }
    if (!pending || explicit || pending.transition)
        returning.set(player.id, { nextTick: system.currentTick + 1, attempts: 0, successes: 0, quiet });
}
function returnCamera(player, request) {
    const transition = request.transition;
    if (transition) {
        const e = transition.event, now = Date.now(), settings = PRESENTATION_V3.fluidHandoff;
        if (!['building', 'sealed', 'open'].includes(e.phase) || player.dimension.id !== e.dimension ||
            (player.getComponent('minecraft:health')?.currentValue ?? 0) <= 0 ||
            (recentDamage.get(player.id) ?? 0) !== transition.damageAtStart || now - transition.startedAt >= settings.returnMaxWaitMs) {
            clearOwnedCamera(player);
            return;
        }
        if (transition.fadeAt === undefined) {
            if (system.currentTick - transition.startTick < settings.finalViewTicks && now - transition.startedAt < settings.finalViewMs)
                return;
            try {
                player.camera.fade({ fadeColor: { red: 0, green: 0, blue: 0 }, fadeTime: settings.returnFade });
                transition.fadeAt = now;
                transition.fadeTick = system.currentTick;
            }
            catch {
                clearOwnedCamera(player);
            }
            return;
        }
        if (request.attempts === 0 && system.currentTick - (transition.fadeTick ?? system.currentTick) < settings.returnFadeInTicks &&
            now - transition.fadeAt < settings.returnFadeInMs)
            return;
    }
    if (system.currentTick < request.nextTick)
        return;
    request.attempts++;
    try {
        // Nunca comparte tick con setCamera de Venue. Dos envíos separados; ambos solo a este jugador.
        if (request.attempts === 2) {
            const result = player.runCommand('camera @s clear');
            if (result.successCount < 1)
                throw Error('camera clear no aceptado');
        }
        else
            player.camera.clear();
        request.successes++;
        if (request.successes >= 2) {
            player.setDynamicProperty(CAMERA, undefined);
            returning.delete(player.id);
            if (!request.quiet)
                player.sendMessage(MSG.cameraReturned);
            return;
        }
    }
    catch { /* Conservar propiedad propia para reintento y reentrada. */ }
    if (request.attempts >= PRESENTATION.cameraReturnAttempts) {
        request.nextTick = Infinity;
        player.sendMessage(MSG.cameraReturnFailed);
    }
    else
        request.nextTick = system.currentTick + PRESENTATION.cameraReturnInterval;
}
export function clearCameras() { for (const p of world.getAllPlayers())
    try {
        clearOwnedCamera(p);
    }
    catch { /* Reintentar al reaparecer. */ } }
/** Sólo cierre normal de una escena confirmada; cancelación/daño siguen clear inmediato. */
export function finishSceneCamera(e) {
    for (const p of world.getAllPlayers())
        try {
            const follow = followers.get(p.id);
            if (follow?.event !== e)
                continue;
            if (!e.fluidHandoff || !e.visualComplete) {
                clearOwnedCamera(p);
                continue;
            }
            followers.delete(p.id);
            returning.set(p.id, { nextTick: system.currentTick + 1, attempts: 0, successes: 0, quiet: true,
                transition: { event: e, startTick: system.currentTick, startedAt: Date.now(), damageAtStart: follow.damageAtStart ?? 0 } });
        }
        catch {
            try {
                clearOwnedCamera(p);
            }
            catch { /* Desconectado: recuperar al reaparecer. */ }
        }
}
export function tickCameras() {
    for (const p of tickPlayers()) {
        try {
            const request = returning.get(p.id);
            if (request) {
                returnCamera(p, request);
                continue;
            }
            const until = p.getDynamicProperty(CAMERA), follow = followers.get(p.id);
            if (typeof until !== "number")
                continue;
            if (follow?.event.visualComplete) {
                if (follow.event.fluidHandoff)
                    finishSceneCamera(follow.event);
                else
                    clearOwnedCamera(p);
                continue;
            }
            if (follow?.event.formationV2 && !follow.event.fluidHandoff && elapsedForEvent(follow.event, system.currentTick - (follow.event.visualTick ?? system.currentTick)) >= formationCameraReleaseTick(follow.event)) {
                // Solo este seguidor: la cola de bloques y el relevo de entidad continúan por separado.
                clearOwnedCamera(p);
                continue;
            }
            if (follow?.event.impactV3) {
                const moved = progress.get(follow.event), now = Date.now();
                if (!moved || now - moved.at >= PRESENTATION_V3.cameraStallMs) {
                    clearOwnedCamera(p);
                    p.sendMessage(PRESENTATION_V3_MSG.cameraStalled);
                    continue;
                }
                // Concesión renovable, no duración normal del evento. Queda como respaldo tras recarga.
                const nextUntil = moved.at + PRESENTATION_V3.cameraStallMs;
                if (now >= until || nextUntil - until >= PRESENTATION_V3.cameraLeaseRefreshMs)
                    p.setDynamicProperty(CAMERA, nextUntil);
            }
            else if (Date.now() >= until) {
                clearOwnedCamera(p);
                continue;
            }
            if (follow) {
                const e = follow.event, health = p.getComponent('minecraft:health'), session = p.getDynamicProperty(SESSION);
                if (!['falling', 'building'].includes(e.phase) || p.dimension.id !== e.dimension || !health || health.currentValue <= 0) {
                    clearOwnedCamera(p);
                    continue;
                }
                if (e.impactV3) {
                    if ((recentDamage.get(p.id) ?? 0) !== follow.damageAtStart) {
                        clearOwnedCamera(p);
                        continue;
                    }
                    if (system.currentTick >= (follow.nextCameraTick ?? 0)) {
                        const elapsed = elapsedForEvent(e, system.currentTick - (e.visualTick ?? system.currentTick));
                        if (elapsed < sceneWarmupTicks(e)) {
                            follow.nextCameraTick = e.contactDestruction ? system.currentTick + 1 : (e.visualTick ?? system.currentTick) + sceneWarmupTicks(e);
                            continue;
                        }
                        // El cliente interpola hasta el siguiente punto: cinco órdenes/s, sin saltos de rotación.
                        // Con despeje al paso no anticipar un tramo que aún no está confirmado.
                        const target = elapsed + (e.contactDestruction ? 0 : PRESENTATION_V3.cameraStepTicks);
                        const pose = sceneWarmupTicks(e) > 0 ? sceneCameraPose(e, target) : cameraPoseForEvent(e, target);
                        if (!pose) {
                            clearOwnedCamera(p);
                            p.sendMessage(MSG.cameraBlocked);
                            continue;
                        }
                        if (!e.fluidHandoff || !sameCameraPose(follow.pose, pose))
                            p.camera.setCamera(PRESENTATION_V3.cameraPreset, { ...pose, easeOptions: { easeTime: PRESENTATION_V3.cameraStepTicks / 20, easeType: EasingType.Linear } });
                        follow.pose = pose;
                        follow.nextCameraTick = system.currentTick + PRESENTATION_V3.cameraStepTicks;
                    }
                }
                else {
                    if (typeof session !== 'number' || session < Date.now() || health.currentValue < 12 || Date.now() - (recentDamage.get(p.id) ?? 0) < 10_000) {
                        clearOwnedCamera(p);
                        continue;
                    }
                    if (system.currentTick % 2 === 0)
                        p.camera.setCamera('minecraft:free', cameraPose(e.center, elapsedForEvent(e, system.currentTick - (e.visualTick ?? system.currentTick))));
                }
            }
        }
        catch {
            try {
                clearOwnedCamera(p);
                p.sendMessage(MSG.cameraError);
            }
            catch { /* Desconectado; limpiar al reaparecer. */ }
        }
    }
}
export function authorizeOwnCamera(player) { player.setDynamicProperty(SESSION, Date.now() + 600_000); }
export function spawnVisual(e, camera) {
    if (e.presentationV2 || e.impactV3)
        return spawnV2(e, camera);
    const dim = world.getDimension(e.dimension), entity = dim.spawnEntity(IDS.meteor, e.center);
    entity.addTag(`warland_venue:event_${e.id}`);
    if (camera)
        for (const p of nearby(e, 30)) {
            if (hasCoastalCamera(p))
                continue;
            const session = p.getDynamicProperty(SESSION), health = p.getComponent('minecraft:health');
            if (typeof session !== "number" || session < Date.now() || !health || health.currentValue < 12 || Date.now() - (recentDamage.get(p.id) ?? 0) < 10_000)
                continue;
            const location = { x: e.center.x + 18, y: e.center.y + 14, z: e.center.z + 18 };
            if (!dim.isChunkLoaded(location))
                continue;
            try {
                p.setDynamicProperty(CAMERA, Date.now() + 4500);
                returning.delete(p.id);
                p.camera.setCamera('minecraft:free', { location, facingLocation: { x: e.center.x, y: e.center.y + 14, z: e.center.z }, easeOptions: { easeTime: .2, easeType: EasingType.Linear } });
            }
            catch {
                try {
                    clearOwnedCamera(p);
                }
                catch { /* Recarga/respawn. */ }
            }
        }
    return entity;
}
export function nearby(e, radius) {
    return world.getAllPlayers().filter(p => p.dimension.id === e.dimension && distanceXZ(p.location, e.center) <= radius && Math.abs(p.location.y - e.center.y) < 60);
}
export function impactSound(e) {
    if (e.presentationV2 || e.impactV3) {
        soundV2(e, PRESENTATION.impactSound, .75);
        soundV2(e, 'random.explode', .9, .8);
        for (const name of ['polvo_impacto', 'onda_astral', 'flash_impacto', 'humo_explosion', 'escombros_impacto', 'chispas_aterrizaje'])
            particle(e, name, e.center);
        if (e.groupedClear)
            fractureDust(e);
        for (const p of (e.impactV3 ? world.getAllPlayers() : nearby(e, PRESENTATION.radius)))
            if (followers.has(p.id))
                try {
                    p.runCommand('camerashake add @s 0.15 0.35 rotational');
                }
                catch { /* Opcional. */ }
        return;
    }
    for (const p of nearby(e, 30)) {
        p.playSound('random.explode', { location: e.center, volume: 1, pitch: .7 });
        p.playSound('beacon.deactivate', { location: e.center, volume: .7, pitch: .5 });
        if (typeof p.getDynamicProperty(CAMERA) === "number")
            try {
                p.runCommand('camerashake add @s 0.15 0.35 rotational');
            }
            catch { /* Opcional. */ }
    }
}
function particle(e, name, point) {
    try {
        world.getDimension(e.dimension).spawnParticle('warland_meteor:' + name, point);
    }
    catch (error) {
        console.warn(`[Venue] Partícula ${name} omitida: ${String(error)}`);
    }
}
// Cubrir el actor asentado, no su anclaje físico de luz ni solo el suelo.
function fractureDust(e) {
    particle(e, 'polvo_fractura', add(visualPositionForEvent(e, visualSettledTick(e)), PRESENTATION.fractureDustOffset));
}
/** Cobertura anterior a las primeras escrituras, incluso tras recuperar una escena.
 * Una sola cobertura al comenzar; no se repite durante la colocación. */
export function prepareFormationVisual(e) {
    if (!e.groupedClear || !e.fluidHandoff || e.visualComplete)
        return true;
    const elapsed = elapsedForEvent(e, system.currentTick - (e.visualTick ?? system.currentTick));
    if (elapsed < visualSettledTick(e) - PRESENTATION.fractureDustLeadTicks)
        return false;
    let dust = formationDust.get(e);
    if (!dust) {
        dust = { start: system.currentTick };
        formationDust.set(e, dust);
        fractureDust(e);
    }
    return system.currentTick - dust.start >= PRESENTATION.fractureDustLeadTicks;
}
function soundV2(e, id, volume, pitch = 1) {
    for (const p of (e.impactV3 ? world.getAllPlayers() : nearby(e, PRESENTATION.radius)))
        try {
            if (p.dimension.id !== e.dimension)
                continue;
            const distance = e.impactV3 ? Math.hypot(p.location.x - e.center.x, p.location.y - e.center.y, p.location.z - e.center.z) : distanceXZ(p.location, e.center);
            const gain = e.impactV3 ? soundGainV3(distance) : 1 - .6 * Math.min(1, distance / PRESENTATION.radius);
            if (gain <= 0)
                continue;
            // free escucha desde la cámara: emitir junto a su pose, no en el impacto
            // remoto. Sin cámara propia, la API reproduce localmente al omitir location.
            // La ganancia por distancia se aplica una sola vez aquí; no prueba el mixer cliente.
            const follow = followers.get(p.id), location = follow?.event === e ?
                (follow.pose ?? cameraPoseForEvent(e, elapsedForEvent(e, system.currentTick - (e.visualTick ?? system.currentTick)))).location :
                e.impactV3 ? undefined : p.getHeadLocation();
            p.playSound(id, { ...(location ? { location } : {}), volume: volume * gain, pitch });
        }
        catch { /* Una desconexión del oyente no cancela el evento. */ }
}
export function stopPresentation(e) {
    scenes.delete(e);
    progress.delete(e);
    cameraTracks.delete(e);
    settledVisuals.delete(e);
    clearCameras();
    if (e.presentationV2 || e.impactV3)
        for (const p of world.getAllPlayers())
            try {
                p.runCommand('stopsound @s ' + (e.impactV3 ? PRESENTATION_V3.fallSound : PRESENTATION.fallSound));
                p.runCommand('stopsound @s ' + PRESENTATION.impactSound);
            }
            catch { /* Desconectado. */ }
}
function spawnV2(e, camera) {
    const dim = world.getDimension(e.dimension), entity = dim.spawnEntity(IDS.meteorV2, physicalVisualPositionForEvent(e, 0));
    entity.addTag(`warland_venue:event_${e.id}`);
    entity.setProperty(IDS.lightAnchor, lightAnchorForEvent(e));
    entity.setProperty(IDS.frame, 0);
    entity.setProperty(IDS.handoff, 0);
    visualFrames.set(e, { id: entity.id, frame: 0 });
    markProgress(e, 0);
    if (sceneWarmupTicks(e) > 0)
        scenes.set(e, { camera, cut: false, sound: false });
    else {
        startSceneCamera(e, camera, 0);
        soundV2(e, e.impactV3 ? PRESENTATION_V3.fallSound : PRESENTATION.fallSound, .8);
    }
    return entity;
}
function cameraPointClear(e, point) {
    const key = `${point.x},${point.y},${point.z}`;
    let cached = cameraChecks.get(e);
    if (cached?.tick !== system.currentTick) {
        cached = { tick: system.currentTick, values: new Map() };
        cameraChecks.set(e, cached);
    }
    const known = cached.values.get(key);
    if (known !== undefined)
        return known;
    const dim = world.getDimension(e.dimension);
    const clear = point.y >= dim.heightRange.min && point.y + 1 < dim.heightRange.max && dim.isChunkLoaded(point) && [point, { ...point, y: point.y + 1 }].every(q => dim.getBlock(q)?.isAir);
    cached.values.set(key, clear);
    return clear;
}
function fluidCameraTrack(e) {
    const dim = world.getDimension(e.dimension), settings = PRESENTATION_V3.fluidHandoff;
    const target = cameraPoseForEvent(e, visualSettledTick(e)).facingLocation;
    let elevated;
    // Tres vistas como máximo, una sola vez y compartidas por todos los seguidores.
    // La última mira desde encima del corredor; no amplía el área cargada.
    for (const offset of settings.cameraOffsets)
        try {
            const column = { x: e.center.x + offset.x, z: e.center.z + offset.z };
            if (!dim.isChunkLoaded({ ...column, y: e.center.y }))
                continue;
            const top = dim.getTopmostBlock(column);
            const floorY = Math.max(e.center.y + settings.cameraHeight, (top?.location.y ?? dim.heightRange.min) + settings.cameraTerrainClearance, e.fluidSurfaceY === undefined ? -Infinity : e.fluidSurfaceY + settings.cameraHeight);
            const location = { ...column, y: floorY };
            if (!cameraPointClear(e, location))
                continue;
            const track = { floorY, offset };
            if (offset === settings.cameraOffsets[settings.cameraOffsets.length - 1])
                elevated = track;
            const delta = { x: target.x - location.x, y: target.y - location.y, z: target.z - location.z }, length = Math.hypot(delta.x, delta.y, delta.z);
            if (length > settings.maxSightDistance)
                continue;
            const hit = dim.getBlockFromRay(location, { x: delta.x / length, y: delta.y / length, z: delta.z / length }, { maxDistance: Math.max(0, length - settings.sightStopRadius), includeLiquidBlocks: false, includePassableBlocks: true });
            if (!hit)
                return track;
        }
        catch { /* La otra vista puede estar disponible; nunca se mueve al jugador. */ }
    // Punto físico comprobado por encima de la columna, si las copas aún tapan
    // las vistas laterales. Visibilidad y malla de cliente siguen por confirmar.
    return elevated ?? { floorY: Infinity, failed: true };
}
function sceneCameraPose(e, elapsed) {
    const desired = cameraPoseForEvent(e, elapsed), dim = world.getDimension(e.dimension);
    let track = cameraTracks.get(e);
    if (!track && e.fluidHandoff) {
        track = fluidCameraTrack(e);
        cameraTracks.set(e, track);
    }
    if (track?.failed)
        return;
    if (!track) {
        // Una sola consulta de columna por escena evita descender a través de un acantilado.
        track = { floorY: Infinity };
        cameraTracks.set(e, track);
        try {
            if (!dim.isChunkLoaded(desired.location))
                return;
            const top = dim.getTopmostBlock({ x: Math.floor(desired.location.x), z: Math.floor(desired.location.z) });
            track.floorY = top ? top.location.y + PRESENTATION_V3.cameraTerrainClearance : dim.heightRange.min;
        }
        catch {
            return;
        } // Omitir cámara, sin multiplicar la consulta fallida por espectador.
    }
    if (track.tick === system.currentTick && track.elapsed === elapsed)
        return track.pose;
    track.tick = system.currentTick;
    track.elapsed = elapsed;
    if (track.offset) {
        desired.location.x = e.center.x + track.offset.x;
        desired.location.z = e.center.z + track.offset.z;
    }
    desired.location.y = Math.max(desired.location.y, track.floorY);
    if (cameraPointClear(e, desired.location)) {
        track.last = desired;
        track.pose = desired;
        return desired;
    }
    // No entrar en la pared ni devolver control por un único punto inaccesible.
    // Se conserva el último punto verificado y se sigue orientando al cuerpo.
    const held = track.last && { location: track.last.location, facingLocation: desired.facingLocation };
    track.pose = held && cameraPointClear(e, held.location) ? held : undefined;
    return track.pose;
}
function markProgress(e, elapsed) {
    const handoff = handoffs.get(e), warmup = sceneWarmupTicks(e);
    const frame = elapsed < warmup ? `warmup:${Math.max(0, elapsed)}` : `frame:${visualFrame(e, elapsed)}`;
    const key = `${e.phase}:${frame}:${e.cursor ?? 0}:${e.clearCursor ?? 0}:${handoff?.frame ?? -1}:${handoff?.finalTick ?? -1}`;
    if (progress.get(e)?.key !== key)
        progress.set(e, { key, at: Date.now() });
}
function startSceneCamera(e, camera, elapsed) {
    if (e.visualComplete || (e.formationV2 && !e.fluidHandoff && elapsed >= formationCameraReleaseTick(e)))
        return;
    if (camera)
        for (const p of world.getAllPlayers())
            try {
                if (p.dimension.id !== e.dimension || hasCoastalCamera(p))
                    continue;
                if (e.impactV3) {
                    // Política oficial: cualquier distancia en Overworld, sin autorización individual.
                    if ((p.getComponent('minecraft:health')?.currentValue ?? 0) <= 0)
                        continue;
                }
                else {
                    const session = p.getDynamicProperty(SESSION), hasSession = typeof session === 'number' && session >= Date.now();
                    const distance = distanceXZ(p.location, e.center);
                    // Los autorizados reciben motivo incluso fuera del radio. No molestar a otros lejanos.
                    if (!hasSession && distance > PRESENTATION.radius)
                        continue;
                    const reason = cameraReason(distance, p.location.y - e.center.y, hasSession, p.getComponent('minecraft:health')?.currentValue ?? 0, Date.now() - (recentDamage.get(p.id) ?? 0) < 10_000);
                    if (reason) {
                        p.sendMessage(reason === 'range' ? cameraRangeMessage(distance) : reason === 'session' ? MSG.cameraSession : reason === 'health' ? MSG.cameraHealth : MSG.cameraDamage);
                        continue;
                    }
                }
                const pose = e.impactV3 && sceneWarmupTicks(e) > 0 ? sceneCameraPose(e, elapsed) : cameraPoseForEvent(e, elapsed);
                if (!pose || !cameraPointClear(e, pose.location)) {
                    p.sendMessage(MSG.cameraBlocked);
                    continue;
                }
                try {
                    p.setDynamicProperty(CAMERA, Date.now() + (e.impactV3 ? PRESENTATION_V3.cameraStallMs : PRESENTATION.cameraMs));
                    returning.delete(p.id);
                    // Corte inicial a escena cargada. No interpolar miles de bloques desde el jugador remoto.
                    if (e.impactV3)
                        p.camera.setCamera(PRESENTATION_V3.cameraPreset, pose);
                    else
                        p.camera.setCamera('minecraft:free', { ...pose, easeOptions: { easeTime: .15, easeType: EasingType.Linear } });
                    if (sceneWarmupTicks(e) > 0)
                        try {
                            p.camera.fade({ fadeColor: { red: 0, green: 0, blue: 0 }, fadeTime: e.fluidHandoff ? PRESENTATION_V3.fluidHandoff.introFade : PRESENTATION_V3.cameraFade });
                        }
                        catch { /* Fundido decorativo opcional: la escena y su recuperación permanecen activas. */ }
                    followers.set(p.id, { event: e, nextCameraTick: system.currentTick + 1, damageAtStart: recentDamage.get(p.id) ?? 0, pose });
                    if (!e.formationV2)
                        p.sendMessage(e.impactV3 ? PRESENTATION_V3_MSG.cameraFollowing : MSG.cameraFollowing);
                }
                catch {
                    clearOwnedCamera(p);
                    p.sendMessage(MSG.cameraError);
                }
            }
            catch { /* Un jugador que sale no impide iniciar al resto. */ }
}
function tickScene(e, elapsed) {
    const scene = scenes.get(e);
    if (!scene)
        return;
    const cutTick = e.fluidHandoff ? PRESENTATION_V3.fluidHandoff.cameraCutTick : PRESENTATION_V3.cameraCutTick;
    if (!scene.cut && elapsed >= Math.min(cutTick, sceneWarmupTicks(e))) {
        scene.cut = true;
        startSceneCamera(e, scene.camera, elapsed);
    }
    if (!scene.sound && elapsed >= sceneWarmupTicks(e)) {
        scene.sound = true;
        soundV2(e, PRESENTATION_V3.fallSound, .8);
    }
}
export function tickVisual(e) {
    if (e.visualComplete || (!e.presentationV2 && !e.impactV3))
        return;
    const entity = e.visualId ? world.getEntity(e.visualId) : undefined;
    if (!entity?.isValid)
        throw Error('[Venue] Falta la entidad visual V2. Recuperación pendiente.');
    const elapsed = elapsedForEvent(e, system.currentTick - (e.visualTick ?? system.currentTick)), frame = visualFrame(e, elapsed);
    // También después de F80: una carga tardía no debe conservar una pose aérea anterior.
    const position = physicalVisualPositionForEvent(e, elapsed), current = entity.location, previous = visualFrames.get(e);
    const moved = position.x !== current.x || position.y !== current.y || position.z !== current.z;
    if (moved)
        entity.teleport(position, { rotation: { x: 0, y: 0 } });
    if (previous?.id !== entity.id || previous.frame !== frame) {
        entity.setProperty(IDS.frame, frame); // API: visible al siguiente tick, no es atómico con teleport.
        visualFrames.set(e, { id: entity.id, frame });
    }
    if (e.fluidHandoff && frame >= VISUAL_SETTLED_FRAME && elapsed >= visualSettledTick(e)) {
        const confirmed = settledVisuals.get(e);
        if (moved || confirmed?.id !== entity.id)
            settledVisuals.set(e, { id: entity.id, at: system.currentTick });
    }
    else
        settledVisuals.delete(e);
    markProgress(e, elapsed);
    tickScene(e, elapsed);
    const falling = fallElapsed(e, elapsed), trailStep = Math.floor(falling / PRESENTATION.trailInterval);
    if (falling >= 0 && elapsed < impactTick(e) && trailSteps.get(e) !== trailStep) {
        trailSteps.set(e, trailStep);
        const point = add(visualPositionForEvent(e, elapsed), PRESENTATION.trailOffset);
        particle(e, 'estela_humo_v2', point);
        particle(e, 'estela_chispas_v2', point);
    }
    // Tres emisiones finitas, 32 partículas cada una; sin bucle permanente ni diario por frame.
    const dustStep = Math.floor((elapsed - impactTick(e) - 20) / 20);
    if (!e.groupedClear && dustStep >= 0 && dustStep < 3 && dustSteps.get(e) !== dustStep) {
        dustSteps.set(e, dustStep);
        particle(e, 'polvo_relevo', e.center);
    }
}
export function completeVisual(e, diagnostics = false) {
    if (e.visualComplete || (!e.presentationV2 && !e.impactV3))
        return true;
    const entity = e.visualId ? world.getEntity(e.visualId) : undefined;
    if (!entity?.isValid)
        throw Error('[Venue] Falta la entidad visual durante el relevo.');
    if (e.fluidHandoff && !visualSettled(e))
        return false;
    let handoff = handoffs.get(e);
    if (handoff === undefined) {
        handoff = { start: system.currentTick };
        handoffs.set(e, handoff);
        // La cobertura ya se emitió antes del primer bloque: no crear otra nube al terminar.
        // Un registro sin preparación visual conserva la cobertura de recuperación.
        if (e.groupedClear) {
            if (!formationDust.has(e))
                fractureDust(e);
        }
        else
            particle(e, 'cobertura_relevo', e.center);
        if (diagnostics)
            console.warn(`[Venue diagnóstico] ${e.id}: relevo visual; celdas confirmadas.`);
    }
    const elapsed = system.currentTick - handoff.start;
    // La ráfaga antecede al cambio de silueta; una propiedad sincronizada no
    // confirma recepción del cliente. No repetir partículas si tarda el envío.
    if (e.groupedClear && elapsed < PRESENTATION.fractureDustLeadTicks) {
        markProgress(e, elapsedForEvent(e, system.currentTick - (e.visualTick ?? system.currentTick)));
        return false;
    }
    // La ruta agrupada revela el cuerpo ya confirmado bajo el polvo, sin pasar por
    // los estados 1..9 que sustituyen también el núcleo luminoso por Material.fade.
    // El RP mantiene el material opaco al llegar a 10; los registros previos conservan el fundido 1..9.
    const frame = e.groupedClear ? PRESENTATION.handoffTicks : Math.min(PRESENTATION.handoffTicks, Math.max(0, elapsed));
    if (handoff.frame !== frame) {
        entity.setProperty(IDS.handoff, frame);
        handoff.frame = frame;
    }
    if (frame === PRESENTATION.handoffTicks && handoff.finalTick === undefined)
        handoff.finalTick = system.currentTick;
    markProgress(e, elapsedForEvent(e, system.currentTick - (e.visualTick ?? system.currentTick)));
    return handoff.finalTick !== undefined && system.currentTick - handoff.finalTick >= PRESENTATION.handoffFlushTicks;
}
/** Acuse del servidor de pose aplicada, no confirmación de render del cliente. */
export function visualSettled(e) {
    if (!e.fluidHandoff)
        return true;
    const elapsed = elapsedForEvent(e, system.currentTick - (e.visualTick ?? system.currentTick)), confirmed = settledVisuals.get(e);
    return elapsed >= visualSettledTick(e) && !!confirmed && confirmed.id === e.visualId && system.currentTick - confirmed.at >= PRESENTATION_V3.fluidHandoff.settledFlushTicks;
}
export function ambient(e) {
    const point = { x: e.center.x, y: e.center.y + 3, z: e.center.z };
    for (const p of nearby(e, 28))
        p.playSound('beacon.ambient', { location: point, volume: .25, pitch: .7 });
    if (nearby(e, 28).length)
        try {
            world.getDimension(e.dimension).spawnParticle('warland_meteor:estela_astral', point);
        }
        catch { /* Diagnóstico del RP en el guion. */ }
}
