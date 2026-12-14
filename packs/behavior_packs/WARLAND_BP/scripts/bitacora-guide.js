// [semana, día de esa semana] en la línea del lobby. Sin fecha, no se publica.
import {guideMetals} from './forge-metals.js';
import {eventCards,eventPublic} from './guide-events.js';
export const CALENDAR=Object.freeze({'warland:candil':[2,1],'warland:cascajo':[2,1],'warland:regente':[2,1],'warland:pescador':[2,1],'warland:mordebrote':[2,1],'warland:sierpe':[2,1],'warland:voltaica':[2,1],...eventPublic,...Object.fromEntries(guideMetals.map(([id])=>[id,[2,1]])),'hog:confetti_gun':[1,1],'warland:ambar_ancestral':[2,1],'warland:botas_raiz':[2,1]});
const illustrated=new Set(['warland:prisma_eco','warland:sello_corona','warland_venue:agenda','warland_venue:bestiario','warland_venue:molt_hook','warland_meteor:zephyr_panel','warland_meteor:zephyr_cloak','warland_meteor:light_ingot','warland_meteor:dark_ingot','warland_meteor:resonant_geode_ingot','warland_meteor:tempered_chitin_ingot']);
export const entries=[
 ["warland:candil", "Candil", "Pacífico. Lo encontrarás entre las sombrillas del Jardín de Esporas. Si lo lastimas, liberará polen a su alrededor.", "textures/ui/grutas/candil"],
 ["warland:cascajo", "Cascajo", "Defiende su caparazón en la Bóveda de Nácar. Si lo provocas, sal del arco de sus pinzas antes del chasquido.", "textures/ui/grutas/cascajo"],
 ["warland:regente", "Regente de Nácar", "Busca pliegues en las paredes y el techo antes de minar Corona. Al romper la veta, esquiva su picado y las escamas. Aléjate durante la onda.", "textures/ui/grutas/regente"],
 ["warland:pescador", "Pescador", "La luz que cuelga del techo del Jardín parece resina. Mira el extremo del filamento. Si ves ojos, retrocede antes de que te arrastre.", "textures/ui/grutas/pescador"],
 ["warland:mordebrote", "Mordebrote", "Permanece enraizado en el Jardín. Cuando se abra la flor, salta atrás para esquivar el mordisco venenoso.", "textures/ui/grutas/mordebrote"],
 ["warland:sierpe", "Sierpe", "Acecha en la Bóveda de Nácar. Al tomar impulso se compromete con una dirección. Apártate de lado.", "textures/ui/grutas/sierpe"],
 ["warland:voltaica", "Voltaica", "La corriente viaja por el agua conectada de las Pozas de Fulgor. Sube a una piedra cuando escuches el arco eléctrico.", "textures/ui/grutas/voltaica"],
 ...eventCards,
 ['warland:ambar_ancestral','Ámbar ancestral','La Cuna pierde su luz. Busca raíces de roble oscuro colgadas del techo de las cuevas del mundo normal, entre Y −52 y −8. Pica el ámbar colgante con un pico de netherita.','textures/items/ambar_ancestral'],
 ...guideMetals,
 ['warland:botas_raiz','Armadura de Raíz','Equípate con netherita. Con ámbar en la mano, agáchate y usa una mesa de herrería. Capucha y botas cuestan 1 por pieza. Coraza y grebas, 2. Con las 4 piezas recibes un 25 % menos de daño por caída. Tres golpes en menos de 5 s atrapan enemigos a 4 bloques durante 2 s. Recarga de 45 s.','textures/items/coraza_raiz'],
 ['warcoins','Warcoins','Ganas 1 WC cada 30 min y hasta 6 WC al día por misiones. En el cajero puedes depositar o retirar tus Warcoins. Gástalos en la tienda del lobby.','textures/ui/warland_personal/coin'],
 ['claims','Parcelas','Pulsa Asegurar. Apunta a terreno libre o a una parcela del equipo para ampliarla. Golpea para mover, usa para confirmar o agáchate al usar para cancelar.','textures/ui/bitacora/plot'],
 ['teams','Equipos','Cada integrante aporta una parcela. Al salir se libera solo tu parte y se conservan las construcciones. El líder puede invitar y gestionar las zonas.','textures/ui/bitacora/team'],
 ['market','Tienda','Cruza el portal dorado del lobby. En Salud puedes comprar un seguro para una muerte o recuperar un corazón. Provisiones vende pan y antorchas. Estilo ofrece una estela y una insignia. Pagas con Warcoins.','textures/ui/warland_personal/coin'],
 ['warland:rastreador_prototype','Cucaracha Umbral','Sus antenas captan el ruido. En el Raicero Resonante puede morder, barrer el terreno y embestir.','textures/ui/bitacora/mob_beetle'],
 ['warland:thermal_creeper_prototype','Creeper térmico','Sigue el calor y el movimiento. Su cuerpo es gris y tiene marcas rojas. Su grito precede a la persecución. Antes de detonar atrae a quienes estén cerca.','textures/ui/bitacora/mob_thermal'],
 ['warland:palpador_prototype','Palpador','En la Hondonada Silente, sus filamentos buscan movimiento. Quédate quieto durante el tanteo.','textures/ui/bitacora/mob_tendrils'],
 ['warland:shadow_boss_prototype','Sombra','Mirarla inicia la caza. Puede atraparte y llevarte al Umbral. Evita sostenerle la mirada.','textures/ui/bitacora/mob_shadow'],
 ['warland:apagavelas_prototype','Espectro','Atraviesa paredes y dispara oscuridad. El daño común lo atraviesa. Habita en el Sepulcro de Niebla.','textures/ui/bitacora/mob_ghostskull'],
 ['warland:garganta_abierta_prototype','Aullador','Localiza por el sonido. Su grito puede alertar a otras criaturas.','textures/ui/bitacora/mob_jaw'],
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
 ['warland:peto_del_osario','Peto del Osario','5 membranas de fantasma\n2 huesos y 1 hilo\n\nTe oculta del Espectro y de los phantoms.','textures/items/peto_del_osario',true],
 ['warland:espada_espectral_prueba','Espada espectral','2 membranas de fantasma, 1 fragmento de eco, 1 de amatista y 1 hueso.\n\nDaña al Espectro, al Creeper Fantasma y al phantom.','textures/items/espada_espectral_prueba',true],
 ['warland:vision_umbral','Ecolocalizador','1 sensor de sculk, 2 amatistas, 1 lingote de cobre y redstone.\n\nRevela el entorno incluso con ceguera.','textures/items/warland_echolocator',true],
 ['warland:brujula_umbral_prueba','Brújula del Umbral','1 brújula, 2 perlas de Ender y 2 amatistas.\n\nApunta a la grieta de esta visita.','textures/items/brujula_umbral_prueba_00',true],
 ['warland:claridad_umbral_i','Claridad I','1 frasco, 2 polvos de piedra luminosa y 1 amatista.\n\nDisipa la bruma cercana y la ceguera durante 4 min.','textures/items/claridad_i',true],
 ['warland:claridad_umbral','Claridad II','Claridad I, 2 zanahorias doradas y 1 perla de Ender.\n\nVisión nocturna y claridad durante 4 min.','textures/items/claridad_ii',true],
 ['hog:confetti_gun','Lanzador de confeti','Arriba, tintes rojo, verde y azul.\nDebajo, papel y pólvora.\n\nApila hasta 64. Cada uso gasta uno.','textures/items/confetti_gun',true],
 ['warland:alarma','Alarma','1 chillador de sculk, 5 lingotes de hierro, 2 de cobre y redstone.\n\nLa señal activa la sirena.','textures/ui/bitacora/alarma',true],
 ['umbral','El Umbral','La bruma limita la vista. Usa Claridad I para ver más lejos o Claridad II para ver en la oscuridad. Sigue la brújula hasta la grieta. Los bloques temporales duran 15 s.','textures/ui/bitacora/mundo_umbral'],
 ['past','El Pasado','En el lobby, el arco azul lleva al Salón del Eclipse. Juega gratis por puntos. El violeta lleva a deportes. En las ruinas, sigue las luces para encontrar la salida. No puedes llevarte objetos ni activar mecanismos.','textures/ui/bitacora/mundo_pasado'],
 ['plush','Peluches','En la máquina de garra puedes encontrar caballo, conejo, gato, hámster, perro y rata.','textures/items/peluche_gato']
].map(row=>illustrated.has(row[0])?[...row,true]:row);
const basic=new Set(['warcoins','claims','teams','market']);
export function available(day,calendar=CALENDAR,discovered){
 return entries.filter(([id])=>{
  if(basic.has(id)||discovered?.has(id))return true;
  if(!Array.isArray(calendar[id]))return false;
  const [week,weekday]=calendar[id];
  return Number.isInteger(day)&&Number.isInteger(week)&&week>0&&Number.isInteger(weekday)&&weekday>=1&&weekday<=7&&day>=(week-1)*7+weekday;
 });
}
