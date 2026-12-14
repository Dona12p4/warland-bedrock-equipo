/** Margen cooperativo para trabajo adicional sobre la tanda base de ocho.
 * Termina la celda y su confirmación antes de ceder.
 * No interrumpe una API nativa ni promete un máximo duro de milisegundos. */
export class WorkSlice {
    now;
    end = Infinity;
    constructor(now = Date.now) {
        this.now = now;
    }
    start(milliseconds) { this.end = this.now() + milliseconds; }
    available() { return this.now() < this.end; }
}
