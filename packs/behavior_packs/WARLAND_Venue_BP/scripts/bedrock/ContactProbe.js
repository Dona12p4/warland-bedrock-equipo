import { add, keyOf } from '../core/Types.js';
import { SurfaceProbeError } from './SurfaceProbe.js';
/** Lee sólo los faltantes del barrido y su halo. Un topmost confirmado certifica
 * aire por encima; undefined no certifica nada y obliga a consultar cada celda.
 * No avanza el cursor hasta confirmar la lectura, incluso si el chunk se descarga. */
export class ContactProbe {
    columns;
    anchor;
    column = 0;
    index = 0;
    top;
    constructor(columns, anchor) {
        this.columns = columns;
        this.anchor = anchor;
    }
    tick(dimension, port, samples) {
        const range = port.dimension(dimension).heightRange;
        while (this.column < this.columns.length && port.budget.remaining > 0) {
            const c = this.columns[this.column];
            if (this.top === undefined)
                this.top = port.topmost(dimension, add(this.anchor, { x: c.x, y: 0, z: c.z })) ?? null;
            while (this.index < c.ys.length) {
                const p = { x: c.x, y: c.ys[this.index], z: c.z }, key = keyOf(p), absolute = add(this.anchor, p);
                if (absolute.y < range.min || absolute.y >= range.max)
                    throw new SurfaceProbeError('El barrido del meteorito sale de la altura del mundo.');
                if (!samples.has(key)) {
                    if (this.top && absolute.y > this.top.p.y)
                        samples.set(key, { type: 'minecraft:air', states: {} });
                    else if (this.top && absolute.y === this.top.p.y)
                        samples.set(key, this.top.value);
                    else {
                        if (port.budget.remaining === 0)
                            return false;
                        samples.set(key, port.read(dimension, absolute));
                    }
                }
                this.index++;
            }
            this.column++;
            this.index = 0;
            this.top = undefined;
        }
        return this.column === this.columns.length;
    }
}
