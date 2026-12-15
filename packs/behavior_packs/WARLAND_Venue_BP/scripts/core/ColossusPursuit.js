import { beyondRetaliation } from './ColossusCombat.js';
import { flatDistanceSquared } from './ColossusReach.js';
import { turn } from './ColossusSummon.js';
// Horizontal steering only. Each encounter retains its own step, terrain probe,
// escape manoeuvre and attack lock. No target position is written to the world.
const profiles = {
    geode_colossus: { radius: 4.5, turn: 6, offset: 32 },
    astral_centipede: { radius: 6, turn: 5, offset: 40 },
    gorilla: { radius: 3.5, turn: 12, offset: 38 },
    coastal_crab: { radius: 4, turn: 14, offset: 50 },
    golden_owl: { radius: 9, turn: 8, offset: 55 }
};
export const footworkTicks = 12;
export class ColossusPursuit {
    track;
    sampleAt = 0;
    repositionUntil = 0;
    // Remember the last viable side independently of the target's last known position.
    flank;
    recover(combat, now, connected) {
        combat.openRecovery(now, connected ? 12 : 20);
        // A cast can outlast both the sighting and the previous approach. Reacquire before stepping.
        this.track = undefined;
        return this.repositionUntil = combat.recoveryUntil + footworkTicks;
    }
    repositioning(now) { return now < this.repositionUntil; }
    /** Movement is independent of yaw. Each adapter validates the full footprint before committing
     * the first safe candidate. A failed step cannot turn, damage or advance the creature. */
    reposition(t, now, combat, attackers, visible, tryStep) {
        if (!this.repositioning(now))
            return false;
        const track = this.target(t, now, combat, attackers, visible);
        if (!track || track.hidden)
            return false;
        const x = track.aim.x - t.position.x, z = track.aim.z - t.position.z, distance = Math.hypot(x, z);
        const axis = distance < .05 ? { dx: t.dx, dz: t.dz } : { dx: x / distance, dz: z / distance };
        const profile = profiles[t.kind];
        const direct = Math.atan2(t.dx * axis.dz - t.dz * axis.dx, t.dx * axis.dx + t.dz * axis.dz) * 180 / Math.PI;
        const face = turn(t, Math.max(-profile.turn, Math.min(profile.turn, direct)));
        const preference = this.flank;
        const side = preference?.id === track.id && now < preference.until ? preference.side : track.side;
        // Give space at point blank, arc round a flanker, close on a distant attacker.
        const near = distance <= profile.radius;
        // A player who keeps attacking in the same pocket gets a deeper sidestep.
        // Terrain approval is still required for every individual step.
        const committed = near && track.committed;
        const stride = committed ? 1.75 : 1;
        const angle = committed ? 134 : near ? Math.min(130, 90 + (profile.radius - distance) * 16) : profile.offset;
        const distant = distance > profile.radius * 2.5;
        if (distant && tryStep(face, axis, 1))
            return true;
        for (const sign of [side, -side]) {
            if (!tryStep(face, turn(axis, sign * angle), stride))
                continue;
            track.side = sign;
            this.flank = { id: track.id, side: sign, until: now + 160 };
            return true;
        }
        return !distant && tryStep(face, near ? turn(axis, 180) : axis, 1);
    }
    target(t, now, combat, attackers, visible) {
        if (!combat?.enraged || !combat.presentation.ready || now < combat.recoveryUntil || !attackers.length) {
            this.track = undefined;
            return;
        }
        const at = t.position;
        let track = this.track;
        const previousId = track?.id;
        if (track && (now - track.seen > 24 || !attackers.some(p => p.id === previousId)))
            track = this.track = undefined;
        if (now >= this.sampleAt || !track) {
            // A hidden candidate never blocks a visible one. Check in order of
            // preference once per six ticks, bounded by the recent attacker roster.
            if (now < this.sampleAt)
                return;
            this.sampleAt = now + 6;
            const options = [];
            for (const p of attackers) {
                if (!combat.recentHit(p.id, now) && !combat.atBody(p.id) || beyondRetaliation(p.location, at))
                    continue;
                const held = track?.id === p.id && now < track.hold && !combat.atBody(p.id);
                const cost = combat.targetCost(p.id, flatDistanceSquared(p.location, at)) - (held ? 5 : 0);
                options.push({ p, cost });
            }
            const selected = options.sort((a, b) => a.cost - b.cost).find(candidate => visible(candidate.p))?.p;
            if (!selected) {
                if (!track || !options.some(candidate => candidate.p.id === previousId)) {
                    this.track = undefined;
                    return;
                }
                track.hidden = true;
            }
            else {
                const pos = selected.location;
                // Update behaviour only on a valid sighting. A predicted point is never
                // evidence of a new dodge or a change of tactics behind an obstacle.
                const intent = combat.read(selected.id, pos, now, at);
                const committed = combat.pattern(selected.id, pos, now, 2, at) === 'melee';
                const intercept = intent === 'retreat' || intent === 'orbit';
                const aim = { ...combat.lead(selected.id, pos, now, intercept ? 12 : 8, intercept ? 2.6 : 1.8, at) };
                if (!track || track.id !== selected.id) {
                    const side = t.dx * (aim.z - at.z) - t.dz * (aim.x - at.x) < 0 ? -1 : 1;
                    track = this.track = { id: selected.id, aim, side, intent, committed, sideUntil: now + 48, hold: now + 26, seen: now, hidden: false };
                }
                else {
                    if (now >= track.sideUntil) {
                        track.side *= -1;
                        track.sideUntil = now + 48;
                    }
                    track.aim = aim;
                    track.seen = now;
                    track.hidden = false;
                    track.intent = intent;
                    track.committed = committed;
                }
            }
        }
        return track;
    }
    steer(t, now, combat, attackers, visible) {
        const track = this.target(t, now, combat, attackers, visible);
        if (!track)
            return;
        const at = t.position, profile = profiles[t.kind];
        const x = track.aim.x - at.x, z = track.aim.z - at.z, distance = Math.hypot(x, z);
        // The shoulder or snout can envelop a first-person camera on a close approach.
        // Back up along the already checked route instead of driving forward into the player.
        if (t.kind === 'geode_colossus' && !track.hidden && distance < 2.75 && t.dx * x + t.dz * z >= 0)
            return { angle: 0, heading: { dx: t.dx, dz: t.dz }, reverse: true };
        if (distance < .05)
            return;
        const direct = Math.atan2(t.dx * z - t.dz * x, t.dx * x + t.dz * z) * 180 / Math.PI;
        // Pursue distant archers, cut across a moving target at mid-range and
        // curve around close opponents instead of walking straight through them.
        const intent = track.hidden ? undefined : track.intent;
        const directPursuit = intent === 'retreat' || intent === 'archer';
        const offset = track.hidden ? 62 : directPursuit && distance > profile.radius ? 0 :
            intent === 'orbit' && distance > profile.radius * .75 ? 12 : distance > profile.radius * 2.5 ? 0 :
                distance > profile.radius ? profile.offset : 90 + Math.min(35, (profile.radius - distance) * 12);
        const desired = direct + track.side * offset;
        const angle = Math.max(-profile.turn, Math.min(profile.turn, (desired + 540) % 360 - 180));
        return { angle, heading: turn(t, angle) };
    }
}
