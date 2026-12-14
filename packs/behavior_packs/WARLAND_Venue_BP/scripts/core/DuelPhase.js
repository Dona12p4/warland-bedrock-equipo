// One client property leaves room for the centipede's 31 terrain/pose channels.
export const duelProperty = 'warland_venue:duel_phase';
export const roarTicks = 32;
export const halfStage = 5;
export class DuelPhase {
    previous;
    observedAt;
    pending = false;
    until = 0;
    active = false;
    started = false;
    get beginning() { return this.started; }
    get roaring() { return this.until > 0; }
    roaringAt(tick) { return tick < this.until; }
    get ready() { return this.active && !this.roaring; }
    get enraged() { return this.active; }
    get observedTick() { return this.observedAt; }
    visual(special) { return this.roaring ? 1 : this.ready ? (special ? 3 : 2) : 0; }
    step(stage, now, occupied, ending) {
        this.observedAt = now;
        this.started = false;
        if (ending || stage >= 10) {
            this.pending = false;
            this.active = false;
            this.until = 0;
            return;
        }
        if (this.previous === undefined)
            this.active = stage >= halfStage; // reload without replaying a cinematic
        else if (this.previous < halfStage && stage >= halfStage && !this.active)
            this.pending = true;
        this.previous = stage;
        if (this.until && now >= this.until)
            this.until = 0;
        if (this.pending && !occupied) {
            this.active = true;
            this.pending = false;
            this.started = true;
            this.until = now + roarTicks;
        }
    }
}
