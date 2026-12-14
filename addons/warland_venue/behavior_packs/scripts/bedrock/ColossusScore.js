import { colossusScoreSound, colossusScoreTrack, scoreSpecies, scoreTiming } from '../core/ColossusScore.js';
function stop(playback) {
    if (playback)
        try {
            playback.handle.stop();
        }
        catch { /* The listener may have left. */ }
}
function play(p, id, ticks, now, volume, location) {
    try {
        const handle = p.playSound(id, { location, volume, loopCount: 0 });
        return { handle, volume, until: now + ticks };
    }
    catch {
        return;
    }
}
function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}
const musicOwner = 'warland_venue:trial_music';
export class ColossusScore {
    preference;
    watching;
    session;
    retired;
    constructor(preference, watching = () => false) {
        this.preference = preference;
        this.watching = watching;
    }
    // Stop only Venue's handles for the viewer. Other players continue listening.
    suspend(p) {
        stop(this.session?.listeners.get(p.id)?.ambient);
        this.session?.listeners.delete(p.id);
        if (this.music.has(p.id))
            this.release(p);
    }
    music = new Map();
    release(p) {
        if (!p.isValid)
            return;
        try {
            if (p.getDynamicProperty(musicOwner) === true) {
                p.stopMusic();
                p.setDynamicProperty(musicOwner, undefined);
            }
            this.music.delete(p.id);
        }
        catch { /* Retry on the next zone update or spawn. */ }
    }
    recover(p) {
        this.release(p);
    }
    // Share the exact PvP boundary. Only the short cues use the eight closest listeners.
    syncZone(t, players) {
        const s = this.session;
        const track = t?.duel && t.phase === 'walk' && !t.closing && !t.coastLanding && s?.token === t.token && s.track ? colossusScoreTrack(s.track, t.kind) : undefined;
        const present = new Set();
        if (track)
            for (const p of players) {
                try {
                    if (!p.isValid || this.watching(p) || !this.preference(p).music)
                        continue;
                    present.add(p.id);
                    const current = this.music.get(p.id);
                    if (current?.track === track && current.player.isValid)
                        continue;
                    p.setDynamicProperty(musicOwner, true);
                    try {
                        p.playMusic(track, { loop: true, fade: current?.player.isValid ? .45 : 0, volume: s?.track === 'fury' ? .34 : .30 });
                    }
                    catch {
                        // A rejected first play must not stop an unrelated track on cleanup.
                        if (!current)
                            p.setDynamicProperty(musicOwner, undefined);
                        continue;
                    }
                    this.music.set(p.id, { player: p, track });
                }
                catch {
                    this.release(p);
                }
            }
        for (const [id, { player }] of this.music) {
            if (!player.isValid)
                this.music.delete(id);
            else if (!present.has(id))
                this.release(player);
        }
    }
    audience(mob) {
        const center = mob.location;
        return mob.dimension.getPlayers({ location: center, maxDistance: scoreTiming.hear, closest: scoreTiming.listeners });
    }
    visuals(t, mob, p, center, moment) {
        if (distance(p.location, center) > scoreTiming.watch)
            return;
        const { particle, radius, height } = scoreSpecies[t.kind];
        const size = moment === 'entry' ? radius : radius * .65;
        for (let i = 0; i < 4; i++) {
            const angle = i * Math.PI / 2 + (moment === 'entry' ? 0 : Math.PI / 4);
            const at = { x: center.x + Math.cos(angle) * size, y: center.y + height, z: center.z + Math.sin(angle) * size };
            if (mob.dimension.isChunkLoaded(at))
                p.spawnParticle('warland_venue:' + particle, at);
        }
    }
    accent(t, mob, p, now, moment, preferences) {
        const center = mob.location, range = distance(p.location, center);
        if (moment !== 'ambient' && preferences.particles)
            try {
                this.visuals(t, mob, p, center, moment);
            }
            catch { /* A missing visual must not swallow the entrance sound. */ }
        if (!preferences.ambient || range > scoreTiming.hear)
            return;
        const volume = (moment === 'ambient' ? .28 : .43) * Math.max(.22, 1 - range / 52);
        return play(p, colossusScoreSound(t.kind, moment), scoreTiming[moment], now, volume, center);
    }
    tick(t, mob, now, frame) {
        if (!t.duel || t.phase !== 'walk' || t.token === this.retired || !mob.isValid)
            return;
        if (this.session?.token !== t.token) {
            this.reset();
            const fresh = Date.now() - t.start < 15000;
            this.session = { token: t.token, nextPoll: now, nextAmbient: now + 126,
                quietUntil: now, coastalEntrance: !!t.coastLanding, entryAt: now, entryUntil: fresh ? now + 46 : undefined, ducked: false, listeners: new Map() };
        }
        const s = this.session;
        if (frame.telegraph) {
            s.quietUntil = now + scoreTiming.quiet;
            if (!s.ducked) {
                for (const listener of s.listeners.values()) {
                    stop(listener.ambient);
                    listener.ambient = undefined;
                }
                s.ducked = true;
            }
        }
        // The coastal shot retains its existing cues. Enter our mix once the landing is handed back.
        if (t.coastLanding)
            return;
        if (s.coastalEntrance) {
            s.coastalEntrance = false;
            s.entryAt = now + 12;
            s.entryUntil = now + 36;
            s.nextAmbient = now + 126;
        }
        // Let the first beats of the roar through. Keep the old loop running
        // until the next zone refresh, even if another warning follows it.
        if (!frame.enraged) {
            s.track = 'alert';
            s.furyAt = undefined;
        }
        else if (s.track === 'alert') {
            s.furyAt ??= now + scoreTiming.quiet;
            if (now >= s.furyAt)
                s.track = 'fury';
        }
        else
            s.track = 'fury';
        if (now < s.nextPoll)
            return;
        s.nextPoll = now + scoreTiming.poll;
        try {
            this.sample(t, mob, now, s);
        }
        catch { /* An audiovisual cue must never interrupt the encounter. */ }
    }
    sample(t, mob, now, s) {
        const quiet = now >= s.quietUntil;
        const entry = quiet && s.entryUntil !== undefined && now >= s.entryAt && now <= s.entryUntil;
        const ambient = quiet && !entry && now >= s.nextAmbient;
        const seen = new Set();
        let deliveredEntry = false, deliveredAmbient = false;
        for (const p of this.audience(mob)) {
            if (!p.isValid || this.watching(p))
                continue;
            seen.add(p.id);
            const listener = s.listeners.get(p.id) ?? {};
            try {
                const prefs = this.preference(p);
                if (!prefs.ambient) {
                    stop(listener.ambient);
                    listener.ambient = undefined;
                }
                if (listener.ambient && now >= listener.ambient.until)
                    listener.ambient = undefined;
                if (entry && (prefs.ambient || prefs.particles)) {
                    listener.ambient = this.accent(t, mob, p, now, 'entry', prefs);
                    deliveredEntry = true;
                }
                else if (ambient && prefs.ambient && !listener.ambient && !this.music.has(p.id)) {
                    listener.ambient = this.accent(t, mob, p, now, 'ambient', prefs);
                    deliveredAmbient ||= !!listener.ambient;
                }
            }
            catch { /* An individual optional effect cannot block the other listeners. */ }
            if (listener.ambient)
                s.listeners.set(p.id, listener);
            else
                s.listeners.delete(p.id);
        }
        for (const [id, listener] of s.listeners) {
            if (!seen.has(id)) {
                stop(listener.ambient);
                s.listeners.delete(id);
            }
        }
        if (quiet)
            s.ducked = false;
        if (deliveredEntry || s.entryUntil !== undefined && now > s.entryUntil)
            s.entryUntil = undefined;
        if (deliveredAmbient)
            s.nextAmbient = now + 164;
    }
    finish(t, mob, now, reason) {
        if (!t.duel || t.token === this.retired)
            return;
        const active = this.session?.token === t.token;
        if (active)
            this.reset();
        this.retired = t.token;
        if (!active || reason !== 'ended' || !mob?.isValid || t.coastLanding)
            return;
        try {
            for (const p of this.audience(mob)) {
                if (p.isValid && !this.watching(p))
                    try {
                        this.accent(t, mob, p, now, 'exit', this.preference(p));
                    }
                    catch { /* A disconnected listener does not prevent cleanup. */ }
            }
        }
        catch { /* The original entity may have unloaded. */ }
    }
    reset() {
        this.syncZone(undefined, []);
        if (!this.session)
            return;
        for (const listener of this.session.listeners.values()) {
            stop(listener.ambient);
        }
        this.session = undefined;
    }
}
