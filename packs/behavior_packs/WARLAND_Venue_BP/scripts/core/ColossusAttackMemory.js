/** Ephemeral variety for one encounter. Record only automatic casts that actually begin. */
export class ColossusAttackMemory {
    last;
    before;
    sequence = 0;
    misses = new Map();
    /** Only use the result of an eligible, completed cast. A new encounter owns a new memory. */
    outcome(attack, connected) {
        if (this.last !== attack)
            return;
        if (connected) {
            this.misses.delete(attack);
            return;
        }
        const miss = this.misses.get(attack);
        if (miss?.at === this.sequence)
            return;
        this.misses.set(attack, { at: this.sequence, count: Math.min(2, (miss?.count ?? 0) + 1) });
    }
    unreliable(attack) { return this.misses.get(attack)?.count === 2; }
    remember(attack) {
        this.sequence++;
        // An old miss should not lock out a move when the battle changes.
        for (const [kind, miss] of this.misses)
            if (this.sequence - miss.at > 3)
                this.misses.delete(kind);
        this.before = this.last;
        this.last = attack;
    }
    rank(attack) {
        return (attack === this.last ? 2 : attack === this.before ? 1 : 0) + (this.unreliable(attack) ? 3 : 0);
    }
    /** Keep a repeated response as a fallback if every fresh option fails its geometry checks. */
    order(cycle, start, response, forced, variety = true) {
        if (forced)
            return [{ kind: forced, index: start, counter: false, rank: 0 }];
        const choices = [];
        if (response)
            choices.push({ kind: response, index: start, counter: true, rank: variety ? this.rank(response) : 0 });
        for (let i = 0; i < cycle.length; i++) {
            const kind = cycle[(start + i) % cycle.length];
            if (!variety || kind !== response)
                choices.push({ kind, index: start + i, counter: false, rank: variety ? this.rank(kind) : 0 });
        }
        return variety ? choices.sort((a, b) => a.rank - b.rank) : choices;
    }
}
