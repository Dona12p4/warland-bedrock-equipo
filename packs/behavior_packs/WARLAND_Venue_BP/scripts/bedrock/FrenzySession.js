import { Player, world } from '@minecraft/server';
import { enoughFrenzyTime, reserveFrenzy, retainsCoastalFinish } from '../core/FrenzyReserve.js';
import { owlReach } from '../core/ColossusReach.js';
import { coastalReach, coastalActivationRange } from '../core/CoastalCrab.js';
import { frenzyRest } from '../core/ColossusFrenzy.js';
import { acceptsColossusHit } from '../core/ColossusHealth.js';
import { actionBar, clearNotice } from './ActionBar.js';
import { colossusContactClear, isColossusTarget } from './ColossusReach.js';
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export class FrenzySession {
    combat;
    shown = 'idle';
    action = 0;
    last;
    pulseUntil = 0;
    surfacing = false;
    notice = new Map();
    constructor(t, combat, now) {
        this.combat = combat;
        const f = combat.frenzy;
        f.enabled = !!(t.duel && t.frenzy);
        f.repeat = t.frenzyCycles !== undefined;
        if (f.repeat && t.frenzyCycles) {
            // An interrupted, already booked cycle is never replayed on reload.
            // Start a full rest once when the previous end was not checkpointed.
            const left = t.frenzyReadyAt === undefined ? frenzyRest :
                Math.min(frenzyRest, Math.max(0, Math.ceil((t.frenzyReadyAt - Date.now()) / 50)));
            f.resumeRest(now, left);
            combat.recoveryUntil = now + Math.min(20, left);
        }
        else if (t.frenzyStage !== undefined) {
            f.used = true;
            combat.recoveryUntil = now + 20;
        }
    }
    hit(id, now, audit) {
        const c = this.combat;
        if (c.frenzy.state === 'pending') {
            c.frenzy.include(id);
            return;
        }
        if (c.frenzy.state !== 'idle' && c.frenzy.state !== 'spent')
            return;
        if (c.frenzy.hit(id, now, c.enraged)) {
            this.pulseUntil = now + 12;
            audit?.frenzyEvent(now, 'segundo golpe');
        }
        else if (c.frenzy.target === id && c.frenzy.since === now)
            audit?.frenzyEvent(now, 'umbral');
    }
    prepare(t, mob, hp, players, now, allowed, save, audit) {
        const f = this.combat.frenzy;
        if (!f.enabled)
            return;
        if (f.repeat && !f.onRest) {
            f.onRest = () => {
                t.frenzyReadyAt = Date.now() + frenzyRest * 50;
                save();
            };
            if (t.frenzyCycles && t.frenzyReadyAt === undefined)
                f.onRest();
        }
        if (!f.repeat && this.combat.presentation.beginning && f.primed(now)) {
            this.pulseUntil = now + 12;
            audit?.frenzyEvent(now, 'dos golpes recientes al rugir');
        }
        const stop = (reason) => {
            this.last = undefined;
            audit?.frenzyEvent(now, reason);
            f.cancel(now);
        };
        if (t.kind === 'coastal_crab') {
            // A late molt can delay the phase transition. Give the existing
            // rhythm one beat after the roar, once, without freezing active casts.
            if (this.surfacing && this.combat.presentation.ready && f.state === 'idle' && f.primed(now) &&
                enoughFrenzyTime(t, Date.now() + 16 * 50)) {
                this.combat.recoveryUntil = Math.max(this.combat.recoveryUntil, now + 16);
                audit?.frenzyEvent(now, 'respiro tras muda', 16);
            }
            this.surfacing = this.combat.presentation.roaring;
        }
        const prev = f.state;
        f.step(now);
        if (!f.active && f.state !== 'pending') {
            if (prev === 'pending')
                audit?.frenzyEvent(now, 'espera agotada');
            if (prev === 'ready')
                audit?.frenzyEvent(now, 'sin trayectoria');
            this.last = undefined;
            return;
        }
        const time = Date.now();
        if (!acceptsColossusHit(t, time) || hp.currentValue <= 1.0001)
            return stop('cierre');
        if (f.state === 'broken')
            return;
        if (f.state === 'pending' && !enoughFrenzyTime(t, time))
            return stop('reloj insuficiente');
        if (f.state === 'ready' && f.action === 2 && !retainsCoastalFinish(t, time))
            return stop('sin margen de recolocación');
        try {
            if (f.state === 'pending' && f.candidates.length) {
                // Re-evaluate only while waiting. No target switch after the warning.
                let closest = Infinity, choice;
                const at = t.position;
                const [radius, height, sourceY] = t.kind === 'golden_owl' ? [owlReach.feathers.maxTarget, 14, 3.7] :
                    t.kind === 'coastal_crab' ? [coastalActivationRange('brine'), coastalReach.brineLedge, .86] :
                        t.kind === 'geode_colossus' ? [11, 2.5, 1] : t.kind === 'astral_centipede' ? [16, 4, 1] : [32, 32, 1.6];
                for (const id of f.candidates) {
                    const p = players.find(candidate => candidate.id === id);
                    try {
                        if (!p || !isColossusTarget(p) || p.dimension.id !== mob.dimension.id || !allowed(mob, p) ||
                            !((p.getComponent('minecraft:health')?.currentValue ?? 0) > 0))
                            continue;
                        const pos = p.location;
                        if (Math.hypot(at.x - pos.x, at.z - pos.z) > radius || Math.abs(at.y - pos.y) > height)
                            continue;
                        const gap = this.combat.surfaceGap(t, pos);
                        if (gap >= closest || !colossusContactClear(mob.dimension, { ...at, y: at.y + sourceY }, p))
                            continue;
                        closest = gap;
                        choice = p;
                    }
                    catch {
                        continue;
                    } // A departing contributor must not disqualify the others.
                }
                f.waitingForSight = !choice;
                if (!choice) {
                    this.last = undefined;
                    return;
                }
                if (choice.id !== f.target) {
                    this.last = undefined;
                    f.target = choice.id;
                }
            }
            const target = players.find(p => p.id === f.target) ?? (f.target ? world.getEntity(f.target) : undefined);
            if (!(target instanceof Player) || !isColossusTarget(target) || target.dimension.id !== mob.dimension.id ||
                !((target.getComponent('minecraft:health')?.currentValue ?? 0) > 0) || !allowed(mob, target))
                return stop('objetivo ausente o protegido');
            const p = target.location;
            if (this.last && distance(this.last, p) > 9)
                return stop('salto de posición');
            this.last = p;
            if (!players.includes(target))
                players.push(target);
        }
        catch {
            return stop('objetivo no disponible');
        }
        if (f.state === 'ready' && f.action === 1)
            f.reserve = () => {
                const previous = t.frenzyCycles;
                try {
                    const healed = reserveFrenzy(t, hp, save, Date.now);
                    if (healed === undefined) {
                        audit?.frenzyEvent(now, 'reserva omitida');
                        return false;
                    }
                    audit?.frenzyEvent(now, 'curación', healed);
                    return true;
                }
                catch (error) {
                    audit?.frenzyEvent(now, 'reserva fallida');
                    console.warn('[Venue/frenesí] Falló la reserva o curación. ' + String(error));
                    return false;
                }
                finally {
                    // The checkpoint may have succeeded just before the engine refused
                    // the write. Suppress a second reservation even in this session.
                    if (f.repeat ? t.frenzyCycles !== previous : t.frenzyStage !== undefined)
                        f.used = true;
                }
            };
    }
    signal(mob, now, audit) {
        const f = this.combat.frenzy;
        if (!f.enabled)
            return 0;
        f.reserve = undefined;
        if (this.shown !== f.state || this.action !== f.action) {
            const prev = this.shown;
            this.shown = f.state;
            this.action = f.action;
            if (f.repeat && f.state === 'warning' && f.target)
                this.combat.focus(f.target);
            if (f.state !== 'idle')
                audit?.frenzyEvent(now, f.state, f.action);
            if (f.state === 'warning' || f.state === 'broken' || f.state === 'spent' && prev !== 'broken') {
                const nearby = mob.dimension.getPlayers({ location: mob.location, maxDistance: 40 });
                for (const p of nearby) {
                    const msg = f.state === 'warning' ? (p.id === f.target ? 'FRENESÍ · Esquiva los dos ataques' : 'FRENESÍ · Cuidado con el ataque') :
                        f.state === 'broken' ? 'POSTURA ROTA · Contraataca' : 'Frenesí terminado';
                    if (actionBar(p, 'defense', msg, now + (f.state === 'warning' ? 30 : f.state === 'broken' ? 60 : 20)))
                        this.notice.set(p, msg);
                }
            }
            if ((prev === 'warning' || prev === 'ready') && f.state === 'idle')
                this.clear();
        }
        return f.state === 'broken' ? 4 : f.state === 'warning' ? 2 : f.active ? 3 : now < this.pulseUntil ? 1 : 0;
    }
    clear() {
        for (const [p, msg] of this.notice)
            if (p.isValid)
                clearNotice(p, msg);
        this.notice.clear();
    }
}
