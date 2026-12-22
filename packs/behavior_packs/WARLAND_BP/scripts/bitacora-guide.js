// [semana, día de esa semana] en la línea del lobby. Sin fecha, no se publica.
import {guideMetals} from './forge-metals.js';
import {eventCards,eventPublic} from './guide-events.js';
// Reading an article does not grant gear, open a dimension or complete a biome.
const umbralReading=new Set(['umbral','warland:peto_del_osario','warland:espada_espectral_prueba','warland:vision_umbral','warland:brujula_umbral_prueba','warland:claridad_umbral_i','warland:claridad_umbral']);
const umbralVisits=['roots','ash','silent','watch','sepulcher','garden','pool','opal'].map(code=>'atlas_'+code);
export const CALENDAR=Object.freeze({
 past:[1,1],plush:[1,1],'warland:alarma':[1,1],
 ...Object.fromEntries([...umbralReading].map(id=>[id,[3,1]])),
 'warland:fundidor':[2,1],'warland:candil':[2,1],'warland:cascajo':[2,1],'warland:regente':[2,1],'warland:pescador':[2,1],'warland:mordebrote':[2,1],'warland:sierpe':[2,1],'warland:voltaica':[2,1],'warland:sapo_voltio':[2,1],'warland:trepabasalto':[2,1],'warland:zancuda':[2,1],'warland:colmillo':[2,1],...eventPublic,...Object.fromEntries(guideMetals.map(([id])=>[id,[2,1]])),'hog:confetti_gun':[1,1],'warland:ambar_ancestral':[2,1],'warland:botas_raiz':[2,1]});
