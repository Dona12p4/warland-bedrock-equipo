import { riftBlocksCombat } from '../core/RiftActivity.js';
import { naturalAquaticChange } from '../core/AquaticPlants.js';
import { SMITH_VISIT_TEXT } from '../config/SmithVisit.js';
import { PRESENTATION_V3 } from '../config/PresentationV3.js';
import { OFFICIAL_METEOR_SETTINGS, isAdminFlag } from '../config/Settings.js';
import { UI, PHASE_LABELS } from "../config/Interface.js";
import { world, system, Player, BlockPermutation } from "@minecraft/server";
import { AIR, IDS, LIMITS, NATURAL, VERSION } from "../config/Constants.js";
import { MSG, impactMessage, sealedMessage, flagMessage, siteMessage } from "../config/Messages.js";
import { Journal } from "../core/Persistence.js";
import { formationProgress, applyFormationProgress } from '../core/FormationProgress.js';
import { prepareClearPlan, clearEnd } from '../core/FluidHandoff.js';
import { prepareGroupedClearPlan, clearGroupWindow, clearReceipt, matchesClear } from '../core/GroupedClear.js';
import { assertState, canMine, inCylinder, intersectsSite, lifecycle } from "../core/Rules.js";
import { initialState, add, keyOf, sameBlock } from "../core/Types.js";
import { cleanupDecision, reconcileWrite, owns } from "../core/Transaction.js";
import { EventRegistry } from "../core/EventRegistry.js";
import { meteorPlan, surveyCells } from "../events/meteor/Shape.js";
import { terrainPlan, terrainSurveyCells, inspectTerrainBlock, TerrainPlanError, isProtectedTerrainBlock } from "../events/meteor/TerrainPlan.js";
import { LoadedSearch, sceneChunks } from '../events/meteor/LoadedSearch.js';
import { isDistantSite } from '../events/meteor/DistantSites.js';
import { surfaceBodyPlan } from '../events/meteor/SurfaceBodyPlan.js';
import { adaptiveCraterPlan } from '../events/meteor/AdaptiveCraterPlan.js';
import { craterSurveyCells } from '../events/meteor/CraterSurvey.js';
import { formationOrder, formationContactTick, formationCameraReleaseTick, contactFormationOrder } from '../events/meteor/ImpactFormation.js';
import { prepareImpactScene, finishImpactScene, finishContactScene } from '../events/meteor/ImpactScenePlan.js';
import { contactCorridor, corridorSurveyColumns } from '../events/meteor/ContactCorridor.js';
import { SURFACE_STATE_IDS } from '../events/meteor/SurfaceData.js';
import { ContactProbe } from './ContactProbe.js';
import { probeSurface, SurfaceProbeError } from "./SurfaceProbe.js";
import { sameLiquid, liquidKind } from '../core/Fluids.js';
import { naturalBambooChange, naturalLeafChange, naturalVineChange, naturalSoilChange } from '../core/Vegetation.js';
import { WorldPort } from "./WorldPort.js";
import { isVenueOperator } from "./Permissions.js";
import { spawnVisual, impactSound, nearby, ambient, clearCameras, tickCameras, tickVisual, stopPresentation, completeVisual, finishSceneCamera, visualSettled, prepareFormationVisual } from "./Presentation.js";
import { applyImpact, ownImpactDamage, protectImpactFall, tickImpactFalls } from "./Impact.js";
import { clearConstruction, cleanupCellClear, cleanupSupportSafe, protectCleanupSupport, excavationSupportSafe } from "./Occupants.js";
import { tickImpactInventory } from "./InventoryImpact.js";
import { isCameraActive } from "./Presentation.js";
import { recordVenueEventStart } from './RecentVenueEvents.js';
import { impactTick, presentationOrder, elapsedForEvent } from "../events/meteor/PresentationPlan.js";
import { WorkSlice } from '../core/WorkSlice.js';
import { advancePlan } from '../core/PlanSlice.js';
import { prepareFracturedSceneSteps, finishFracturedSceneSteps } from '../events/meteor/FracturedScenePlan.js';
import { eventNotice } from './EventNotice.js';
export class Venue {
    canStart;
    workSlice = new WorkSlice();
    state = initialState();
    fault;
    port = new WorldPort();
    journal = new Journal(world, assertState, 'warland_venue:journal', applyFormationProgress);
    formationRebases = new Map();
    formationTimes = new WeakMap();
    groupedTicks = new WeakMap();
    registry = new EventRegistry();
    survey;
    surveyed = new Map();
    sceneDraft;
    fracturedPrepared;
    fracturedResult;
    prepareJob;
    finishJob;
    corridor;
    contactProbe;
    loading = false;
    loadedId;
    noticeTimes = new Map();
    lastDiagnostic = "";
    anchoredId;
    randomSearch;
    isSearching() { return !!this.randomSearch && !this.state.event; }
    searchToken() { return this.randomSearch; }
    constructor(canStart = () => true) {
        this.canStart = canStart;
        this.registry.register({ id: "meteor", sealMs: LIMITS.sealMs, durationMs: LIMITS.durationMs });
        try {
            this.state = this.journal.read() ?? initialState();
            // Oficializa solo los ajustes de próximos impactos. No convierte el evento
            // guardado: mantiene su plan, variante y recuperación originales.
            Object.assign(this.state.settings, OFFICIAL_METEOR_SETTINGS);
            const e = this.state.event;
            if (e) {
                if (["survey", "ready", "falling", "building"].includes(e.phase)) {
                    if (this.state.settings.diagnostics)
                        console.warn(`[Venue diagnóstico] Recuperación ${e.id}: fase guardada=${e.phase}; celdas=${e.cells.length}; escrituras=${e.hadWrites}; impacto=${e.hadImpact}; centro=${keyOf(e.center)}.`);
                    // No se repite la caída tras recarga ni se reponen celdas extraídas.
                    this.markUncertain(e);
                    e.phase = "rollback";
                    e.cleanupCursor = 0;
                    this.save();
                }
                else if (e.phase === "sealed" || e.phase === "open") {
                    if (lifecycle(e, Date.now()) === "expire") {
                        e.phase = "cleaning";
                        e.cleanupCursor = 0;
                        this.save();
                    }
                }
            }
            clearCameras();
        }
        catch (error) {
            this.fail(error);
        }
    }
    fail(error) {
        this.fault = String(error);
        console.error(`${MSG.malformed} ${this.fault}`);
        // Mantener estado/celdas en memoria y el registro original para investigación.
        clearCameras();
    }
    save() {
        this.state.schema = this.state.event?.aquaticPlants ? 7 : this.state.event?.obliqueEntry ? 6 : this.state.event?.groupedClear ? 5 : this.state.event?.fluidHandoff ? 4 : this.state.event?.contactDestruction ? 3 : this.state.event?.formationV2 ? 2 : 1;
        this.journal.write(this.state);
        this.formationRebases.clear();
    }
    saveFormation(e) {
        if (e.formationV2)
            this.journal.patch(formationProgress(e, this.formationRebases));
        else
            this.save();
    }
    change(fn) {
        if (this.fault)
            throw Error(MSG.recovery);
        fn();
        try {
            this.save();
        }
        catch (e) {
            this.fail(e);
            throw e;
        }
    }
    notify(text, player) {
        if (player) {
            player.sendMessage(text);
            return;
        }
        for (const p of world.getAllPlayers())
            if (isVenueOperator(p))
                p.sendMessage(text);
        console.warn(text);
    }
    limited(player, text) {
        const key = player.id + text, now = Date.now();
        if (now - (this.noticeTimes.get(key) ?? 0) < 1500)
            return;
        this.noticeTimes.set(key, now);
        system.run(() => { if (player.isValid)
            player.sendMessage(text); });
    }
    setFlag(key, value) {
        if (!isAdminFlag(key))
            throw Error(MSG.officialSetting);
        if ((this.state.event || this.randomSearch) && key !== "diagnostics")
            throw Error(MSG.busy);
        this.change(() => { this.state.settings[key] = value; });
        this.notify(flagMessage(key, value));
    }
    authorizeSite(player) {
        if (this.state.event || this.randomSearch)
            throw Error(MSG.busy);
        if (player.dimension.id !== "minecraft:overworld")
            throw Error(UI.overworldOnly);
        const p = player.location, center = { x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) };
        this.authorizeCoordinates(center, player.id);
    }
    authorizeCoordinates(center, authorizedBy) {
        if (this.state.event || this.randomSearch)
            throw Error(MSG.busy);
        if (![center.x, center.y, center.z].every(Number.isSafeInteger))
            throw Error(MSG.unsafe);
        const range = world.getDimension('overworld').heightRange;
        if (center.y - 9 < range.min || center.y + 60 >= range.max)
            throw Error(UI.height);
        if (!this.state.settings.adaptiveTerrain && intersectsSite(center, 'minecraft:overworld', this.state.settings.exclusions))
            throw Error(MSG.unsafe);
        this.change(() => { this.state.settings.site = { center, dimension: 'minecraft:overworld', authorizedBy }; });
        this.notify(this.state.settings.impactV3 ? `[Venue] Parcela de laboratorio fijada: ${center.x}, ${center.y}, ${center.z}. ${MSG.globalSite}` : siteMessage(center));
    }
    exclude(min, max) {
        if (this.state.event || this.randomSearch)
            throw Error(MSG.busy);
        this.change(() => { this.state.settings.exclusions.push({ dimension: 'minecraft:overworld', min: { x: Math.min(min.x, max.x), y: Math.min(min.y, max.y), z: Math.min(min.z, max.z) }, max: { x: Math.max(min.x, max.x), y: Math.max(min.y, max.y), z: Math.max(min.z, max.z) } }); });
        this.notify(MSG.excluded);
    }
    start() {
        if (this.randomSearch)
            throw Error(MSG.busy);
        this.startAt(this.state.settings.site);
    }
    startRandom() {
        if (!this.canStart())
            throw Error(SMITH_VISIT_TEXT.eventBusy);
        if (this.fault)
            throw Error(MSG.recovery);
        if (this.state.event || this.randomSearch)
            throw Error(MSG.busy);
        if (!this.state.settings.enabled)
            throw Error(MSG.off);
        const players = this.overworldPositions();
        if (!players.length)
            throw Error(MSG.randomNoPlayers);
        this.randomSearch = new LoadedSearch(players, Date.now(), Math.random, 'distant');
        this.notify(MSG.randomSearching);
    }
    tickRandom() {
        const search = this.randomSearch;
        if (!search || this.state.event)
            return;
        const dim = this.port.dimension('minecraft:overworld');
        const result = search.next(p => { this.port.budget.take(); try {
            return dim.isChunkLoaded(p);
        }
        catch {
            return false;
        } }, Date.now());
        if (result.kind === 'exhausted') {
            this.randomSearch = undefined;
            this.notify(MSG.randomNoSite);
            return;
        }
        if (result.kind === 'site') {
            const range = dim.heightRange, center = { ...result.center, y: Math.max(range.min + 13, Math.min(range.max - 61, result.center.y)) };
            try {
                if (search.mode === 'distant' && !isDistantSite(center, this.overworldPositions())) {
                    this.notify(MSG.randomDistanceChanged);
                    return;
                }
                this.startAt({ center, dimension: 'minecraft:overworld' }, true, search.mode === 'distant' ? 'distant' : undefined);
            }
            catch (error) {
                this.randomSearch = undefined;
                this.notify(String(error));
            }
        }
    }
    overworldPositions() { return world.getAllPlayers().filter(p => p.dimension.id === 'minecraft:overworld').map(p => p.location); }
    startAt(site, randomSite = false, randomMode) {
        if (!this.canStart())
            throw Error(SMITH_VISIT_TEXT.eventBusy);
        const s = this.state.settings;
        if (this.fault)
            throw Error(MSG.recovery);
        if (!s.enabled)
            throw Error(MSG.off);
        if (!site)
            throw Error(MSG.noSite);
        if (this.state.event)
            throw Error(MSG.busy);
        if (!s.adaptiveTerrain && intersectsSite(site.center, site.dimension, s.exclusions))
            throw Error(MSG.unsafe);
        const now = Date.now(), serial = this.state.serial + 1;
        const e = { id: `meteor_${serial}`, type: "meteor", slot: 1, center: { ...site.center }, dimension: site.dimension,
            phase: "survey", createdAt: now, short: s.reduced, presentationV2: true, impactV3: true, sceneWarmupTicks: 40, adaptiveTerrain: s.adaptiveTerrain === true,
            ...(s.adaptiveTerrain ? { terrainPolicy: 'body_on_surface', visualOffsetY: 6, adaptiveCrater: s.adaptiveCrater === true, formationV2: s.adaptiveCrater === true && s.formationV2 === true,
                ...(s.adaptiveCrater && s.formationV2 && s.contactDestruction ? { contactDestruction: true, sceneElapsed: 0, visualComplete: false, ...(s.fluidHandoff ? { fluidHandoff: true, groupedClear: true, obliqueEntry: true, aquaticPlants: true, clearCursor: 0, clearPendingEnd: 0, clearPlan: { indices: [], gates: [] } } : {}) } : {}) } : {}), randomSite, randomMode,
            fallHeight: Math.min(120, world.getDimension(site.dimension).heightRange.max - site.center.y - 12), cells: [], cursor: 0, pendingEnd: 0, cleanupCursor: 0,
            clue: { x: site.center.x + Math.floor(Math.random() * 401) - 200, z: site.center.z + Math.floor(Math.random() * 401) - 200 },
            hadImpact: false, hadWrites: false, deadline: now + LIMITS.maxPreparationMs };
        this.change(() => { this.state.serial = serial; this.state.event = e; });
        this.survey = e.adaptiveTerrain ? undefined : surveyCells();
        this.anchoredId = undefined;
        this.sceneDraft = undefined;
        this.fracturedPrepared = undefined;
        this.fracturedResult = undefined;
        this.prepareJob = undefined;
        this.finishJob = undefined;
        this.corridor = undefined;
        this.contactProbe = undefined;
        this.surveyed.clear();
        if (!e.formationV2 || s.diagnostics)
            this.notify(e.impactV3 ? MSG.impactPreparing : MSG.preparing);
        if (!e.formationV2)
            world.sendMessage(e.impactV3 ? MSG.impactLab : MSG.lab);
    }
    markUncertain(e) {
        for (let i = e.cursor; i < e.pendingEnd; i++)
            if (e.cells[i])
                e.cells[i].touched = true;
        for (let i = e.clearCursor ?? 0; i < (e.clearPendingEnd ?? 0); i++) {
            const index = e.clearPlan?.indices[i];
            if (index !== undefined)
                e.cells[index].cleared = true;
        }
    }
    cancel() {
        const searching = !!this.randomSearch;
        this.randomSearch = undefined;
        const e = this.state.event;
        if (!e) {
            this.notify(searching ? MSG.randomCancelled : MSG.noEvent);
            return;
        }
        this.change(() => {
            this.markUncertain(e);
            e.phase = e.hadImpact ? "cleaning" : "rollback";
            e.cleanupCursor = 0;
            e.reason = undefined;
        });
        this.port.removeVisual(e);
        stopPresentation(e);
        this.notify(MSG.cancelRequested);
    }
    retry(preserveForeign = false) {
        const e = this.state.event;
        if (!e || e.phase !== "conflict") {
            this.notify(MSG.noRecovery);
            return;
        }
        if (preserveForeign && e.resumePhase !== "cleaning")
            throw Error(UI.noSkipRollback);
        if (preserveForeign) {
            const cell = e.cells[e.cells.length - 1 - e.cleanupCursor];
            if (!cell || cleanupDecision(cell, this.port.read(e.dimension, cell.p), e.slot, false) !== "conflict")
                throw Error(MSG.foreignChanged);
        }
        this.change(() => { if (preserveForeign)
            e.cleanupCursor++; e.phase = e.resumePhase ?? "rollback"; e.reason = undefined; });
        this.notify(MSG.retryRequested);
    }
    conflict(e, reason, resume) {
        e.phase = "conflict";
        e.resumePhase = resume;
        e.reason = reason;
        this.save();
        this.port.removeVisual(e);
        stopPresentation(e);
        this.notify(resume === "cleaning" ? MSG.cleanupConflict : MSG.conflict);
    }
    async ensureLoaded(e) {
        this.loading = true;
        try {
            if (e.randomSite && e.randomMode !== 'distant' && e.phase === 'survey') {
                const chunks = sceneChunks(e.center);
                if (this.port.budget.remaining < chunks.length)
                    return;
                for (const p of chunks) {
                    this.port.budget.take();
                    if (!this.port.dimension(e.dimension).isChunkLoaded(p)) {
                        this.notify(MSG.randomUnloaded);
                        this.finish(e, false, true);
                        return;
                    }
                }
            }
            await this.port.load(e);
            if (this.state.event?.id === e.id)
                this.loadedId = e.id;
            else
                this.port.unload(e);
        }
        catch (error) {
            this.notify(`[Venue] Carga de parcela pendiente: ${String(error)}`);
            if (this.state.event?.id === e.id && e.randomSite && e.phase === 'survey')
                this.finish(e, false, true);
        }
        finally {
            this.loading = false;
        }
    }
    tick() {
        const accelerated = this.state.event?.contactDestruction && ['falling', 'building'].includes(this.state.event.phase);
        this.port.budget.reset(accelerated ? (this.state.event?.groupedClear && this.state.event.phase === 'falling' ? LIMITS.groupedOperationsPerTick : this.state.event?.fluidHandoff ? LIMITS.fluidOperationsPerTick : LIMITS.contactOperationsPerTick) : LIMITS.operationsPerTick);
        const players = world.getAllPlayers();
        tickCameras(players);
        tickImpactInventory(players);
        tickImpactFalls(players);
        if (system.currentTick % 200 === 0)
            for (const [key, time] of this.noticeTimes)
                if (Date.now() - time > 30_000)
                    this.noticeTimes.delete(key);
        if (this.fault)
            return;
        const e = this.state.event;
        if (!e) {
            this.tickRandom();
            return;
        }
        try {
            // Una preparación cancelada sin escrituras no necesita despejar ni cargar terreno.
            if (e.phase === 'rollback' && !e.hadWrites && e.pendingEnd === 0 && !e.cells.some(c => c.touched)) {
                this.finish(e, true);
                return;
            }
            if (!["sealed", "open", "cleaning", "rollback", "conflict"].includes(e.phase) && Date.now() > e.deadline) {
                // Una ocupación no cancela el impacto. Sigue intentando despejar con
                // impulsos acotados; Cancelar conserva siempre la recuperación manual.
                if (e.impactV3 && ['falling', 'building'].includes(e.phase) &&
                    (e.reason === MSG.impactWaiting || e.reason === MSG.craterSupportWaiting)) {
                    e.deadline = Date.now() + LIMITS.maxPreparationMs;
                    this.save();
                }
                else {
                    this.notify(MSG.timeout);
                    if (!e.hadWrites && !e.visualId) {
                        this.finish(e, false);
                        return;
                    }
                    this.cancel();
                    return;
                }
            }
            if (this.state.settings.diagnostics) {
                const diagnostic = `${e.id}: ${e.phase} · ${e.reason ?? ''}`;
                if (diagnostic !== this.lastDiagnostic) {
                    console.warn(`[Venue diagnóstico] ${diagnostic}`);
                    this.lastDiagnostic = diagnostic;
                }
            }
            if (this.loadedId !== e.id) {
                if (!this.loading && system.currentTick % 40 === 0)
                    void this.ensureLoaded(e);
                return;
            }
            switch (e.phase) {
                case "survey":
                    this.scan(e);
                    break;
                case "ready":
                    this.beginFall(e);
                    break;
                case "falling":
                    this.fall(e);
                    break;
                case "building":
                    this.build(e);
                    break;
                case "sealed":
                case "open":
                    this.active(e);
                    break;
                case "cleaning":
                case "rollback":
                    this.cleanup(e);
                    break;
                case "conflict": break;
            }
        }
        catch (error) {
            // Descarga transitoria: conservar el cursor. Otros fallos exigen conciliación.
            if (!this.port.dimension(e.dimension).isChunkLoaded(e.center)) {
                this.loadedId = undefined;
                if (e.phase === 'falling') {
                    this.markUncertain(e);
                    e.phase = 'rollback';
                    e.cleanupCursor = 0;
                    this.save();
                    stopPresentation(e);
                }
                return;
            }
            try {
                this.markUncertain(e);
                this.conflict(e, String(error), e.hadImpact ? "cleaning" : "rollback");
            }
            catch (saveError) {
                this.fail(saveError);
            }
        }
    }
    scan(e) {
        // Un rechazo de parcela anterior a la primera escritura no exige recuperación manual.
        try {
            this.scanTerrain(e);
        }
        catch (error) {
            if (!(error instanceof TerrainPlanError) && !(error instanceof SurfaceProbeError))
                throw error;
            this.notify(`${MSG.unsafe} ${error.message}`);
            this.finish(e, false, e.randomSite === true);
        }
    }
    scanTerrain(e) {
        if (this.contactProbe && !this.contactProbe.tick(e.dimension, this.port, this.surveyed))
            return;
        if (e.adaptiveTerrain && this.anchoredId !== e.id) {
            const anchor = probeSurface(e, this.port);
            if (!anchor)
                return;
            const range = this.port.dimension(e.dimension).heightRange;
            if (anchor.center.y - (e.terrainPolicy ? 13 : 12) < range.min || anchor.center.y + 60 >= range.max)
                throw new SurfaceProbeError(UI.height);
            if (anchor.fluidSurfaceY !== undefined && anchor.fluidSurfaceY + 24 >= range.max)
                throw new SurfaceProbeError('No cabe la cámara ni el inicio de la caída sobre este líquido.');
            if (!e.terrainPolicy && intersectsSite(anchor.center, e.dimension, this.state.settings.exclusions))
                throw new SurfaceProbeError('Lecho o superficie dentro de una exclusión.');
            e.center = anchor.center;
            e.terrainEnvironment = anchor.environment;
            e.fluidSurfaceY = anchor.fluidSurfaceY;
            e.fallHeight = Math.min(Math.max(120, (e.fluidSurfaceY ?? e.center.y) - e.center.y + 80), range.max - e.center.y - 12);
            this.anchoredId = e.id;
            this.save();
        }
        this.survey ??= e.adaptiveCrater ? craterSurveyCells() : e.adaptiveTerrain ? terrainSurveyCells(e.terrainPolicy) : surveyCells();
        while (this.port.budget.remaining > 0) {
            const next = this.survey.next();
            if (next.done) {
                const hint = e.terrainEnvironment === 'dry' ? undefined : e.terrainEnvironment;
                if (e.formationV2 && !this.sceneDraft) {
                    let prepared;
                    if (e.groupedClear) {
                        this.prepareJob ??= prepareFracturedSceneSteps(e.slot, this.surveyed, hint);
                        const step = advancePlan(this.prepareJob, LIMITS.planStepsPerTick, LIMITS.planSliceMs);
                        if (!step.done)
                            return;
                        this.fracturedPrepared = step.value;
                        this.prepareJob = undefined;
                        prepared = step.value;
                    }
                    else
                        prepared = prepareImpactScene(e.slot, this.surveyed, hint, e.contactDestruction === true, e.fluidHandoff === true);
                    this.sceneDraft = prepared.terrain;
                    if (prepared.extra.length) {
                        this.survey = (function* () { yield* prepared.extra; })();
                        if (this.state.settings.diagnostics)
                            this.notify(`[Venue diagnóstico] ${e.id}: comprobación de copa, ${prepared.extra.length} lecturas adicionales.`);
                        if (e.groupedClear)
                            return; // No acumular preparación y composición en el mismo tick.
                        continue;
                    }
                    if (e.groupedClear)
                        return;
                }
                if (e.contactDestruction && !this.corridor) {
                    const offset = this.sceneDraft.centerOffsetY, center = { ...e.center, y: e.center.y + offset }, range = this.port.dimension(e.dimension).heightRange;
                    const fallHeight = Math.min(Math.max(120, (e.fluidSurfaceY ?? center.y) - center.y + 80), range.max - center.y - 12);
                    this.corridor = contactCorridor({ ...e, fallHeight });
                    const bounds = this.corridor.bounds;
                    if (Math.max(Math.abs(bounds.min.x), Math.abs(bounds.max.x), Math.abs(bounds.min.z), Math.abs(bounds.max.z)) > (e.obliqueEntry ? PRESENTATION_V3.obliqueEntry.sceneRadius - 1 : 31) || center.y + bounds.max.y + 1 >= range.max)
                        throw new SurfaceProbeError('La trayectoria no cabe en la escena cargada.');
                    this.contactProbe = new ContactProbe(corridorSurveyColumns(this.corridor, this.surveyed, offset), e.center);
                    if (!this.contactProbe.tick(e.dimension, this.port, this.surveyed))
                        return;
                }
                let adapted;
                if (this.fracturedPrepared) {
                    if (!this.fracturedResult) {
                        this.finishJob ??= finishFracturedSceneSteps(this.fracturedPrepared, this.surveyed, this.corridor);
                        const step = advancePlan(this.finishJob, LIMITS.planStepsPerTick, LIMITS.planSliceMs);
                        if (!step.done)
                            return;
                        this.fracturedResult = step.value;
                        this.finishJob = undefined;
                        return; // Orden y guardado en el tick siguiente, separados del margen de cálculo.
                    }
                    adapted = this.fracturedResult;
                }
                else {
                    adapted = e.formationV2 ? finishImpactScene(this.sceneDraft, this.surveyed, e.fluidHandoff === true) : e.terrainPolicy === 'body_on_surface' ? (e.adaptiveCrater ? adaptiveCraterPlan(e.slot, this.surveyed, hint) : surfaceBodyPlan(e.slot, this.surveyed, hint)) : e.adaptiveTerrain ? terrainPlan(e.slot, this.surveyed, hint, e.terrainPolicy) : undefined;
                    if (e.contactDestruction)
                        adapted = finishContactScene(adapted, this.surveyed, this.corridor, e.fluidHandoff === true);
                }
                const offset = adapted?.centerOffsetY ?? 0, plan = adapted?.cells ?? meteorPlan(e.slot);
                if (offset) {
                    const center = { ...e.center, y: e.center.y + offset }, range = this.port.dimension(e.dimension).heightRange;
                    if (center.y - (e.terrainPolicy ? 13 : 12) < range.min || center.y + 60 >= range.max || !e.terrainPolicy && intersectsSite(center, e.dimension, this.state.settings.exclusions))
                        throw new SurfaceProbeError('El centro adaptado invade un límite o exclusión.');
                    e.center = center;
                    e.fallHeight = Math.min(Math.max(120, (e.fluidSurfaceY ?? center.y) - center.y + 80), range.max - center.y - 12);
                }
                if (adapted) {
                    e.terrainEnvironment = adapted.environment;
                    e.terrainFallback = adapted.fallback;
                }
                if (!e.terrainPolicy && intersectsSite(e.center, e.dimension, this.state.settings.exclusions, (e.fallHeight ?? 120) + 12))
                    throw new SurfaceProbeError('La trayectoria invade una exclusión.');
                // Gravedad: el orden adaptativo ya reemplaza de arriba hacia abajo, incluido el cuerpo.
                const changed = plan.map(plan => {
                    const before = this.surveyed.get(keyOf({ ...plan.p, y: plan.p.y + offset }));
                    if (!before || !e.terrainPolicy && before.type === "minecraft:bedrock")
                        throw Error(MSG.unsafe);
                    // El plan superficial persiste por celda si debe recuperar líquido o retirar un obstáculo.
                    return { ...plan, before, ...(e.terrainPolicy !== 'body_on_surface' && adapted && adapted.environment !== 'dry' ? { restoreOnCleanup: true } : {}) };
                }).filter(cell => !sameBlock(cell.before, cell.after));
                if (e.contactDestruction) {
                    const ordered = contactFormationOrder(changed, this.corridor);
                    e.contactPlan = ordered.contactPlan;
                    e.cells = ordered.cells.map(c => ({ ...c, p: add(e.center, c.p) }));
                    if (e.fluidHandoff) {
                        for (const c of e.cells)
                            if (c.after.type === IDS.rock || c.after.type === IDS.core)
                                c.after.states[IDS.readable] = true;
                        e.clearPlan = e.groupedClear ? prepareGroupedClearPlan(e, impactTick(e)) : prepareClearPlan(e);
                    }
                }
                else
                    e.cells = (e.formationV2 ? formationOrder(changed, e) : e.adaptiveTerrain ? changed : e.presentationV2 ? presentationOrder(changed) : changed).map(c => ({ ...c, p: add(e.center, c.p) }));
                e.phase = "ready";
                this.save();
                this.surveyed.clear();
                this.sceneDraft = undefined;
                this.fracturedPrepared = undefined;
                this.fracturedResult = undefined;
                this.prepareJob = undefined;
                this.finishJob = undefined;
                this.corridor = undefined;
                this.contactProbe = undefined;
                if (e.formationV2 && this.state.settings.diagnostics)
                    this.notify(`[Venue diagnóstico] ${e.id}: plan confirmado, ${e.cells.length} destinos; formación al impacto.`);
                if (e.terrainFallback)
                    this.notify(MSG.terrainBodyOnly);
                if (e.randomSite && (!e.formationV2 || this.state.settings.diagnostics))
                    this.notify(`[Venue] Sitio aleatorio listo: ${keyOf(e.center)}. ${MSG.globalSite}`);
                return;
            }
            const p = next.value, current = this.port.read(e.dimension, add(e.center, p));
            const valid = e.terrainPolicy ? true : e.adaptiveTerrain ? inspectTerrainBlock(current.type) !== 'unsafe' : p.y < 0 ? NATURAL.has(current.type) : AIR.has(current.type);
            if (!valid) {
                this.notify(`${MSG.unsafe} (${current.type}; ${p.x},${p.y},${p.z} respecto al centro)`);
                this.finish(e, false, e.randomSite === true);
                return;
            }
            this.surveyed.set(keyOf(p), current);
        }
    }
    beginFall(e) {
        if (e.randomMode === 'distant' && !isDistantSite(e.center, this.overworldPositions())) {
            this.notify(MSG.randomDistanceChanged);
            this.finish(e, false, true);
            return;
        }
        if (!e.impactV3 && this.port.occupied(e)) {
            this.notify(MSG.occupied);
            this.finish(e, false);
            return;
        }
        e.phase = "falling";
        if (e.contactDestruction)
            e.deadline = Date.now() + LIMITS.maxPreparationMs;
        this.save();
        this.randomSearch = undefined;
        this.showFall(e);
    }
    showFall(e) {
        if (e.contactDestruction) {
            if (e.fluidHandoff)
                this.advanceClear(e, 0);
            else
                this.advanceFormation(e, 0);
            if (e.phase !== 'falling' || (e.fluidHandoff ? (e.clearCursor ?? 0) < clearEnd(e, 0) : e.cursor < this.contactEnd(e, 0)))
                return;
        }
        e.visualTick = system.currentTick;
        this.save();
        eventNotice(MSG.warning);
        const entity = spawnVisual(e, this.state.settings.camera);
        e.visualId = entity.id;
        this.save();
        recordVenueEventStart('meteor', e.id);
    }
    fall(e) {
        if (e.contactDestruction && !e.visualId) {
            this.showFall(e);
            return;
        }
        if (e.contactDestruction) {
            const next = (e.sceneElapsed ?? 0) + 1;
            if (e.fluidHandoff)
                this.advanceClear(e, next);
            else
                this.advanceFormation(e, next);
            if (e.phase !== 'falling')
                return;
            const ready = e.fluidHandoff ? (e.clearCursor ?? 0) >= clearEnd(e, next) : e.cursor >= this.contactEnd(e, next);
            if (ready)
                e.sceneElapsed = next;
        }
        tickVisual(e);
        if (!e.impactV3 && this.port.occupied(e)) {
            this.notify(MSG.occupied);
            this.cancel();
            return;
        }
        const elapsed = elapsedForEvent(e, system.currentTick - (e.visualTick ?? system.currentTick));
        if (e.formationV2 && !e.contactDestruction && elapsed < impactTick(e)) {
            this.advanceFormation(e, elapsed);
            if (e.phase !== 'falling')
                return;
        }
        if (elapsed < impactTick(e))
            return;
        // Estado antes del sonido: un reinicio no repite el estallido.
        e.phase = "building";
        this.save();
        impactSound(e);
        if (e.impactV3) {
            if (!e.impactApplied) {
                if (e.fluidHandoff) {
                    e.impactApplied = true;
                    e.contactImpactTick = system.currentTick;
                    this.save();
                }
                applyImpact(e, this.state.settings.knockback, this.state.settings.diagnostics);
            }
            return;
        }
        if (this.state.settings.knockback)
            for (const player of nearby(e, 20)) {
                try {
                    if (!this.port.safePush(player, e) && e.presentationV2)
                        player.sendMessage(MSG.pushOmitted);
                }
                catch { /* Se omite empuje incierto. */ }
            }
    }
    build(e) {
        if (e.contactDestruction)
            e.sceneElapsed = (e.sceneElapsed ?? 0) + 1;
        tickVisual(e);
        if (e.formationV2 && (elapsedForEvent(e, system.currentTick - (e.visualTick ?? system.currentTick)) >= formationCameraReleaseTick(e) || e.visualComplete) && !e.clueAnnounced) {
            e.clueAnnounced = true;
            this.save();
            eventNotice(impactMessage(e.clue.x, e.clue.z));
        }
        if (!e.impactV3 && this.port.occupied(e)) {
            this.notify(MSG.occupied);
            this.cancel();
            return;
        }
        const covered = prepareFormationVisual(e);
        if (covered && (!e.fluidHandoff || visualSettled(e))) {
            this.advanceConfirmedClear(e);
            this.advanceFormation(e);
        }
        if (e.phase !== 'building')
            return;
        if (e.contactDestruction && !e.visualComplete && e.cursor >= (e.contactPlan?.bodyEnd ?? e.cells.length) && completeVisual(e, this.state.settings.diagnostics)) {
            // Confirmar el relevo antes de quitar la entidad. La cola del cráter sigue por presupuesto.
            e.visualComplete = true;
            this.save();
            this.port.removeVisual(e);
            if (e.fluidHandoff)
                finishSceneCamera(e);
            else
                clearCameras();
            if (!e.clueAnnounced) {
                e.clueAnnounced = true;
                this.save();
                eventNotice(impactMessage(e.clue.x, e.clue.z));
            }
        }
        if (e.cursor === e.cells.length && (!e.formationV2 || e.clueAnnounced) && (e.visualComplete || completeVisual(e, this.state.settings.diagnostics))) {
            const now = Date.now(), definition = this.registry.get(e.type);
            e.hadImpact = true;
            e.impactAt = now;
            e.sealUntil = now + (e.short ? LIMITS.shortSealMs : definition.sealMs);
            e.expiresAt = now + (e.short ? LIMITS.shortDurationMs : definition.durationMs);
            e.phase = "sealed";
            this.save();
            this.port.removeVisual(e);
            if (!e.fluidHandoff)
                clearCameras();
            if (!e.clueAnnounced)
                eventNotice(impactMessage(e.clue.x, e.clue.z));
        }
    }
    contactEnd(e, tick) {
        let end = 0;
        for (const gate of e.contactPlan?.gates ?? []) {
            if (gate.tick > tick)
                break;
            end = gate.end;
        }
        return end;
    }
    /** Aire/líquido ya despejado no necesita ocupar una plaza de escritura.
     * Releer siempre: no saltar un bloque que apareció después del despeje.
     * Conserva orden, presupuesto compartido y un único delta de confirmación. */
    advanceConfirmedClear(e) {
        if (!e.fluidHandoff || e.phase !== 'building' || e.pendingEnd > e.cursor)
            return;
        let count = 0;
        while (e.cursor < e.cells.length && count < LIMITS.confirmedCellsPerTick && this.port.budget.remaining > 0) {
            const cell = e.cells[e.cursor];
            if (!cell.cleared || !cell.intermediate || !sameBlock(cell.after, cell.intermediate) ||
                (cell.after.type !== 'minecraft:air' && !liquidKind(cell.after.type)))
                break;
            const current = this.port.read(e.dimension, cell.p);
            if (!sameBlock(current, cell.after) && !sameLiquid(current, cell.after))
                break;
            cell.touched = true;
            e.cursor++;
            count++;
        }
        if (count) {
            e.pendingEnd = e.cursor;
            this.saveFormation(e);
        }
    }
    advanceClear(e, throughTick) {
        if (e.groupedClear) {
            this.advanceGroupedClear(e, throughTick);
            return;
        }
        const plan = e.clearPlan;
        if (!plan)
            throw Error('Falta el plan de despeje');
        const end = clearEnd(e, throughTick);
        let count = 0;
        while (e.clearCursor < end && count < (e.fluidHandoff ? LIMITS.fluidCellsPerTick : LIMITS.contactCellsPerTick) && this.port.budget.remaining >= 10 && (count < LIMITS.contactCellsPerTick || this.workSlice.available())) {
            const ordinal = e.clearCursor, index = plan.indices[ordinal], cell = e.cells[index], target = cell.intermediate;
            const current = this.port.read(e.dimension, cell.p);
            const already = sameBlock(current, target) || sameLiquid(current, target);
            if (!sameBlock(current, cell.before) && !sameLiquid(current, cell.before)) {
                if (already || naturalLeafChange(cell.before, current) || naturalVineChange(cell.before, current) || naturalSoilChange(cell.before, current) || e.aquaticPlants && naturalAquaticChange(cell.before, current)) {
                    // Cambio previo ajeno/natural: no restaurarlo como si lo hubiera retirado Venue.
                    cell.before = current;
                    this.formationRebases.set(index, current);
                    e.clearPendingEnd = ordinal + 1;
                    this.saveFormation(e);
                }
                else {
                    this.conflict(e, `Celda modificada antes del despeje: ${keyOf(cell.p)} (${cell.before.type} -> ${current.type})`, 'rollback');
                    return;
                }
            }
            if (!already) {
                const safe = excavationSupportSafe(e, this.port, cell.p, target, e.impactV3 === true);
                if (safe === undefined)
                    break;
                if (!safe) {
                    if (e.reason !== MSG.craterSupportWaiting) {
                        e.reason = MSG.craterSupportWaiting;
                        this.save();
                        clearCameras();
                        this.notify(e.reason);
                    }
                    break;
                }
                if (e.reason === MSG.craterSupportWaiting) {
                    e.reason = undefined;
                    this.notify(MSG.impactResumed);
                }
                this.port.guardWrite(e, cell.p, current);
                e.clearPendingEnd = ordinal + 1;
                e.hadWrites = true;
                this.saveFormation(e);
                protectCleanupSupport(e, cell.p);
                this.port.write(e.dimension, cell.p, target);
                const readback = this.port.read(e.dimension, cell.p);
                if (!sameBlock(readback, target) && !sameLiquid(readback, target))
                    throw Error('Despeje intermedio no confirmado');
            }
            cell.cleared = true;
            e.clearCursor = ordinal + 1;
            e.clearPendingEnd = e.clearCursor;
            count++;
            if (e.fluidHandoff && count === LIMITS.contactCellsPerTick)
                this.workSlice.start(LIMITS.fluidSliceMs);
        }
        if (count) {
            // Aire definitivo del corredor ya está confirmado. No volver a recorrerlo
            // como una cola de construcción mientras el actor espera en el suelo.
            while (e.cursor < e.cells.length) {
                const cell = e.cells[e.cursor];
                if (!cell.cleared || !cell.intermediate || !sameBlock(cell.after, cell.intermediate))
                    break;
                cell.touched = true;
                e.cursor++;
            }
            e.pendingEnd = e.cursor;
            this.saveFormation(e);
        }
    }
    /** Una sola llamada nativa por tick y destino homogéneo. Todas las guardias se
     * releen en este turno; preparar un grupo no autoriza usar un sondeo anterior. */
    advanceGroupedClear(e, throughTick) {
        if (this.groupedTicks.get(e) === system.currentTick)
            return;
        const began = Date.now(), tick = system.currentTick;
        const plan = e.clearPlan;
        if (!plan)
            throw Error('Falta el plan de despeje agrupado');
        const window = clearGroupWindow(e, clearEnd(e, throughTick));
        if (!window)
            return;
        const priorPending = e.clearPendingEnd ?? window.start, target = window.target;
        const staged = [];
        const changedNaturally = (before, current) => naturalLeafChange(before, current) || naturalVineChange(before, current) ||
            naturalSoilChange(before, current) || naturalBambooChange(before, current) || e.aquaticPlants && naturalAquaticChange(before, current);
        let blockedSupport = false;
        const conflictReason = this.port.withReadCache(() => {
            for (let ordinal = window.start; ordinal < window.end; ordinal++) {
                // Peor caso de apoyo: consulta + 14 lecturas; además seis vecinos,
                // lectura actual y una lectura de confirmación por miembro ya preparado.
                if (this.port.budget.remaining < staged.length + 24)
                    break;
                const index = plan.indices[ordinal], cell = e.cells[index], current = this.port.read(e.dimension, cell.p);
                const already = matchesClear(current, target), wasPending = ordinal < priorPending;
                const original = matchesClear(current, cell.before);
                // Aire/líquido dentro de una intención anterior puede proceder de una
                // llamada parcial: no rebajar before ni perder el dato de restauración.
                const rebase = !original && !(wasPending && already);
                if (rebase && !already && !changedNaturally(cell.before, current)) {
                    if (this.state.settings.diagnostics && cell.before.type === current.type)
                        console.warn(`[Venue diagnóstico] ${e.id}: ${keyOf(cell.p)} ${current.type}; estados ${JSON.stringify(cell.before.states)} -> ${JSON.stringify(current.states)}`);
                    return `Celda modificada antes del despeje agrupado: ${keyOf(cell.p)} (${cell.before.type} -> ${current.type})`;
                }
                if (!already) {
                    const safe = excavationSupportSafe(e, this.port, cell.p, target, e.impactV3 === true);
                    if (safe === undefined)
                        break;
                    if (!safe) {
                        blockedSupport = true;
                        break;
                    }
                    this.port.guardWrite(e, cell.p, current);
                }
                staged.push({ ordinal, entry: { index, p: cell.p, before: current }, rebase, write: !already, wasPending });
            }
            return undefined;
        }); // Se descarta ANTES de publicar intención, llamar fill o leer su resultado.
        if (conflictReason !== undefined) {
            this.markUncertain(e);
            this.conflict(e, conflictReason, 'rollback');
            return;
        }
        if (blockedSupport && e.reason !== MSG.craterSupportWaiting) {
            e.reason = MSG.craterSupportWaiting;
            this.save();
            clearCameras();
            this.notify(e.reason);
        }
        if (!staged.length)
            return;
        const writes = staged.filter(step => step.write).map(step => step.entry);
        const intentEnd = Math.max(priorPending, staged.at(-1).ordinal + 1);
        for (const step of staged)
            if (step.rebase) {
                e.cells[step.entry.index].before = step.entry.before;
                this.formationRebases.set(step.entry.index, step.entry.before);
            }
        e.clearPendingEnd = intentEnd;
        if (writes.length)
            e.hadWrites = true;
        this.saveFormation(e); // Toda la lista incierta antes de cualquier efecto del motor.
        let returned, failure, nativeMs = 0;
        if (writes.length)
            try {
                for (const step of writes)
                    protectCleanupSupport(e, step.p);
                this.groupedTicks.set(e, tick);
                const nativeStart = Date.now();
                try {
                    returned = clearReceipt(writes, this.port.fillClear(e, writes, target));
                }
                finally {
                    nativeMs = Date.now() - nativeStart;
                }
            }
            catch (error) {
                failure = error;
            }
        let prefix = true, confirmed = 0;
        for (const step of staged) {
            const cell = e.cells[step.entry.index], current = this.port.read(e.dimension, cell.p);
            if (matchesClear(current, target)) {
                // El motor puede retirar una planta por su física sin incluirla en el
                // resultado. Si NO había intención anterior ni recibo, no apropiarla.
                if (step.write && !step.wasPending && returned && !returned.has(keyOf(cell.p))) {
                    cell.before = current;
                    this.formationRebases.set(step.entry.index, current);
                }
                cell.cleared = true;
                confirmed++;
                if (prefix)
                    e.clearCursor = step.ordinal + 1;
            }
            else {
                prefix = false;
                if (!matchesClear(current, cell.before) && !changedNaturally(cell.before, current))
                    failure ??= Error(`Resultado ajeno tras despeje agrupado: ${keyOf(cell.p)} (${current.type})`);
            }
        }
        // Nunca reducir la ventana parcial a su cantidad de resultados: puede haber
        // huecos. La siguiente llamada concilia el sufijo por coordenada.
        e.clearPendingEnd = Math.max(intentEnd, e.clearCursor);
        while (e.cursor < e.cells.length) {
            const cell = e.cells[e.cursor];
            if (!cell.cleared || !cell.intermediate || !sameBlock(cell.after, cell.intermediate))
                break;
            cell.touched = true;
            e.cursor++;
        }
        e.pendingEnd = e.cursor;
        this.saveFormation(e);
        if (this.state.settings.diagnostics)
            console.warn(`[Venue diagnóstico] ${e.id}: grupo de despeje; tick=${tick}; rango=${window.start}-${staged.at(-1).ordinal + 1}; solicitados=${writes.length}; devueltos=${returned?.size ?? 'incierto'}; confirmados=${confirmed}; pendiente=${e.clearPendingEnd - e.clearCursor}; ms=${Date.now() - began}; fillMs=${nativeMs}; presupuesto=${this.port.budget.remaining}`);
        if (failure)
            throw failure;
        if (!blockedSupport && e.reason === MSG.craterSupportWaiting && e.clearCursor === intentEnd) {
            e.reason = undefined;
            this.save();
            this.notify(MSG.impactResumed);
        }
    }
    advanceFormation(e, throughTick = Infinity) {
        let eligibleEnd = e.cells.length;
        if (e.contactDestruction && Number.isFinite(throughTick))
            eligibleEnd = this.contactEnd(e, throughTick);
        else if (e.formationV2 && Number.isFinite(throughTick)) {
            let times = this.formationTimes.get(e);
            if (!times) {
                times = e.cells.map(c => formationContactTick({ p: { x: c.p.x - e.center.x, y: c.p.y - e.center.y, z: c.p.z - e.center.z } }, e));
                this.formationTimes.set(e, times);
            }
            eligibleEnd = e.cursor;
            while (eligibleEnd < e.cells.length && times[eligibleEnd] <= throughTick)
                eligibleEnd++;
        }
        if (e.cursor === eligibleEnd)
            return;
        const cost = e.adaptiveCrater ? 10 : e.terrainPolicy ? 9 : 3;
        const checkedCount = e.contactDestruction ? Math.min(e.fluidHandoff ? LIMITS.fluidCellsPerTick : LIMITS.contactCellsPerTick, eligibleEnd - e.cursor, Math.floor((this.port.budget.remaining - 1) / cost)) : Math.min(3, eligibleEnd - e.cursor);
        if (checkedCount <= 0)
            return;
        if (e.contactDestruction && !e.fluidHandoff && !e.impactApplied && e.cells.slice(e.cursor, eligibleEnd).some(c => c.kind === 'meteor')) {
            e.impactApplied = true;
            e.contactImpactTick = system.currentTick;
            this.save();
            applyImpact(e, this.state.settings.knockback, this.state.settings.diagnostics);
        }
        if (e.impactV3) {
            if (!clearConstruction(e, this.port, this.state.settings.knockback, checkedCount)) {
                if (e.reason !== MSG.impactWaiting) {
                    e.reason = MSG.impactWaiting;
                    this.save();
                    clearCameras();
                    this.notify(MSG.impactWaiting);
                }
                return;
            }
            if (e.reason === MSG.impactWaiting) {
                e.reason = undefined;
                this.save();
                this.notify(MSG.impactResumed);
            }
        }
        // Política libre: seis vecinos comprobados antes de mutar. Todo en el mismo presupuesto.
        const end = Math.min(eligibleEnd, e.cursor + Math.floor(this.port.budget.remaining / cost), e.cursor + (e.contactDestruction ? checkedCount : 8));
        if (end > e.cursor) {
            if (!e.adaptiveCrater) {
                e.pendingEnd = end;
                e.hadWrites = true;
                this.save();
            }
            const start = e.cursor;
            // Mantener la ventana de intención válida también entre celdas ya
            // despejadas: una pausa/conflicto puede consolidar el registro en mitad del lote.
            for (; e.cursor < end; e.cursor++, e.pendingEnd = Math.max(e.pendingEnd, e.cursor)) {
                if (e.fluidHandoff && e.cursor - start === LIMITS.contactCellsPerTick)
                    this.workSlice.start(LIMITS.fluidSliceMs);
                if (this.port.budget.remaining < cost || e.fluidHandoff && e.cursor - start >= LIMITS.contactCellsPerTick && !this.workSlice.available())
                    break;
                const cell = e.cells[e.cursor];
                const current = this.port.read(e.dimension, cell.p);
                let decision = e.formationV2 && sameLiquid(current, cell.after) ? 'already' : reconcileWrite(cell, current);
                if (decision === 'conflict' && e.terrainPolicy === 'body_on_surface' && !cell.touched && (naturalLeafChange(cell.before, current) || (e.fluidHandoff && (naturalVineChange(cell.before, current) || naturalSoilChange(cell.before, current) || e.aquaticPlants && naturalAquaticChange(cell.before, current))))) {
                    // Rebase limitado de física vegetal. Confirmar antes de escribir para no resucitar hojas ni duplicar drops.
                    cell.before = current;
                    if (e.formationV2) {
                        this.formationRebases.set(e.cursor, current);
                        e.pendingEnd = e.cursor + 1;
                        this.saveFormation(e);
                    }
                    else
                        this.save();
                    decision = reconcileWrite(cell, current);
                }
                // Sin intención previa, una roca ajena del mismo tipo no pasa a ser propiedad del evento.
                if (e.formationV2 && !cell.touched && e.pendingEnd <= e.cursor && decision === 'already' && cell.after.type !== 'minecraft:air' && !liquidKind(cell.after.type) && !sameBlock(cell.before, cell.after))
                    decision = 'conflict';
                if (e.adaptiveCrater && !cell.cleared && (!e.formationV2 || e.pendingEnd <= e.cursor) && !cell.touched && decision === 'already' && (cell.after.type === 'minecraft:air' || liquidKind(cell.after.type))) {
                    // La celda ya estaba vacía/inundada antes de nuestra primera escritura.
                    // Guardarlo evita que rollback reponga una extracción ajena como si fuera propia.
                    cell.before = current;
                    e.pendingEnd = e.cursor + 1;
                    if (e.formationV2)
                        this.formationRebases.set(e.cursor, current);
                    this.saveFormation(e);
                    continue;
                }
                if (decision === "conflict") {
                    this.markUncertain(e);
                    this.conflict(e, `Celda modificada: ${keyOf(cell.p)} (${cell.before.type} -> ${current.type})`, "rollback");
                    return;
                }
                if (decision === "write") {
                    if (e.adaptiveCrater && (cell.after.type === 'minecraft:air' || liquidKind(cell.after.type))) {
                        const safe = excavationSupportSafe(e, this.port, cell.p, cell.after, e.impactV3 === true);
                        if (safe === undefined)
                            break;
                        if (!safe) {
                            if (e.reason !== MSG.craterSupportWaiting) {
                                e.reason = MSG.craterSupportWaiting;
                                this.save();
                                clearCameras();
                                this.notify(e.reason);
                            }
                            break;
                        }
                        if (e.reason === MSG.craterSupportWaiting) {
                            e.reason = undefined;
                            this.notify(MSG.impactResumed);
                        }
                    }
                    this.port.guardWrite(e, cell.p, current);
                    if (e.adaptiveCrater) {
                        e.pendingEnd = e.cursor + 1;
                        e.hadWrites = true;
                        this.saveFormation(e);
                    }
                    if (e.adaptiveCrater && (cell.after.type === 'minecraft:air' || liquidKind(cell.after.type)))
                        protectCleanupSupport(e, cell.p);
                    this.port.write(e.dimension, cell.p, cell.after);
                    const readback = this.port.read(e.dimension, cell.p);
                    if (!sameBlock(readback, cell.after) && !(e.adaptiveCrater && sameLiquid(readback, cell.after)))
                        throw Error("Escritura de bloque no confirmada");
                }
                cell.touched = true;
            }
            // Un rebase observado y confirmado puede quedar en la celda que pausó por apoyo/presupuesto.
            // Mantener esa intención enlazada evita publicar un delta cuyo rebase quede fuera del rango.
            e.pendingEnd = e.cursor + (e.formationV2 && this.formationRebases.has(e.cursor) ? 1 : 0);
            this.saveFormation(e);
        }
    }
    active(e) {
        const now = Date.now(), action = lifecycle(e, now);
        if (action === "expire") {
            e.phase = "cleaning";
            e.cleanupCursor = 0;
            this.save();
            eventNotice(MSG.closing);
            return;
        }
        if (action === "open") {
            for (const cell of e.cells) {
                if (cell.after.type !== IDS.core)
                    continue;
                if (this.port.budget.remaining < 3)
                    return;
                const current = this.port.read(e.dimension, cell.p);
                if (!owns(current, e.slot) || current.states[IDS.open] === true)
                    continue;
                if (e.terrainPolicy && (isProtectedTerrainBlock(current) || current.preserve)) {
                    this.conflict(e, `El núcleo ahora contiene datos protegidos: ${keyOf(cell.p)}`, 'cleaning');
                    return;
                }
                const opened = { type: IDS.core, states: { ...current.states, [IDS.open]: true } };
                this.port.write(e.dimension, cell.p, opened);
                if (!sameBlock(this.port.read(e.dimension, cell.p), opened))
                    throw Error("Apertura no confirmada");
            }
            e.phase = "open";
            this.save();
            eventNotice(MSG.opened);
        }
        if (!e.warned && now >= (e.expiresAt ?? Infinity) - (e.short ? 10_000 : 60_000)) {
            e.warned = true;
            this.save();
            eventNotice(MSG.closing);
        }
        if (system.currentTick % 160 === 0)
            ambient(e);
    }
    cleanup(e) {
        this.port.removeVisual(e);
        const rollback = e.phase === "rollback";
        while (e.cleanupCursor < e.cells.length && this.port.budget.remaining >= (e.terrainPolicy ? 10 : 4)) {
            const index = e.cells.length - 1 - e.cleanupCursor, cell = e.cells[index];
            if (!cell.touched && !cell.cleared) {
                e.cleanupCursor++;
                continue;
            }
            const current = this.port.read(e.dimension, cell.p), decision = cleanupDecision(cell, current, e.slot, rollback, e.terrainEnvironment, e.terrainPolicy === 'body_on_surface', e.adaptiveCrater === true, e.formationV2 === true, index < e.cursor);
            if (decision === "conflict") {
                this.conflict(e, `Revisar ${keyOf(cell.p)} (${cell.before.type} -> ${current.type})`, rollback ? "rollback" : "cleaning");
                return;
            }
            if (decision !== "skip") {
                const target = decision === "restore" ? cell.before : cell.cleanupTarget ?? { type: "minecraft:air", states: {} };
                if (!cleanupCellClear(e, this.port, cell.p, target)) {
                    if (e.reason !== MSG.cleanupCellWaiting) {
                        e.reason = MSG.cleanupCellWaiting;
                        this.save();
                        this.notify(e.reason);
                    }
                    return;
                }
                if (owns(current, e.slot)) {
                    const safe = cleanupSupportSafe(e, this.port, cell.p, target);
                    if (safe === undefined)
                        return;
                    if (!safe) {
                        if (e.reason !== MSG.cleanupSupportWaiting) {
                            e.reason = MSG.cleanupSupportWaiting;
                            this.save();
                            this.notify(e.reason);
                        }
                        return;
                    }
                }
                if (e.reason === MSG.cleanupCellWaiting || e.reason === MSG.cleanupSupportWaiting)
                    e.reason = undefined;
                this.port.guardWrite(e, cell.p, current);
                if (owns(current, e.slot))
                    protectCleanupSupport(e, cell.p);
                this.port.write(e.dimension, cell.p, target);
                const readback = this.port.read(e.dimension, cell.p);
                if (!sameBlock(readback, target) && !sameLiquid(readback, target) && !(e.terrainPolicy === 'body_on_surface' && naturalLeafChange(target, readback)) && !(e.fluidHandoff && naturalVineChange(target, readback)) && !(e.aquaticPlants && naturalAquaticChange(target, readback)))
                    throw Error("Retirada no confirmada");
            }
            e.cleanupCursor++;
        }
        this.save();
        if (e.cleanupCursor === e.cells.length)
            this.finish(e, true);
    }
    finish(e, announce, keepRandom = false) {
        this.port.removeVisual(e);
        clearCameras();
        this.port.unload(e);
        this.state.event = undefined;
        this.save();
        this.loadedId = undefined;
        this.survey = undefined;
        this.sceneDraft = undefined;
        this.fracturedPrepared = undefined;
        this.fracturedResult = undefined;
        this.prepareJob = undefined;
        this.finishJob = undefined;
        this.contactProbe = undefined;
        this.corridor = undefined;
        this.surveyed.clear();
        if (!keepRandom)
            this.randomSearch = undefined;
        if (announce)
            this.notify(e.hadImpact ? (e.adaptiveCrater ? MSG.cleanedAdaptiveCrater : e.terrainPolicy === 'body_on_surface' ? MSG.cleanedSurface : e.terrainEnvironment === 'water' || e.terrainEnvironment === 'lava' ? MSG.cleanedWet : MSG.cleaned) : MSG.rolledBack);
    }
    breakBlock(event) {
        const e = this.state.event, b = event.block, p = event.player;
        const mine = [IDS.rock, IDS.core].includes(b.typeId);
        if (mine) {
            if (this.fault) {
                event.cancel = true;
                this.limited(p, MSG.recovery);
                return;
            }
            const reason = canMine(b.typeId, Number(b.permutation.getAllStates()[IDS.slot] ?? 0), event.itemStack?.typeId, e, Date.now());
            if (reason !== "allow") {
                event.cancel = true;
                this.limited(p, reason === "tool" ? MSG.tool : reason === "sealed" ? sealedMessage(Math.max(0, Math.ceil(((e?.sealUntil ?? Date.now()) - Date.now()) / 1000))) : MSG.reserved);
            }
        }
        if (e && !["sealed", "open"].includes(e.phase) && inCylinder(b.location, p.dimension.id, e, 11)) {
            event.cancel = true;
            this.limited(p, MSG.reserved);
        }
    }
    /** Misma protección general que ya regía armas vanilla; también consultada por activas. */
    isCombatProtected(victim, attacker) {
        if (!(victim instanceof Player))
            return false;
        const e = this.state.event;
        return riftBlocksCombat(victim, attacker) || isCameraActive(victim) || !!e && (inCylinder(victim.location, victim.dimension.id, e) ||
            (attacker instanceof Player && inCylinder(attacker.location, attacker.dimension.id, e)));
    }
    registerSafety() {
        world.beforeEvents.playerBreakBlock.subscribe(e => this.breakBlock(e));
        world.beforeEvents.playerInteractWithBlock.subscribe(event => {
            const e = this.state.event;
            if (e && !["sealed", "open"].includes(e.phase) && inCylinder(event.block.location, event.player.dimension.id, e, 11))
                event.cancel = true;
            if (event.block.typeId === IDS.core && e && Date.now() < (e.sealUntil ?? Infinity))
                this.limited(event.player, sealedMessage(Math.max(0, Math.ceil(((e.sealUntil ?? Date.now()) - Date.now()) / 1000))));
        });
        world.beforeEvents.entityHurt.subscribe(event => {
            protectImpactFall(event);
            const victim = event.hurtEntity, attacker = event.damageSource.damagingEntity;
            if (ownImpactDamage(event))
                return; // No se revoca una cancelación de otro addon.
            if (this.isCombatProtected(victim, attacker))
                event.cancel = true;
        });
        world.afterEvents.playerPlaceBlock.subscribe(({ block }) => {
            if (![IDS.rock, IDS.core].includes(block.typeId))
                return;
            // El bloque del jugador nunca conserva la propiedad del evento.
            const states = { ...block.permutation.getAllStates(), [IDS.slot]: 0 };
            for (const key of SURFACE_STATE_IDS)
                states[key] = 0;
            states[IDS.readable] = false;
            if (block.typeId === IDS.core)
                states[IDS.open] = false;
            block.setPermutation(BlockPermutation.resolve(block.typeId, states));
        });
    }
    menuStatus() {
        if (this.fault)
            return MSG.recovery;
        const { event, settings } = this.state;
        return `Venue ${VERSION} · Impacto Astral\n${event ? PHASE_LABELS[event.phase] : this.isSearching() ? 'Buscando sitio a 128–256 bloques' : 'Sin evento activo'}\n${event ? '' : `Evento ${settings.enabled ? 'ON' : 'OFF'} · Cámara ${settings.camera ? 'ON' : 'OFF'}\n${settings.site ? 'Parcela: ' + keyOf(settings.site.center) : 'Usa «Autorizar parcela aquí».'}\n`}${(event ? event.impactV3 : true) ? 'Impacto letal por distancia; PvP bloqueado.' : 'Laboratorio: daño a jugadores bloqueado en el área.'}`;
    }
    status() {
        if (this.fault)
            return `${MSG.recovery}\n${this.fault}`;
        const e = this.state.event, s = this.state.settings;
        return `Venue ${VERSION} · LABORATORIO\nEvento: ${s.enabled ? 'ON' : 'OFF'} · reducido: ${s.reduced ? 'ON' : 'OFF'}\nCámara: ${s.camera ? 'ON' : 'OFF'} · empuje: obligatorio · diagnóstico: ${s.diagnostics ? 'ON' : 'OFF'}\nMeteorito oficial · terreno y cráter adaptables · despeje al paso · relevo fluido\nParcela: ${s.site ? keyOf(s.site.center) : 'sin definir'}\n${e ? `${e.id}: ${e.phase} · ${e.randomSite ? 'aleatorio en ' + keyOf(e.center) + ' · ' : ''}presentación efectiva ${e.impactV3 ? 'V3' : e.presentationV2 ? 'V2' : 'V1'} · cráter ${e.adaptiveCrater ? 'adaptable' : 'anterior'} · formación ${e.formationV2 ? 'al impacto' : 'anterior'} · despeje ${e.contactDestruction ? 'al paso' : 'anterior'} · relevo ${e.fluidHandoff ? 'fluido' : 'anterior'}\nDespeje: ${e.clearCursor ?? 0}/${e.clearPlan?.indices.length ?? 0}; construcción: ${e.cursor}/${e.cells.length}; retirada: ${e.cleanupCursor}/${e.cells.length}\n${e.reason ?? (['cleaning', 'rollback'].includes(e.phase) ? 'Retirada por celdas; no exige abandonar los alrededores.' : '')}` : this.isSearching() ? MSG.randomSearching : 'Sin evento activo.'}\n${MSG.inventoryGate}`;
    }
}
