import { coastalOffset } from '../core/CoastalCrab.js';
// R2 offsets are Bedrock model pixels. Positive Z points behind the body.
// ColossusExit owns the spectator, particle preference and 80-tick lifetime.
// No background timers, dimension-wide emitters or world edits survive a cut.
export function revealFX(t, mob, player, entry, elapsed, air = false) {
    if (elapsed < 0 || elapsed >= 80 || elapsed % 2)
        return;
    function emit(effect, x, y, z) {
        try {
            const at = coastalOffset(mob.location, t, -z / 16, x / 16);
            at.y += y / 16;
            player.spawnParticle('warland_venue:colossus_reveal_' + effect, at);
        }
        catch { /* A spectator losing a chunk cannot interrupt anyone else's shot. */ }
    }
    switch (t.kind) {
        case 'geode_colossus':
            if (entry) {
                // Two scrapes and a glint above the back as the horn rises.
                const step = elapsed < 30 ? elapsed - 12 : elapsed - 30;
                if (step >= 0 && step <= 8)
                    emit('dust', 19, 2, -30 + 2 * step);
                if (elapsed === 52)
                    emit('crystal', 0, 61, 2);
            }
            else if (elapsed === 22 || elapsed === 38) {
                for (const side of [-1, 1])
                    emit('dust', side * 18, 2, elapsed === 22 ? -25 : 17);
            }
            else if (elapsed >= 44) {
                const a = (elapsed - 44) * .47;
                emit('crystal', 28 * Math.sin(a), 3 + elapsed - 44, 34 * Math.cos(a) - 4);
            }
            break;
        case 'astral_centipede':
            if (entry) {
                if (elapsed === 4 || elapsed === 6)
                    emit('sand', -10, 2, -44);
                if (elapsed >= 8 && elapsed <= 34)
                    emit('sand', 8 * Math.sin((elapsed - 8) / 2), 2, -42 + 5 * (elapsed - 8));
                if (elapsed === 70)
                    for (const side of [-1, 1])
                        emit('sand', side * 10, 2, -78);
            }
            else if (elapsed >= 16 && elapsed <= 68) {
                emit('sand', 8 * Math.sin(elapsed * .42), 2, -86 - (elapsed - 16) * .18);
            }
            break;
        case 'coastal_crab':
            if (entry) {
                if (elapsed === 50 || elapsed === 52)
                    emit('dust', elapsed === 50 ? 26 : 19, 2, -32);
            }
            else if (elapsed >= 44 && elapsed <= 70) {
                const u = Math.min(1, (elapsed - 44) / 21);
                emit('water', -12 - 13 * u + (elapsed % 4 ? 11 : -11), 2, 8 + 13 * u);
            }
            break;
        case 'golden_owl':
            if (entry && air) {
                if (elapsed === 22 || elapsed === 32)
                    for (const side of [-1, 1])
                        emit('snow', side * 74, 54, 14);
            }
            else if (entry ? elapsed === 22 || elapsed === 34 : elapsed === 30 || elapsed === 42) {
                for (const side of [-1, 1])
                    emit('snow', side * (elapsed === 22 ? 39 : 18), 3, entry ? 8 : -6);
            }
            break;
        case 'gorilla':
            if (entry) {
                if (elapsed === 20 || elapsed === 28 || elapsed === 36 || elapsed === 44)
                    emit('leaf', elapsed === 20 || elapsed === 36 ? 9 : -9, 43, -16);
                if (elapsed === 74)
                    emit('dust', 0, 2, -16);
            }
            else {
                if (elapsed === 14 || elapsed === 30)
                    emit('dust', elapsed === 14 ? 18 : -9, 2, elapsed === 14 ? -22 : -33);
                if (elapsed === 48) {
                    emit('leaf', 8, 3, -26);
                    emit('dust', 8, 2, -26);
                }
                if (elapsed === 76)
                    emit('leaf', 102, 197, -104);
            }
            break;
    }
}
