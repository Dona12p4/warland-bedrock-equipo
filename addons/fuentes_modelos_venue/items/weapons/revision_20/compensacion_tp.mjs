// Compensación exclusiva TP del swing normal del brazo derecho vanilla.
// Fuente: Mojang/bedrock-samples resource_pack/animations/player.animation.json,
// animation.player.holding y animation.player.attack.rotations (2026-12-03).
// Convención Blockbench: X/Y invertidos al exportar a Bedrock.
// P(t)=Ry(armY)*Rx(18+armX), G0=Rx(-125), P0=Rx(18).
// G(t)=inverse(P(t))*P0*G0 = Rx(a)*Ry(b)*Rx(c).
// El desplazamiento G0*h-G(t)*h conserva el punto de agarre h del reposo TP.
export const TP_COMPENSATION={
  pre_animation:[
    't.venue_tp_p = context.is_first_person ? 0.0 : math.clamp(c.owning_entity->v.attack_time, 0.0, 1.0);',
    't.venue_tp_active = t.venue_tp_p > 0.0 && t.venue_tp_p < 1.0;',
    't.venue_tp_s = math.sin((1.0 - math.pow(1.0 - t.venue_tp_p, 4.0)) * 180.0);',
    't.venue_tp_a = -18.0 - 30.0 * (1.2 * t.venue_tp_s + math.sin(t.venue_tp_p * 180.0));',
    't.venue_tp_b = 90.0 * t.venue_tp_s - 30.0;',
    't.venue_tp_ca = math.cos(t.venue_tp_a); t.venue_tp_sa = math.sin(t.venue_tp_a);',
    't.venue_tp_cb = math.cos(t.venue_tp_b); t.venue_tp_sb = math.sin(t.venue_tp_b);',
    't.venue_tp_cc = math.cos(-107.0); t.venue_tp_sc = math.sin(-107.0);',
    't.venue_tp_m21 = t.venue_tp_sa * t.venue_tp_cc + t.venue_tp_ca * t.venue_tp_cb * t.venue_tp_sc;',
    't.venue_tp_m22 = -t.venue_tp_sa * t.venue_tp_sc + t.venue_tp_ca * t.venue_tp_cb * t.venue_tp_cc;',
    'v.venue_tp_rx = t.venue_tp_active ? math.atan2(t.venue_tp_m21, t.venue_tp_m22) + 125.0 : 0.0;',
    'v.venue_tp_ry = t.venue_tp_active ? math.asin(math.clamp(t.venue_tp_ca * t.venue_tp_sb, -1.0, 1.0)) : 0.0;',
    'v.venue_tp_rz = t.venue_tp_active ? math.atan2(t.venue_tp_sa * t.venue_tp_sb, t.venue_tp_cb) : 0.0;',
    'v.venue_tp_px = t.venue_tp_active ? -t.venue_tp_sb * (t.venue_tp_sc * 2.46 - t.venue_tp_cc * 1.33) : 0.0;',
    'v.venue_tp_py = t.venue_tp_active ? math.cos(-125.0) * 2.46 + math.sin(-125.0) * 1.33 - ((t.venue_tp_ca * t.venue_tp_cc - t.venue_tp_sa * t.venue_tp_cb * t.venue_tp_sc) * 2.46 + (t.venue_tp_ca * t.venue_tp_sc + t.venue_tp_sa * t.venue_tp_cb * t.venue_tp_cc) * 1.33) : 0.0;',
    'v.venue_tp_pz = t.venue_tp_active ? math.sin(-125.0) * 2.46 - math.cos(-125.0) * 1.33 - (t.venue_tp_m21 * 2.46 - t.venue_tp_m22 * 1.33) : 0.0;',
  ].join(' '),
  rotation:['v.venue_tp_rx','v.venue_tp_ry','v.venue_tp_rz'],
  position:['v.venue_tp_px','v.venue_tp_py','v.venue_tp_pz'],
};