const illustrated=new Set(['warland:prisma_eco','warland:sello_corona','warland_venue:agenda','warland_venue:bestiario','warland_venue:molt_hook','warland_meteor:zephyr_panel','warland_meteor:zephyr_cloak','warland_meteor:light_ingot','warland_meteor:dark_ingot','warland_meteor:resonant_geode_ingot','warland_meteor:tempered_chitin_ingot']);
// Only visited WARLAND regions enter the player's collection, independent of the weekly calendar.
export const regionPages=[
 ['bosque_amatista','Bosque de amatista','Mundo normal','Reconoce los tonos violetas entre las copas. Busca el borde del bosque para distinguirlo del paisaje vecino.'],
 ['bosque_zafiro','Bosque de zafiros','Mundo normal','Busca las copas azules. Recorre el interior del bosque siguiendo el color de los árboles.'],
 ['bosque_otono','Bosque de otoño','Mundo normal','El follaje naranja y dorado cubre el bosque. La zona conserva el mismo color durante la temporada.'],
 ['caverna_palida','Caverna pálida','Mundo normal','Una caverna clara bajo el mundo normal. Para registrar el hallazgo tienes que estar dentro de su bioma subterráneo.'],
 ['costa_tropical','Costa tropical','Mundo normal','Busca la franja tropical donde la tierra se encuentra con el mar. Sigue la costa para explorar sus límites.'],
 ['oceano_musgo','Océano de musgo','Mundo normal','Un paisaje marino. Navega por el interior del bioma o explora su fondo sin perder de vista el aire.'],
 ['oasis_desierto','Oasis de desierto','Mundo normal','Un refugio entre las arenas. Explora alrededor del agua hasta llegar al centro del oasis.'],
 ['playa_palmeras','Playa de palmeras','Mundo normal','Sigue la playa hasta las palmeras. Si cruzas al mar antes de tiempo tendrás que volver a la orilla.'],
 ['ribera_cerezos','Orilla de los cerezos','Mundo normal','Busca la ribera de flores rosas. Recorre la orilla por debajo de los cerezos.'],
 ['selva_manglares','Selva de manglares','Mundo normal','Avanza por los canales entre las raíces del manglar. Puedes registrar el hallazgo desde el agua.'],
 ['roots','Raicero Resonante','Umbral','La Cucaracha Umbral oye tus pasos. Agáchate o usa botas de Raíz. Picar y colocar bloques hace ruido incluso al agacharte. La armadura completa de Eco silencia ambos.'],
 ['ash','Cuenca de Ceniza','Umbral','La ceniza cubre la llegada. Vigila al Creeper térmico y al Creeper Magma.'],
 ['silent','Hondonada Silente','Umbral','Vigila al Creeper Sculk. Cuando el Palpador tantee, quédate quieto. Extrae geodas de Eco con un pico de Brasa y combínalas con amatista para hacer el prisma de Eco.'],
 ['watch','Bosque de las Miradas','Umbral','La Sombra acecha entre los árboles. Ubica una salida antes de adentrarte en el bosque.'],
 ['sepulcher','Sepulcro de Niebla','Umbral','El Espectro y el Creeper Fantasma se ocultan en la niebla. Usa Claridad I para encontrar la grieta de regreso.'],
 ['garden','Jardín de Esporas','Gruta del Umbral','Recoge dos resinas lúcidas. Con ambas juntas en la mano, toca los dos hongos en menos de 20 segundos para despertar al Astado.'],
 ['pool','Pozas de Fulgor','Gruta del Umbral','Sigue las orillas hasta la isla. Reserva una esquirla de fulgor para despertar a Quebramareas. Funde las demás para la armadura de Eco.'],
 ['opal','Bóveda de Nácar','Gruta del Umbral','Busca cristales de nácar y ópalos de Corona. Usa un pico de Eco y vigila el techo antes de despertar a la Regente.'],
].map(([key,name,where,note])=>['atlas_'+key,name,where+'\n\n'+note,'textures/ui/bitacora/atlas_'+key]);
export const entries=[
 ...regionPages,
 ['warland:fundidor','El Fundidor','Deja 3 × 3 × 3 bloques libres sobre el magma del Nether. Retrocede dos o tres bloques, agáchate y usa una Brasa en bruto. La conservas al invocarlo. Al levantar ambos brazos, sal del anillo de fuego. Derrótalo para ganar el Corazón de fragua.','textures/ui/bitacora/mob_fundidor'],
 ["warland:candil", "Candil", "Se esconde entre las sombrillas. Si lo golpeas, te persigue y te daña con su polen.", "textures/ui/grutas/candil"],
 ["warland:cascajo", "Cascajo", "Si lo golpeas a él o a la Regente de Nácar cercana, te perseguirá. Sal del arco de sus pinzas antes del chasquido.", "textures/ui/grutas/cascajo"],
 ["warland:regente", "Regente de Nácar", "Busca pliegues en las paredes y el techo antes de minar Corona. Al romper la veta, esquiva su picado y las escamas. Aléjate durante la onda. Al vencerla obtienes el Ala de nácar para Corona.", "textures/ui/grutas/regente"],
 ["warland:pescador", "Pescador", "Tras el rugido salta hacia tu cabeza. Esquiva el salto o pulsa atacar 20 veces para soltarlo. Tus compañeros también pueden golpearlo.", "textures/ui/grutas/pescador"],
 ["warland:mordebrote", "Mordebrote", "Se oculta como una flor baja. Si lo golpeas o empiezas a picar cualquier mineral cercano, saldrá a perseguirte. Esquiva su mordida venenosa.", "textures/ui/grutas/mordebrote"],
 ["warland:sierpe", "Sierpe", "Acecha en la Bóveda de Nácar. Al tomar impulso se compromete con una dirección. Apártate de lado.", "textures/ui/grutas/sierpe"],
 ["warland:voltaica", "Voltaica", "En las Pozas de Fulgor, sal del agua para evitar la primera descarga. La segunda también alcanza tierra firme. Aléjate más de 4,5 bloques o cúbrete tras una roca.", "textures/ui/grutas/voltaica"],
 ["warland:sapo_voltio", "Sapo Voltio", "En las Pozas de Fulgor te atrae con la lengua. Si ves chispas en su lomo, salta al estallar la descarga. Solo alcanza a quienes pisan el suelo.", "textures/ui/grutas/sapo_voltio"],
 ["warland:trepabasalto", "Trepabasalto", "Descansa junto al basalto de las Pozas de Fulgor. Si lo golpeas te escupe y te ralentiza. Cúbrete detrás de una roca.", "textures/ui/grutas/trepabasalto"],
 ["warland:zancuda", "Zancuda de las Pozas", "En las Pozas de Fulgor se impulsa hacia ti y te atraviesa con el pico. Sal de su línea de ataque mientras estira el cuello.", "textures/ui/grutas/zancuda"],
 ["warland:colmillo", "Colmillo Falso", "En las Pozas de Fulgor mira hacia el techo. Si pasas por debajo, te lanza un tajo. Al golpearlo baja al suelo y te persigue.", "textures/ui/grutas/colmillo"],
 ['warland:astado','El Astado','En el Jardín de Esporas, lleva dos gotas de Resina lúcida juntas en la mano. Toca los dos hongos junto al ciervo en menos de 20 s. Pasa entre las raíces y esquiva el polen por detrás. Cuando baje la cabeza, ataca de frente para hacer doble daño. Cada victoria da un Asta dorada para remaches. La primera del día de juego también da una Corona de resina.','textures/ui/grutas/astado'],
 ['warland:quebramareas','Quebramareas','En las Pozas de Fulgor, usa una Esquirla de fulgor junto a la isla central o toca a Quebramareas con ella. Sube a tierra seca para evitar la descarga. Sal de la franja del vuelo rasante cuando se lance hacia ti. Cuando se agote, ataca de lado para hacer doble daño. Cada victoria da una Espina de marea para Eco. La primera del día de juego también da una Perla de tormenta.','textures/ui/grutas/quebramareas'],
 ['warland:corona_resina','Corona de resina','Despierta o golpea al Astado y quédate cerca hasta vencerlo. Recibes una por día de juego. Recorre un tramo de la gruta y usa la corona. Durante 12 s verás esporas doradas sobre tus pasos para guiarte de vuelta.','textures/items/wl_corona_resina',true],
 ['warland:perla_tormenta','Perla de tormenta','Despierta o golpea a Quebramareas y quédate cerca hasta vencerlo. Recibes una por día de juego. En el mundo normal, úsala justo al salir del agua. Avanzas 3 bloques si hay paso libre. Recarga en 18 s. No funciona en Aventura.','textures/items/wl_perla_tormenta',true],
 ...eventCards,
 ['warland:ambar_ancestral','Ámbar ancestral','La Cuna pierde su luz. Busca raíces de roble oscuro colgadas del techo de las cuevas del mundo normal, entre Y −52 y −8. Pica el ámbar colgante con un pico de netherita.','textures/items/ambar_ancestral'],
 ...guideMetals,
 ['warcoins','Warcoins','Ganas 1 WC cada 30 min y hasta 6 WC al día por misiones. También hay premios en el Observatorio. Puedes consignar o retirar Warcoins en el cajero. Sin seguro, al morir caen tus monedas físicas y otros pueden recogerlas. Tu saldo queda a salvo.','textures/ui/warland_personal/coin'],
 ['claims','Parcelas','Abre Parcelas. Sin equipo, elige Uso personal para crear uno y seleccionar tu zona. Si ya tienes equipo y aún no tienes parcela, elige Asegurar. Deja 16 bloques de separación con otros equipos.\n\nSi aún tienes superficie, usa /warland:reclamar para ampliar la zona del equipo. Apunta a terreno libre o a la parcela del equipo. Golpea para mover el delimitador. Usa para confirmar o agáchate al usar para cancelar.','textures/ui/bitacora/plot'],
 ['teams','Equipos','Un equipo admite hasta 10 integrantes. Cada uno aporta hasta 4 chunks de terreno, equivalentes a 1024 bloques de superficie. Al salir se libera solo tu parte y se conservan las construcciones. El líder puede invitar y gestionar las parcelas.','textures/ui/bitacora/team'],
 ['market','Tienda','Cruza el portal dorado del lobby. En Salud hay tótems de inmortalidad, manzanas doradas y seguro cuando está disponible. Solo en la beta recuperas un corazón por 100 WC. Si solo falta medio, cuesta 50 WC. Con la tienda gratuita no pagas. El máximo es diez.\n\nProvisiones vende pan y antorchas. Estilo ofrece una estela y una insignia. Pagas con Warcoins.','textures/ui/warland_venue/events/market'],
 ['warland:rastreador_prototype','Cucaracha Umbral','Sus antenas captan el ruido. En el Raicero Resonante puede morder, barrer el terreno y embestir.','textures/ui/bitacora/mob_beetle'],
 ['warland:thermal_creeper_prototype','Creeper térmico','Sigue el calor y el movimiento. Su cuerpo es gris y tiene marcas rojas. Su grito precede a la persecución. Antes de detonar atrae a quienes estén cerca.','textures/ui/bitacora/mob_thermal'],
 ['warland:palpador_prototype','Palpador','En la Hondonada Silente, sus filamentos buscan movimiento. Quédate quieto durante el tanteo.','textures/ui/bitacora/mob_tendrils'],
 ['warland:shadow_boss_prototype','Sombra','Acecha en el Bosque de las Miradas. Si la miras, inicia la caza. Aparta la vista y busca una salida entre los árboles.','textures/ui/bitacora/mob_shadow'],
 ['warland:apagavelas_prototype','Espectro','Atraviesa paredes y dispara oscuridad. El daño común lo atraviesa. Habita en el Sepulcro de Niebla.','textures/ui/bitacora/mob_ghostskull'],
 ['warland:garganta_abierta_prototype','Aullador','Te localiza por el sonido. Mientras te siga el rastro, su grito te alcanza incluso a cubierto y alerta a otras criaturas.','textures/ui/bitacora/mob_jaw'],
 ['warland:coloso_pasivo','Titán','En El Pasado se incorpora al acercarte al puente. Míralo sin obstáculos para iniciar el encuentro. Fuera de la escena camina y escucha.','textures/ui/bitacora/mob_coloso'],
 ['warland:impostor','Impostor','Copia el nombre de alguien conectado. Inspecciona cofres sin llevarse nada. Confirma la identidad con tu equipo.','textures/ui/bitacora/mob_impostor'],
 ...[
  ['ender','Ender','Aparece en el bosque distorsionado del Nether. Se teletransporta y puede sorprenderte desde otro ángulo.'],
  ['ghost','Fantasma','Sepulcro de Niebla. Solo la espada espectral puede dañarlo. Su explosión causa ceguera y un pitido.'],
  ['magma','Magma','Cuenca de Ceniza y páramos del Nether. Su explosión en el Umbral causa ceguera y un pitido.'],
  ['mummy','Momia','Reservado para los desiertos del mundo normal en una dificultad futura.'],
  ['sculk','Sculk','Hondonada Silente. Su explosión puede extender el sculk. En el Umbral provoca ceguera y un pitido.'],
  ['skeleton','Esqueleto','Reservado para las noches del mundo normal en una dificultad futura.']
 ].map(([kind,name,desc])=>['warland:'+kind+'_creeper','Creeper '+name,desc,'textures/ui/bitacora/mob_'+kind]),
 ['warland:peto_del_osario','Peto del Osario','5 membranas de fantasma\n2 huesos y 1 hilo\n\nTe protege del Espectro y de los phantoms hasta que los provocas. Si lo llevas puesto al salir por la grieta, se rompe.','textures/items/peto_del_osario',true],
 ['warland:espada_espectral_prueba','Espada espectral','2 membranas de fantasma, 1 fragmento de eco, 1 de amatista y 1 hueso.\n\nDaña al Espectro, al Creeper Fantasma y al phantom.','textures/items/espada_espectral_prueba',true],
 ['warland:vision_umbral','Ecolocalizador','1 sensor de sculk, 2 amatistas, 1 lingote de cobre y redstone.\n\nSolo en el Umbral. Emite una onda que revela el entorno incluso con ceguera. Puedes reutilizarlo.','textures/items/warland_echolocator',true],
 ['warland:brujula_umbral_prueba','Brújula del Umbral','1 brújula, 2 perlas de Ender y 2 amatistas.\n\nSi no llevas una, recibes una gratis por visita activa al Umbral. Deja un hueco libre. Apunta a la grieta de esta visita.','textures/items/brujula_umbral_prueba_00',true],
 ['warland:claridad_umbral_i','Claridad I','1 frasco, 2 polvos de piedra luminosa y 1 amatista.\n\nSolo en el Umbral. Durante 4 min reduce la bruma y quita la ceguera y la oscuridad.','textures/items/claridad_i',true],
 ['warland:claridad_umbral','Claridad II','Claridad I, 2 zanahorias doradas y 1 perla de Ender.\n\nSolo en el Umbral. Durante 4 min quita la ceguera y la oscuridad, reduce aún más la bruma y añade visión nocturna.','textures/items/claridad_ii',true],
 ['hog:confetti_gun','Lanzador de confeti','Arriba, tintes rojo, verde y azul.\nDebajo, papel y pólvora.\n\nApila hasta 64. Cada uso gasta uno.','textures/items/confetti_gun',true],
 ['warland:alarma','Alarma','1 chillador de sculk, 5 lingotes de hierro, 2 de cobre y redstone.\n\nActívala con redstone. Se oye hasta 192 bloques y se apaga al cortar la señal.','textures/ui/bitacora/alarma',true],
 ['umbral','El Umbral','La bruma limita la vista. Claridad I reduce la bruma. Claridad II la reduce más y añade visión nocturna. Busca las partículas sobre las escaleras para descubrir las cuevas. La brújula indica la grieta. Los bloques temporales duran 15 s.','textures/ui/bitacora/mundo_umbral'],
 ['past','El Pasado','En las ruinas, sigue las luces. No puedes llevarte objetos ni activar mecanismos.\n\nArco violeta · Plaza de los Dos Soles y estadios.\n\nArco azul · Observatorio del Eclipse. Toca una de las 12 máquinas para jugar. Resta los 2 WC de la partida al premio para calcular tu ganancia.\n\nRuleta · Mira el color del panel. Rojo o negro pagan 4 WC y verde 16.\nTres joyas · Pareja 3 WC, trío 10. Tres diamantes suman un tótem.\nSuerte de nácar · Premio de 6 WC.\nPulso de oro · El primer perfecto del día en horario de Colombia da 4 WC y una manzana dorada. Los siguientes dan 2 WC.','textures/ui/bitacora/mundo_pasado'],
 ['plush','Peluches','En la máquina de garra puedes encontrar caballo, conejo, gato, hámster, perro y rata.','textures/items/peluche_gato']
].map(row=>illustrated.has(row[0])?[...row,true]:row);
const basic=new Set(['warcoins','claims','teams','market']);
export function available(day,calendar=CALENDAR,discovered,pool=entries){
 const visited=calendar===CALENDAR&&discovered&&umbralVisits.some(key=>discovered.has(key));
 return pool.filter(([id])=>{
  if(visited&&umbralReading.has(id))return true;
  if(basic.has(id)||discovered?.has(id))return true;
  if(!Array.isArray(calendar[id]))return false;
  const [week,weekday]=calendar[id];
  return Number.isInteger(day)&&Number.isInteger(week)&&week>0&&Number.isInteger(weekday)&&weekday>=1&&weekday<=7&&day>=(week-1)*7+weekday;
 });
}
