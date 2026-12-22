import { PRESENTATION } from '../../config/Constants.js';
import { PRESENTATION_V3 } from '../../config/PresentationV3.js';
import { sceneWarmupTicks, visualPositionForEvent } from './PresentationPlan.js';
// Tick de caída, distancia lateral al encuadre, altura sobre el actor. Dos
// ráfagas compartidas por la dimensión. Nunca se recuperan emisiones atrasadas.
const lanes = new Map([
    [1, [-15, 13]], [2, [22, 18]], [3, [-23, 19]], [4, [15, 11]],
    [6, [-10, 15]], [7, [28, 14]], [9, [-19, 20]],
    [21, [19, 14]], [22, [-13, 18]], [23, [27, 19]], [24, [-21, 11]],
    [26, [14, 17]], [27, [-9, 13]], [29, [23, 12]], [30, [-17, 16]],
]);
export const SHOWER_TICKS = 18;
export const SHOWER_STREAKS = 270;
const lastShot = new WeakMap();
// Un cielo entero sobre un punto fijo del mundo. Sin seguir la cámara tras el primer cuadro.
export function previewStreaks(eye, yaw, ceiling) {
    const height = Math.min(72, ceiling - 2 - eye.y);
    if (height < 32)
        return [];
    const angle = yaw * Math.PI / 180;
    // Alterna alturas y escalona cada anillo: ningún carril repite el mismo acimut.
    return Array.from({ length: SHOWER_STREAKS }, (_, i) => {
        const az = angle + ((i * 5) % 12) * Math.PI / 6 + Math.floor(i / 12) * .24;
        const depth = height * [.62, 1.04, .87, 1.22, .44][(i + Math.floor(i / 12)) % 5];
        const cx = eye.x - Math.sin(az) * depth, cz = eye.z + Math.cos(az) * depth;
        const drift = height * (.15 + .02 * (i % 4));
        const peak = .91 + .02 * (i % 5), end = .62 + .03 * (i % 4);
        return { tick: 1 + Math.floor(i / 5) * 4 + (Math.floor(i / 5) % 3), start: { x: cx + drift, y: eye.y + height * peak, z: cz + drift * .47 },
            end: { x: cx - drift, y: eye.y + height * end, z: cz - drift * .47 } };
    });
}
function background(e, tick, offset, side, dy) {
    const p = visualPositionForEvent(e, sceneWarmupTicks(e) + tick);
    const x = p.x - e.center.x - offset.x, z = p.z - e.center.z - offset.z;
    const distance = Math.max(1, Math.hypot(x, z));
    return { x: p.x + (12 * x - side * z) / distance, y: p.y + dy, z: p.z + (12 * z + side * x) / distance };
}
export function nextStreak(e, tick, offset = PRESENTATION.cameraOffset) {
    if (!e.impactV3 || e.phase !== 'falling' || !lanes.has(tick) ||
        tick + SHOWER_TICKS > PRESENTATION_V3.impactTick - 10 || tick <= (lastShot.get(e) ?? -1))
        return;
    lastShot.set(e, tick);
    const [side, height] = lanes.get(tick);
    const start = background(e, tick, offset, side + 12, height + 6);
    const end = background(e, tick + SHOWER_TICKS, offset, side - 14, 10);
    // Pasadas de poca altura o sobre líquido: nunca simular otro contacto.
    const floor = Math.max(e.center.y, e.fluidSurfaceY ?? e.center.y) + 30;
    end.y = Math.max(end.y, floor);
    if (start.y - end.y < 8)
        return;
    return { start, end };
}
