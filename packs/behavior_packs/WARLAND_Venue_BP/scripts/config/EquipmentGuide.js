import { BOW } from './HorizonBow.js';
import { EQUIPMENT } from './Equipment.js';
import { TOTEM } from './PrimordialTotem.js';
import { armorText, COLOSSUS_GEAR_CONFIG as gear } from './ColossusGear.js';
import { RIFT_ENCHANTMENTS } from '../core/RiftEnchantments.js';
import { hookReach } from '../equipment/MoltHook.js';
import { SHADOW } from '../equipment/ShadowStep.js';
const seconds = (ms) => ms / 1000 + ' s';
const entry = (title, body) => ({ title, body });
const enchant = (id, description) => entry(RIFT_ENCHANTMENTS[id] + ' I–II', description);
const armor = (id) => entry(armorText[id][0][0], armorText[id].slice(1).map(line => line[0]).join('\n'));
export const equipmentGuide = [
    { title: 'Armas y tótem', entries: [
            entry('Lanza Astral', `Agáchate y pulsa Usar para lanzar el Pulso Gravitatorio. Eleva y empuja a los objetivos de frente y les da Caída lenta. Coste de ${EQUIPMENT.pulse.durability} de durabilidad. Recarga de ${seconds(EQUIPMENT.pulse.ms)}.`),
            entry('Guadaña del Vacío', `Pulsa Usar con más de ${EQUIPMENT.cut.hp / 2} corazones. El Corte de Marchitamiento drena ${EQUIPMENT.cut.hp / 2} corazones y carga el siguiente golpe durante ${seconds(EQUIPMENT.cut.imbueMs)}. Los golpes de Guadaña también pueden barrer a otros enemigos cercanos. Recarga de ${seconds(EQUIPMENT.cut.ms)}.`),
            entry('Arco de Horizonte', `Las flechas tienen menos caída en los primeros ${BOW.lowGravityDistance} bloques. Agáchate al disparar para crear un campo de Lentitud III al impactar. Dura ${BOW.fieldTicks / 20} s y cuesta ${BOW.durabilityCost} de durabilidad. Recarga de ${seconds(BOW.cooldownMs)}.`),
            entry('Dagas de Sombra', `Pulsa Usar para dar un Paso Umbrío de hasta ${SHADOW.distance} bloques y ocultarte brevemente. Puedes usarlo otra vez durante ${seconds(SHADOW.windowMs)}. Luego recarga durante ${seconds(SHADOW.cooldownMs)}.`),
            entry('Martillo Telúrico', `Agáchate y pulsa Usar para lanzar la Onda Sísmica. Golpea, empuja y ralentiza a corta distancia. Coste de ${gear.hammer.cost} de durabilidad. Recarga de ${seconds(gear.hammer.cooldownMs)}.`),
            entry('Báculo de Quitina', `Agáchate y pulsa Usar para lanzar la Erupción de Mandíbulas. Recorre el suelo de frente, golpea y debilita. Coste de ${gear.staff.cost} de durabilidad. Recarga de ${seconds(gear.staff.cooldownMs)}.`),
            entry('Tótem del Rugido Primordial', `Pulsa Usar en la mano principal o agáchate con el tótem en la secundaria. El rugido ralentiza y empuja monstruos de frente y da Fuerza y Velocidad a jugadores cercanos con vista libre. En mano secundaria ayuda a avanzar por telarañas, bayas dulces, lodo y nieve en polvo. Recarga de ${seconds(TOTEM.cooldownMs)}.`)
        ] },
    { title: 'Movilidad y conjuntos', entries: [
            entry('Gancho de muda', `Apunta a un bloque firme y pulsa Usar. El gancho tira de ti hacia el anclaje a hasta ${hookReach(0)} bloques de serie y te ayuda a superar una cornisa si hay espacio.`),
            entry('Capa de los Céfiros', 'Pulsa Saltar de nuevo en el aire para abrir la capa. Otra pulsación usa la ráfaga ascendente si está disponible. Aterriza para recuperar una ráfaga gastada.'),
            armor('geode'), armor('chitin'), armor('astral_light'), armor('astral_dark')
        ] },
    { title: 'Encantamientos', entries: [
            enchant('astral_siphon', 'En espadas, hachas, arcos y armas compatibles de Venue. Cura 1 o 2 puntos de vida al matar un objetivo válido con el arma. Recarga de 4 s.'),
            enchant('kinetic_leap', 'En botas compatibles. Esprinta y salta para elevarte más. Amortigua hasta 2,5 o 3,5 bloques extra de caída. Recarga de 5 s.'),
            enchant('counter_aegis', 'En petos compatibles. Al quinto golpe válido obtienes Absorción I durante 4 o 6 s y devuelves 2 o 3 de daño a enemigos a 3 bloques. Recarga de 10 s.'),
            enchant('hook_reach', `En el Gancho de muda. Aumenta el alcance de ${hookReach(0)} a ${hookReach(1)} o ${hookReach(2)} bloques.`),
            enchant('hook_reel', 'En el Gancho de muda. Acorta el lanzamiento, el tirón y la recogida.'),
            enchant('zephyr_current', 'En la Capa de los Céfiros o sus élitras marcadas. La Capa mantiene mejor la altura y gana velocidad de planeo.'),
            enchant('zephyr_burst', 'En la Capa de los Céfiros o sus élitras marcadas. Permite una segunda ráfaga de la Capa antes de aterrizar y reduce su tiempo de recarga.')
        ] }
];
