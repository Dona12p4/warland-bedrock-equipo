import { FORGE_FUEL } from '../equipment/ForgePurchase.js';
export const FORGE_MSG = {
    unavailable: '[Venue] El Herrero no está disponible ahora.',
    materials: '[Venue] Faltan materiales de muestra para esta forja. No se ha cobrado nada.',
    purchaseMaterials: `[Venue] Faltan materiales o combustible para esta forja: se requieren ${FORGE_FUEL.count} polvos de blaze. No se ha cobrado nada.`,
    recovered: '[Venue] Tu forja pendiente se ha completado. Se conserva el cobro único de materiales y combustible.',
    changed: '[Venue] La pieza o los materiales cambiaron. Vuelve a revisar la forja. No se ha cobrado nada.',
    incompatible: '[Venue] No puedo conservar todos los encantamientos y el desgaste de esta pieza. No se ha cobrado nada.',
    metadata: '[Venue] Esta pieza contiene datos que la forja todavía no puede conservar. No se ha cobrado nada.',
    busyEnd: '[Venue] La forja sigue ocupada. Cierra la otra ventana y vuelve a hablar con el Herrero.',
    busy: '[Venue] Cierra la otra ventana para abrir la forja.',
    pending: '[Venue] Tu forja anterior está pendiente de revisión. No se iniciará otra operación.',
    conflict: '[Venue] La forja necesita revisión del administrador. No muevas los objetos implicados.',
    opened: '[Venue] Laboratorio del Herrero abierto. Solo acepta muestras de forja; puedes cerrarlo desde Desarrollo.',
    closed: '[Venue] Laboratorio del Herrero cerrado.',
    unavailableItem: '[Venue] Esta mejora no está disponible en el paquete actual. No se ha cobrado nada.',
    holdBase: '[Venue] Sostén una lanza de netherite, un hacha, un arco o palos de muestra para consultar la forja.',
    alreadyOpen: '[Venue] Ya hay un laboratorio del Herrero abierto. Ciérralo antes de moverlo.',
    needSpace: '[Venue] Sitúa al Herrero en suelo firme con dos bloques libres delante.',
    samplesOnly: '[Venue] Este laboratorio solo acepta muestras de forja. El equipo personal no se consume.',
    daggersSpace: '[Venue] Deja una ranura vacía para las Dagas o usa pilas exactas de dos materiales. No se ha cobrado nada.',
    samplesSpace: '[Venue] Necesitas ocho ranuras vacías para recibir las muestras de forja.',
    samplesDelivered: '[Venue] Muestras de forja entregadas: lanza, hacha, arco, flechas, palos, lingotes y combustible marcados.',
    samplesAlready: '[Venue] Ya recibiste muestras. Para generar otro kit, confirma «Repetir muestras» en Desarrollo.',
    samplesReview: '[Venue] La entrega de muestras necesita revisión del administrador. No se repetirá automáticamente.',
    samplesStale: '[Venue] La entrega de muestras cambió. Vuelve a abrir la confirmación; no se ha generado otro kit.',
    samplesRepeatTitle: 'Repetir muestras de forja',
    samplesRepeatBody: 'Genera otro kit de muestras: una lanza, un hacha, un arco, 64 flechas, dos palos, sus lingotes y ocho polvos de blaze para cuatro trabajos. No cobra, no retira objetos ni borra tu inventario. El kit anterior puede seguir en el mundo. Necesitas ocho ranuras vacías.',
    samplesRepeatConfirm: 'Generar otro kit',
    title: 'Herrero · laboratorio', confirm: 'Confirmar mejora', cancel: 'Cancelar',
    success: (name) => `[Venue] Forja completada: ${name}.`,
};
export function forgePreview(label, count, light, name, damage, max, enchants) {
    return `${label}\nCoste: pieza sostenida + ${count} lingote(s) de muestra de ${light ? 'Luz' : 'Oscuridad'}.\nNombre: ${name ?? 'sin nombre personalizado'}\nDesgaste: ${damage}/${max}\nEncantamientos: ${enchants || 'Ninguno'}\n\nSolo se aceptan muestras marcadas. El equipo personal no se consume. Puedes cancelar antes de confirmar.`;
}
export const FORGE_SAMPLE_LORE = 'VENUE · MUESTRA DE FORJA';
export function forgeStatusText(open, blocked) { return `Herrero: ${open ? 'laboratorio abierto' : 'cerrado'} · ${blocked} revisión(es) pendiente(s) en esta sesión`; }
export function forgeDaggersPreview() {
    return 'Dagas de Sombra\nCoste: 2 palos + 2 lingotes de Oscuridad, todos de muestra.\nFabricación desde cero, sin pieza base ni encantamientos heredados.\n\nSolo se aceptan muestras marcadas. El equipo personal no se consume. Puedes cancelar antes de confirmar.';
}
