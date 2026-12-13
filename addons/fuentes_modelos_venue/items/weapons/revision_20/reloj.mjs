// R19: fase visual por fotograma, disparada y cancelada por el ataque nativo.
// No genera ataques, no aplica daño y no sustituye el cooldown del BP.
// La duración se recibe de SCYTHE_ATTACK_SECONDS; no hay otra copia de 0.70.
export function scytheRenderClock(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) throw Error('Duración de ataque inválida');
  return {
    initialize: [
      'v.venue_scythe_phase = 0.0;',
      'v.venue_scythe_previous = 0.0;',
    ],
    pre_animation: [[
      "t.venue_scythe_equipped = c.owning_entity->q.is_item_name_any('slot.weapon.mainhand', 'warland_meteor:void_scythe');",
      't.venue_scythe_raw = t.venue_scythe_equipped ? math.clamp(c.owning_entity->v.attack_time, 0.0, 1.0) : 0.0;',
      // Nuevo ciclo tras reposo, o vuelta 1→0 entre fotogramas sin observar cero.
      // Un pequeño retroceso de fase no reinicia el barrido a mitad.
      't.venue_scythe_start = v.venue_scythe_previous <= 0.0 || v.venue_scythe_previous - t.venue_scythe_raw > 0.5;',
      `v.venue_scythe_phase = t.venue_scythe_raw <= 0.0 ? 0.0 : (t.venue_scythe_start ? t.venue_scythe_raw : math.min(1.0, v.venue_scythe_phase + math.max(0.0, q.delta_time) / ${seconds}));`,
      'v.venue_scythe_previous = t.venue_scythe_raw;',
    ].join(' ')],
    anim_time_update: 'v.venue_scythe_phase',
  };
}
