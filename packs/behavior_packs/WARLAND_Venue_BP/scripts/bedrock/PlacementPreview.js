import { system } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { showForm } from './Forms.js';
import { requireVenueOperator } from './Permissions.js';
const showing = new Set();
export const coords = (p) => [p.x, p.y, p.z].map(Math.floor).join(', ');
export function checkPreviewPlayer(p, center) {
    requireVenueOperator(p);
    if (p.dimension.id !== 'minecraft:overworld' || Math.hypot(p.location.x - center.x, p.location.z - center.z) > 64)
        throw Error('[Venue] Vuelve cerca de la parcela y abre otra vista previa.');
}
/** Bounds are inclusive block coordinates. Trace the outside edges, including all four corners. */
export function outline(min, max, height) {
    const points = [];
    const mark = (x, z) => points.push({ x, z, y: height(Math.min(x, max.x), Math.min(z, max.z)) + .28 });
    for (let x = min.x; x <= max.x; x += 2) {
        mark(x, min.z);
        mark(x, max.z + 1);
    }
    mark(max.x + 1, min.z);
    mark(max.x + 1, max.z + 1);
    for (let z = min.z + 2; z <= max.z; z += 2) {
        mark(min.x, z);
        mark(max.x + 1, z);
    }
    return points;
}
export async function confirmPlacement(p, title, center, edge, exit) {
    const id = p.id;
    if (showing.has(id))
        throw Error('[Venue] Ya estás revisando una parcela.');
    showing.add(id);
    try {
        checkPreviewPlayer(p, center);
        const details = 'Centro: ' + coords(center) + (exit ? ' · Salida: ' + coords(exit) : '') + '.';
        p.sendMessage('[Venue] ' + details + ' Observa el contorno durante 4 segundos.' + (exit ? ' La columna dorada marca la salida.' : ''));
        for (let pulse = 0; pulse < 5; pulse++) {
            checkPreviewPlayer(p, center);
            for (const point of edge)
                p.spawnParticle('warland_venue:preview_edge', point);
            if (exit)
                for (let i = 0; i < 6; i++)
                    p.spawnParticle('warland_venue:preview_exit', { ...exit, y: exit.y + .25 + i * .45 });
            await new Promise(done => system.runTimeout(done, 16));
        }
        const answer = await showForm(p, new ActionFormData().title('WL / ' + title).body(details + ' Se volverá a comprobar esta parcela antes de construir.').button('Confirmar aquí').button('Cancelar'));
        if (answer?.canceled || answer?.selection !== 0)
            return false;
        checkPreviewPlayer(p, center);
        return true;
    }
    finally {
        showing.delete(id);
    }
}
