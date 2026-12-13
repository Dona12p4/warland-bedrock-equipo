// La cadencia proviene exclusivamente de DAGGERS_ATTACK_SECONDS del generador.
// Este reloj sólo interpola el gesto visual; no aplica daño ni desbloquea ataques.
export function makeDaggersScripts(attackSeconds) {
  if (!Number.isFinite(attackSeconds) || attackSeconds <= 0) throw new RangeError('Duración de ataque inválida');
  return {
    initialize: [
      'v.venue_daggers_phase = 0.0;',
      'v.venue_daggers_previous = 0.0;',
    ],
    pre_animation: [
      'v.venue_daggers_fp = c.is_first_person;',
      "v.venue_daggers_offhand = (c.owning_entity->q.is_item_equipped('off_hand'));",
      'v.venue_daggers_left = v.venue_daggers_offhand == 0.0;',
      "v.venue_daggers_equipped = (c.owning_entity->q.is_item_name_any('slot.weapon.mainhand', 'warland_meteor:shadow_daggers'));",
      'v.venue_daggers_raw_value = (c.owning_entity->v.attack_time);',
      'v.venue_daggers_raw_attack = v.venue_daggers_equipped ? math.clamp(v.venue_daggers_raw_value, 0.0, 1.0) : 0.0;',
      't.venue_daggers_start = v.venue_daggers_previous <= 0.0 || v.venue_daggers_previous - v.venue_daggers_raw_attack > 0.5;',
      `v.venue_daggers_phase = v.venue_daggers_raw_attack <= 0.0 ? 0.0 : (t.venue_daggers_start ? v.venue_daggers_raw_attack : math.min(1.0, v.venue_daggers_phase + math.max(0.0, q.delta_time) / ${attackSeconds}));`,
      'v.venue_daggers_previous = v.venue_daggers_raw_attack;',
    ],
    animate: ['compensation', 'hold'],
  };
}
