export const LOADED_SITE_LIMITS = { chunkSize: 16, radius: 4, maxPlayers: 16, maxCandidates: 128 };
function shuffle(values, random) {
    for (let i = values.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
}
/**
 * El adaptador entrega posiciones de Overworld y comprueba la carga después.
 * No consulta ni carga chunks. random tiene el contrato [0,1) de Math.random.
 */
export function generateLoadedCandidates(players, random = Math.random) {
    const { chunkSize, radius, maxPlayers, maxCandidates } = LOADED_SITE_LIMITS;
    // Elegir antes del límite evita privilegiar a los primeros jugadores del servidor.
    const selected = shuffle(players.filter(p => Number.isFinite(p.x) && Number.isFinite(p.z)), random).slice(0, maxPlayers);
    const groups = selected.map(player => {
        const cx = Math.floor(player.x / chunkSize), cz = Math.floor(player.z / chunkSize);
        const y = Number.isFinite(player.y) ? Math.floor(player.y) : 64, chunks = [];
        for (let x = -radius; x <= radius; x++)
            for (let z = -radius; z <= radius; z++)
                chunks.push({ x: cx + x, y, z: cz + z });
        return shuffle(chunks, random);
    });
    const seen = new Set(), candidates = [];
    // Una oportunidad por jugador y vuelta; un grupo solapado salta sus duplicados.
    while (candidates.length < maxCandidates) {
        let added = false;
        for (const group of groups) {
            let chunk;
            while ((chunk = group.pop()) !== undefined) {
                const key = `${chunk.x},${chunk.z}`;
                if (seen.has(key))
                    continue;
                seen.add(key);
                candidates.push({ x: chunk.x * chunkSize + Math.floor(random() * chunkSize), y: chunk.y,
                    z: chunk.z * chunkSize + Math.floor(random() * chunkSize) });
                added = true;
                break;
            }
            if (candidates.length === maxCandidates)
                break;
        }
        if (!added)
            break;
    }
    return shuffle(candidates, random);
}
