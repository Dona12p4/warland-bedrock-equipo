// Navegación exclusiva de eventos. No se guarda un historial de ubicaciones.
export const STAR_RANGE = 24;
export const STAR_HIDE = 16;
const styles = {meteor: 1, rift: 2, smith: 3, colossus: 4};
export function eventStar(kind, e, now) {
    if (!e) return;
    let at;
    switch (kind) {
        case 'meteor':
            const forming=['ready','falling','building'].includes(e.phase);
            if (!forming&&(!['sealed','open'].includes(e.phase)||!(now<e.expiresAt)))return;
            at = e.center;
            break;
        case 'rift':
            if (e.phase !== 'open' || !(now < e.ends)) return;
            at = e.s; // Boca en superficie, nunca la sala de recompensas.
            break;
        case 'smith':
            if (e.phase !== 'open' || (e.visit && !(now < e.visit.endsAt))) return;
            at = e.anchor;
            break;
        case 'colossus':
            if (e.phase !== 'walk' || e.closing || !(now < e.due)) return;
            at = e.position;
            break;
        default: return;
    }
    if (!at || ![at.x,at.y,at.z].every(Number.isFinite) ||
        Math.max(Math.abs(at.x),Math.abs(at.z)) > 30000000 || Math.abs(at.y) > 2048) return;
    const dimension = e.dimension ?? 'minecraft:overworld';
    if (dimension !== 'overworld' && dimension !== 'minecraft:overworld') return;
    return {style:styles[kind], token:kind + '/' + (e.id ?? e.token), at};
}

export function farFromEvent(head, at, visible) {
    const dx = head.x - at.x, dz = head.z - at.z;
    const limit = visible ? STAR_HIDE : STAR_RANGE;
    return dx*dx + dz*dz >= limit*limit;
}

// Dos enteros por eje evitan truncar destinos a millones de bloques de distancia.
export function starCoordinates(at) {
    const x = Math.round(at.x), z = Math.round(at.z);
    return {x:x % 4096, hx:Math.trunc(x/4096), y:Math.round(at.y),
        z:z % 4096, hz:Math.trunc(z/4096)};
}

// A marker belongs to the world. Looking away or leaving the area must hide it.
export function starInView(eye,view,at) {
    const x=at.x-eye.x,y=at.y-eye.y,z=at.z-eye.z,d=Math.hypot(x,y,z);
    if(!(d>.6 && d<=96))return;
    if((x*view.x+y*view.y+z*view.z)/d<.829)return;
    return {direction:{x:x/d,y:y/d,z:z/d},distance:d};
}
