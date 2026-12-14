import { atRetirementHealth } from './ColossusHealth.js';
/** One optional summary per trial. No player identities, histories or world scans. */
export class ColossusAudit {
    start;
    partyStats = { maximo: 0, cambiosEscala: 0, muestras: [0, 0, 0, 0, 0], focos: 0, cercanos: 0, cambiosFoco: 0 };
    lastScale;
    party(count, scale) {
        const stats = this.partyStats, bucket = Math.min(count, 4);
        stats.maximo = Math.max(count, stats.maximo);
        stats.muestras[bucket] = stats.muestras[bucket] + 1;
        if (this.lastScale !== undefined && this.lastScale !== scale)
            stats.cambiosEscala++;
        this.lastScale = scale;
    }
    decision(near, switched) {
        this.partyStats.focos++;
        if (near)
            this.partyStats.cercanos++;
        if (switched)
            this.partyStats.cambiosFoco++;
    }
    previous;
    casts = Object.create(null);
    hitsByMove = Object.create(null);
    lastAccepted;
    contacts = 0;
    accepted = 0;
    redLost = 0;
    hits = 0;
    nearEnd = 0;
    lastHit;
    half;
    exit;
    constructor(start) {
        this.start = start;
    }
    sample(tick, hp, max, expired) {
        if (this.half === undefined && hp <= max / 2)
            this.half = tick - this.start;
        if (atRetirementHealth(hp) || expired)
            this.exit ??= { reason: atRetirementHealth(hp) ? 'hp' : 'reloj', tick: tick - this.start, hp };
    }
    action(name) {
        if (name && this.previous !== name)
            this.casts[name] = (this.casts[name] ?? 0) + 1;
        this.previous = name;
    }
    incoming(before, requested) {
        if (before <= 5)
            this.nearEnd++;
        this.lastHit = { before, requested };
    }
    acceptedHit(after) {
        this.hits++;
        if (this.lastHit) {
            this.lastHit.after = after;
            this.lastAccepted = { ...this.lastHit, after };
        }
    }
    contact(accepted, redLost) {
        this.contacts++;
        if (accepted) {
            this.accepted++;
            const move = this.previous ?? 'fueraDeAnimacion';
            this.hitsByMove[move] = (this.hitsByMove[move] ?? 0) + 1;
        }
        this.redLost += Math.max(0, redLost);
    }
    frenzyLog = [];
    focusContacts = [0, 0];
    incidental = [0, 0];
    frenzyEvent(tick, event, value) {
        if (this.frenzyLog.length >= 32)
            this.frenzyLog.shift();
        this.frenzyLog.push({ tick: tick - this.start, event, value });
    }
    frenzyContact(action, primary) {
        const values = primary ? this.focusContacts : this.incidental;
        values[action - 1] = values[action - 1] + 1;
    }
    report(natural) {
        return { grupo: this.partyStats, frenesi: this.frenzyLog.length ? { eventos: this.frenzyLog, presa: this.focusContacts, otros: this.incidental } : undefined,
            fin: natural ? this.exit?.reason ?? 'retirada' : 'interrupción', mitadTick: this.half,
            finTick: this.exit?.tick, hpFinal: this.exit?.hp, ultimoIntento: this.lastHit, ultimoGolpe: this.lastAccepted, golpesRecibidos: this.hits,
            intentosCon5HP: this.nearEnd, acciones: this.casts, contactosAceptadosPorAnimacion: this.hitsByMove, contactos: this.contacts, aceptados: this.accepted,
            hpRojosPerdidos: Math.round(this.redLost * 100) / 100 };
    }
}
