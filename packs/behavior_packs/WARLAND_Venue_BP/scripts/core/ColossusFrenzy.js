export const frenzyRest = 240;
export class ColossusFrenzy {
    recover;
    limit;
    repeat = false;
    waitingForSight = false;
    onRest;
    blows = [];
    contributors = [];
    get candidates() { return this.contributors; }
    include(id) {
        if (this.repeat && this.state === 'pending' && !this.contributors.includes(id) && this.contributors.length < this.limit)
            this.contributors.push(id);
    }
    cooling(tick) {
        if (this.repeat && this.state === 'spent' && tick - this.since >= frenzyRest) {
            this.used = false;
            this.action = 1;
            this.struck = false;
            this.enter('idle', tick);
        }
    }
    resumeRest(now, remaining) {
        this.used = true;
        this.enter('spent', now - frenzyRest + remaining);
        this.cooling(now);
    }
    enabled = false;
    reserve;
    used = false;
    target;
    state = 'idle';
    since = 0;
    action = 1;
    cadence = new Map();
    contacts = new Set();
    struck = false;
    get touched() { return this.struck; }
    get active() { return this.state !== 'idle' && this.state !== 'pending' && this.state !== 'spent'; }
    constructor(recover, limit) {
        this.recover = recover;
        this.limit = limit;
    }
    enter(state, tick) { this.state = state; this.since = tick; }
    primed(now) {
        if (!this.enabled || this.used || this.state !== 'idle')
            return false;
        if (this.repeat)
            return this.blows.length === 2 && now - this.blows[0].tick <= 80;
        for (const hits of this.cadence.values()) {
            if (hits.length === 2 && now - hits[0] <= 80)
                return true;
        }
        return false;
    }
    hit(id, tick, enraged = true) {
        this.cooling(tick);
        if (!this.enabled || this.used || this.state !== 'idle')
            return false;
        let window = this.cadence.get(id);
        if (!window) {
            if (this.cadence.size >= this.limit) {
                let oldest = '', time = Infinity;
                for (const [key, hits] of this.cadence)
                    if (hits.at(-1) < time) {
                        oldest = key;
                        time = hits.at(-1);
                    }
                this.cadence.delete(oldest);
            }
            window = [];
            this.cadence.set(id, window);
        }
        const gap = tick - (window.at(-1) ?? -Infinity);
        if (gap < 4)
            return false;
        while (window.length && tick - window[0] > 80)
            window.shift();
        window.push(tick);
        if (this.repeat) {
            // At most three accepted contacts. Suppress same-attacker multihits,
            // while independent players may land their strikes on the same tick.
            window.splice(0, window.length - 1);
            while (this.blows.length && tick - this.blows[0].tick > 80)
                this.blows.shift();
            this.blows.push({ id, tick });
            if (this.blows.length < 3)
                return this.blows.length === 2;
            this.contributors = [...new Set(this.blows.map(h => h.id))];
            this.blows.length = 0;
        }
        else {
            // Existing encounters retain their single phase-II activation.
            if (!enraged) {
                if (window.length > 2)
                    window.shift();
                return false;
            }
            if (window.length < 3)
                return window.length === 2;
        }
        this.waitingForSight = false;
        this.target = id;
        this.cadence.clear();
        this.enter('pending', tick);
        return false;
    }
    step(tick) {
        this.cooling(tick);
        if (this.state === 'broken' && tick - this.since >= 60) {
            this.end(tick);
            return;
        }
        if (this.state === 'pending' && tick - this.since > 80 ||
            this.state === 'ready' && tick - this.since >= (this.action === 1 ? 2 : 40)) {
            this.cancel(tick);
            return;
        }
        if (this.state === 'warning' && tick - this.since >= 30 || this.state === 'pause' && tick - this.since >= 14)
            this.enter('ready', tick);
    }
    start(tick) {
        if (this.state !== 'pending' || this.waitingForSight || this.used || !this.enabled || tick - this.since > 80)
            return false;
        this.enter('warning', tick);
        return true;
    }
    commit(tick) {
        if (this.state !== 'ready' || !this.enabled || this.action === 1 && this.used)
            return false;
        if (this.action === 1 && this.reserve && !this.reserve()) {
            this.cancel(tick);
            return false;
        }
        this.used = true;
        this.contacts.clear();
        this.enter('attack', tick);
        return true;
    }
    // Count only confirmed geometry, before applying the shield or damage reduction.
    contact(id) {
        if (this.state !== 'attack' || this.contacts.has(id))
            return false;
        this.contacts.add(id);
        if (id === this.target)
            this.struck = true;
        return true;
    }
    finish(tick) {
        if (this.state !== 'attack')
            return;
        if (this.action === 1) {
            this.action = 2;
            this.enter('pause', tick);
        }
        else if (this.struck) {
            this.recover(tick, 'hit');
            this.end(tick);
        }
        else {
            this.recover(tick, 'clean');
            this.enter('broken', tick);
        }
    }
    end(tick) {
        this.target = undefined;
        this.contacts.clear();
        this.contributors = [];
        this.reserve = undefined;
        this.enter(this.used ? 'spent' : 'idle', tick);
        if (this.used && this.repeat)
            this.onRest?.();
    }
    cancel(tick) {
        if (this.state === 'idle' || this.state === 'spent')
            return;
        if (this.active)
            this.recover(tick, 'abort');
        this.end(tick);
    }
}
