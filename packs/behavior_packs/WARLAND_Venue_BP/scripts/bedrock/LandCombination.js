import { turn } from '../core/ColossusSummon.js';
import { flatDistanceSquared } from '../core/ColossusReach.js';
import { inCircle, offset } from '../core/ColossusAbilities.js';
import { chargePlan, chargeContact, landCombo, shoulderTurn, signedTurn, viableFinish, wantsSequence } from '../core/LandCombination.js';
import { colossusContactClear, colossusParticle, isColossusTarget } from './ColossusReach.js';
import { dealLandContact } from './ColossusAbilities.js';
const bounded = (degrees) => Math.max(-landCombo.turnStep, Math.min(landCombo.turnStep, degrees));
/** One actor, one commitment and at most one follow-up. Transient like
 * the other active casts. Cancelling or reloading never replays a hit. */
export class LandCombination {
    state;
    ready = 0;
    first = true;
    get furious() { return !!this.state?.frenzy; }
    get occupied() { return !!this.state; }
    get action() { return this.state?.phase === 'charge' ? 'embestida' : undefined; }
    cancel() { this.state = undefined; }
    announce(c) {
        const { combat, t, now, mob } = c, f = combat.frenzy;
        if (this.occupied || !t.duel || (!combat.presentation.ready && !f.repeat) || f.state !== 'pending')
            return false;
        const p = c.attackers.find(p => p.id === f.target);
        const cent = t.kind === 'astral_centipede';
        if (!p || !isColossusTarget(p) || !c.allowed(mob, p) || !colossusContactClear(mob.dimension, offset(t.position, t, 0, 0, 1), p))
            return false;
        if (!inCircle(p.location, t.position, cent ? 16 : 11, cent ? 4 : 2.5))
            return false;
        const standing = cent && c.supported ? c.supported() : c.step(0, 0);
        if (!standing)
            return false;
        if (!f.start(now))
            return false;
        c.pose(false);
        return true;
    }
    start(c) {
        const { t, mob, combat, now } = c;
        const f = combat.frenzy, forced = f.state === 'ready' && f.action === 1;
        if (!t.duel || (!combat.presentation.ready && !(forced && f.repeat)) || this.state || (!forced && (now < this.ready || f.active || f.state === 'pending')) ||
            (t.kind !== 'geode_colossus' && t.kind !== 'astral_centipede'))
            return false;
        const cent = t.kind === 'astral_centipede';
        const origin = offset(t.position, t, 0, 0, 1);
        let best, cost = Infinity;
        for (const p of c.attackers) {
            if (forced && p.id !== f.target || !isColossusTarget(p) || !c.allowed(mob, p))
                continue;
            if (!inCircle(p.location, t.position, cent ? 16 : 11, cent ? 4 : 2.5))
                continue;
            const score = combat.targetCost(p.id, flatDistanceSquared(p.location, t.position));
            if (score >= cost || !colossusContactClear(mob.dimension, origin, p))
                continue;
            if (!forced && !wantsSequence(t.kind, this.first, combat.read(p.id, p.location, now, t.position)))
                continue;
            cost = score;
            best = p;
        }
        if (!best)
            return false;
        const pos = best.location, lead = combat.lead(best.id, pos, now, 30, cent ? 4 : 2.5, t.position);
        const aim = colossusContactClear(mob.dimension, origin, best, lead) ? lead : pos;
        this.ready = now + landCombo.retry;
        const plan = cent ? undefined : chargePlan(t.position, t, aim) ?? chargePlan(t.position, t, pos);
        let reverse = false;
        if (cent) {
            const commit = forced ? () => f.commit(now) : undefined;
            if (!c.cast('emboscada', aim, commit)) {
                // A burrow needs a long, clear exit. An already grounded tail can
                // instead open at close range. Never retry a rejected reservation.
                if (!forced || f.state !== 'ready' || !viableFinish(t.kind, pos, t.position, t, 1) ||
                    c.supported && !c.supported() || !c.cast('latigazo', pos, commit))
                    return false;
                reverse = true;
            }
        }
        else if (!plan || forced && (!c.step(0, 0) || !f.commit(now)))
            return false;
        this.state = { reverse, frenzy: forced, target: best.id, phase: cent ? 'ambush' : 'charge', until: now + (plan?.windup ?? 0),
            remaining: plan?.distance ?? 0, heading: plan?.heading ?? { dx: t.dx, dz: t.dz }, side: 1, connected: false, hit: new Set() };
        this.ready = now + landCombo.interval;
        this.first = false;
        combat.focus(best.id);
        if (plan) {
            c.pose(false);
            this.warn(c, this.state);
        }
        return true;
    }
    // The full first clip owns its motion until completion, including the
    // stationary tail when a close-range frenzy has no legal tunnel.
    afterAmbush(now, connected, combat) {
        if (this.state?.phase !== 'ambush')
            return false;
        if (this.state.frenzy)
            combat.frenzy.finish(now);
        this.state.phase = 'pause';
        this.state.until = now + landCombo.pause;
        this.state.connected = connected;
        return true;
    }
    approach(c, target) {
        const { t } = c, p = target.location, r = Math.sqrt(flatDistanceSquared(p, t.position));
        if (r < .1)
            return;
        const h = { dx: (p.x - t.position.x) / r, dz: (p.z - t.position.z) / r };
        const angle = signedTurn(t, h);
        const move = Math.abs(angle) < 18 && r > 4.8 ? .24 : 0;
        if (c.step(bounded(angle), move))
            c.pose(!!move);
    }
    warn({ mob, t }, s) {
        for (let i = 1; i <= Math.ceil(s.remaining) + 3; i++) {
            const p = offset(t.position, s.heading, i, 0, .24);
            colossusParticle(mob.dimension, 'desplome_aviso', p);
        }
    }
    tick(c) {
        const s = this.state;
        if (!s)
            return;
        const { t, mob, now, combat } = c;
        const f = combat.frenzy;
        const stop = () => {
            this.cancel();
            c.pose(false);
            if (s.frenzy)
                f.cancel(now);
            else
                c.recovery(s.connected);
        };
        if (s.frenzy && !f.active)
            return stop();
        if (s.phase === 'ambush')
            return;
        // The optional 2.3 follow-up has not been announced yet. Keep the full
        // completed attack and its normal recovery; give queued fury priority.
        if (!s.frenzy && f.state === 'pending' && s.phase !== 'charge')
            return stop();
        const target = c.attackers.find(p => p.id === s.target);
        if (!target || (!combat.presentation.ready && !(s.frenzy && f.repeat)) || !isColossusTarget(target) || !c.allowed(mob, target))
            return stop();
        const canSee = () => colossusContactClear(mob.dimension, offset(t.position, t, 0, 0, 1), target);
        if (s.phase === 'charge') {
            // Blocked during the wind-up: keep the original reservation and play
            // one whole replacement clip. Never substitute a hit at the target.
            const blocked = () => {
                if (!s.frenzy || !f.repeat || !canSee())
                    return stop();
                c.pose(false);
                if (!s.moved) {
                    const aim = target.location;
                    const flank = viableFinish('geode_colossus', aim, t.position, t, 1) || viableFinish('geode_colossus', aim, t.position, t, -1);
                    if (!c.cast(flank ? 'desplome' : 'fracture', aim, () => f.state === 'attack'))
                        return stop();
                    s.phase = 'ambush';
                    return;
                }
                // A real charge already travelled. Finish it against the obstacle;
                // preserve the full pause and let a second warning choose the finale.
                f.finish(now);
                s.phase = 'pause';
                s.until = now + landCombo.pause;
            };
            if (now < s.until) {
                const angle = bounded(signedTurn(t, s.heading));
                if (Math.abs(angle) > .01 && !c.step(angle, 0))
                    return blocked();
                if ((s.until - now) % 6 < 2)
                    this.warn(c, s);
                return;
            }
            if (Math.abs(signedTurn(t, s.heading)) > .1)
                return blocked();
            const move = Math.min(s.remaining, landCombo.chargeStep);
            if (!c.step(0, move))
                return blocked();
            s.moved = true;
            c.pose(true);
            s.remaining -= move;
            const at = t.position, source = offset(at, t, 1.2, 0, 1.25);
            colossusParticle(mob.dimension, 'polvo_coloso', offset(at, t, -1, 0, .25));
            for (const p of mob.dimension.getPlayers({ location: at, maxDistance: 5.1 })) {
                if (s.hit.has(p.id) || !isColossusTarget(p) || !chargeContact(p.location, at, t, move) ||
                    !c.allowed(mob, p) || !colossusContactClear(mob.dimension, source, p))
                    continue;
                s.hit.add(p.id);
                if (dealLandContact(p, source, combat))
                    s.connected = true;
            }
            if (s.remaining > .001)
                return;
            if (s.frenzy)
                f.finish(now);
            c.pose(false);
            s.phase = 'pause';
            s.until = now + landCombo.pause;
            return;
        }
        const commit = s.frenzy ? () => f.commit(now) : undefined;
        // Once the first motion is over, seek a legal second warning. These
        // steps are harmless and the shared ready clock limits them to 40 ticks.
        const approach = () => s.frenzy ? this.approach(c, target) : stop();
        if (s.phase === 'pause') {
            if (now < s.until)
                return;
            const at = t.position, pos = target.location, source = offset(at, t, 0, 0, 1.1);
            if (!colossusContactClear(mob.dimension, source, target))
                return approach();
            if (t.kind === 'astral_centipede') {
                if (s.reverse) {
                    if (!inCircle(pos, at, 16, 4))
                        return approach();
                    // At most one full corridor probe per four ticks after a refusal.
                    if (!c.cast('emboscada', pos, commit)) {
                        s.until = now + 4;
                        return approach();
                    }
                }
                else if (!viableFinish(t.kind, pos, at, t, 1) || !c.cast('latigazo', pos, commit))
                    return approach();
                this.cancel();
                return;
            }
            const predicted = combat.lead(target.id, pos, now, 18, 1.25, at);
            const pivot = shoulderTurn(at, t, predicted) ?? shoulderTurn(at, t, pos);
            if (!pivot || !inCircle(pos, at, 4.2, 2.75)) {
                if (s.frenzy && c.cast('fracture', pos, commit)) {
                    this.cancel();
                    return;
                }
                return approach();
            }
            s.side = pivot.side;
            s.heading = turn(t, pivot.angle);
            s.phase = 'turn';
            s.until = now + landCombo.turnTicks;
        }
        const angle = signedTurn(t, s.heading);
        if (Math.abs(angle) > .01) {
            if (now >= s.until || !c.step(bounded(angle), 0)) {
                if (!s.frenzy || !f.repeat || !canSee())
                    return stop();
                const pos = target.location;
                const flank = viableFinish('geode_colossus', pos, t.position, t, 1) || viableFinish('geode_colossus', pos, t.position, t, -1);
                if (c.cast(flank ? 'desplome' : 'fracture', pos, commit)) {
                    this.cancel();
                    return;
                }
                return stop();
            }
            return;
        }
        // The target may have left or used cover during the pivot.
        if (!viableFinish('geode_colossus', target.location, t.position, t, s.side) ||
            !colossusContactClear(mob.dimension, offset(t.position, t, 0, 0, 1), target) ||
            !c.cast('desplome', target.location, commit)) {
            if (!s.frenzy)
                return stop();
            s.phase = 'pause';
            s.until = now + 2;
            return;
        }
        this.cancel();
    }
}
