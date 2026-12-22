// Guide data only. No simulation ticks, event spawns or player mutations.
// Chapters 0–3 are the original journal routes. Keep their indices stable.
const leaf='textures/ui/bitacora/', items='textures/items/';
const meteor='warland_meteor:', venue='warland_venue:';
export const eventChapters=['Eventos','Forja astral','Deportes'];
export const eventBadges=['textures/ui/warland_venue/agenda/book',leaf+'event_smith_preview_npc',items+'soccer_ball_classic'];
const beasts=[
 ['geode_colossus','Coloso de Geoda','En la sabana, busca un rinoceronte con cristales verdes. Cuando se petrifica, observa su lomo. Sus fragmentos líticos se combinan con amatista.'],
 ['astral_centipede','Ciempiés Astral','En el desierto se entierra bajo la arena. Vigila el suelo cuando se pierda de vista. Sus fragmentos quitinosos sirven para la aleación de quitina.'],
 ['coastal_crab','Crustáceo costero','En la playa, busca su caparazón turquesa y sus pinzas desiguales. Al perder la mitad de su vida, muda y suelta una pinza de muda. Combínala con dos hilos para fabricar un gancho.'],
 ['golden_owl','Búho Áureo del Páramo','Busca sus runas en las montañas. Recorre los picos escarpados, helados o rocosos, las arboledas, las laderas nevadas y las praderas. Míralo al despegar. Sus plumas permiten tejer el paño que necesitas para la Capa de los Céfiros.'],
 ['gorilla','Gorila de la selva','Se desplaza sobre los nudillos en los claros de la selva. Al bajar al 20 % de vida puede entregar el Tótem del Rugido Primordial.']
];
const defenders=[
 ['rift_stalker','Acechador umbrío','Abre el asalto de la grieta. Se acerca a pie mientras los tiradores atacan a distancia. Intercéptalo antes de que alcance el cristal.'],
 ['rift_archer','Tirador umbrío','Dispara desde lejos. En la segunda oleada también hay tiradores en los dos puestos elevados. Revisa ambos flancos antes de reparar.'],
 ['rift_invoker','Invocador menor','En la segunda oleada lanza pulsos de oscuridad cada 12 s. Aléjate más de 8 bloques para salir de su alcance.'],
 ['rift_brute','Bruto de obsidiana','Entra por los pasillos durante la tercera oleada. Cada golpe al cristal le quita 11 puntos de vida. Evita que varios lleguen juntos.'],
 ['rift_ravager','Devastador de obsidiana','En la tercera oleada avanza junto a los brutos. Cada impacto resta 15 puntos al cristal. Mantén libre el espacio junto al cristal.'],
 ['rift_herald','Heraldo del Eclipse','Jefe de la cuarta oleada. Puedes vencerlo o mantener el cristal en pie durante los 105 s del asalto. Los acechadores siguen llegando.']
];
const eventArt='textures/ui/warland_venue/events/';
const encounters=[
 [venue+'agenda','Agenda de eventos','Combina un libro y papel o escribe /warland:agenda. Consulta los 30 retos diarios y sus premios.\n\nAbre Ver eventos del mundo para consultar las cuatro crónicas. Administración decide las fechas o inicia los eventos manualmente. Leer una ficha no activa el evento.',eventBadges[0]],
 [venue+'bestiario','Bestiario','Combina un libro y una pluma. Agáchate al usar el Bestiario para consultar tu progreso. Mira a un coloso en acción a 40 bloques o menos, sin obstáculos. Al registrar su conducta también se revela su ficha en Criaturas.',items+'warland_venue_bestiario'],
 ['event_meteor','Meteorito astral','Busca el impacto en el mundo normal. El impacto inicia un plazo de 30 min. Tras 3 min de sellado quedan 27 min para extraer los 24 núcleos del meteorito entre todos. Usa un pico de diamante o netherita. Cada núcleo entrega un fragmento astral.',leaf+'event_falling_meteor_v2'],
 ['event_smith','Herrero Nómada','Toca al Herrero con la pieza en la mochila, sin equiparla. En el campamento del Herrero no hay combate entre jugadores. Tienes dos trabajos por visita. Cada uno cuesta además 2 polvos de blaze. En una visita normal dura 35 min por defecto. El santuario cubre 15 bloques de radio. El Herrero avisa 5 min antes de partir. Consulta Forja astral.',eventBadges[1]],
 ['event_colossi','Colosos errantes','Consulta la Agenda y lleva el Bestiario. Hay cinco encuentros en sabanas, desiertos, playas, regiones de montaña y selvas. El Búho Áureo del Páramo también puede aparecer en praderas.',eventArt+'colossi'],
 ['event_rift','Grietas del Vacío','Defiende el cristal de 500 PV. Tócalo durante la cuenta atrás para adelantar el comienzo. Las oleadas duran 75, 90, 90 y 105 s. Derribar al Heraldo del Eclipse termina la última. Consulta Reparar el cristal y Cofre Astral Sellado para prepararte.',leaf+'event_ancient_crystal'],
 ['event_repair','Reparar el cristal','Agáchate junto al cristal dañado, a 3,5 bloques o menos, durante 4 s. Cada defensor puede restaurar 20 PV por pulso. Si el cristal recibe daño, se interrumpe la reparación. El equipo comparte un límite de 100 PV por oleada. Al completar una recupera hasta 30 PV. Tras la tercera vuelve a 500.',eventArt+'repair'],
 [meteor+'astral_repair_core','Núcleo de reparación','Combina el núcleo y una pieza de la Forja astral en un yunque para restaurar toda su durabilidad. Sirve para las 16 piezas de armadura y las 6 armas. Puede salir en el Cofre Astral Sellado. Para reparar el cristal durante la defensa solo tienes que agacharte junto a él.',items+'warland_meteor_astral_repair_core'],
 ['event_books','Libros de la grieta','Sostén el libro, agáchate y úsalo sobre piedra, roca, pizarra profunda, tierra o un bloque de césped. Deja la pieza en la mochila y elígela en el menú.\n\nAplicar I cuesta 5 niveles. Aplicar II o mejorar una pieza de I a II cuesta 10. Fusionar dos libros I iguales cuesta 6.\n\nSifón Astral · Impulso Cinético · Égida de Contraataque\nAlcance de fibra · Carrete veloz\nCorriente sostenida · Segunda ráfaga',eventArt+'books']
];
const alloys=[
 ['light_ingot','Luz','fragmentos astrales','un fragmento de eco'],
 ['dark_ingot','Oscuridad','fragmentos astrales','una rosa de Wither'],
 ['resonant_geode_ingot','Geoda Resonante','fragmentos líticos','un fragmento de amatista'],
 ['tempered_chitin_ingot','Quitina Templada','fragmentos quitinosos','polvo de blaze']
];
const equipment=[
 ['astral_spear','Lanza Astral','Lanza de netherita y 1 lingote de Luz.','Golpe base 9 cada 1,15 s.\n\nAgáchate y pulsa Usar. El pulso empuja y levanta a los enemigos de frente con caída lenta de 1,5 s. Gasta 12 de durabilidad. Recarga en 12 s.'],
 ['horizon_bow','Arco de Horizonte','Arco y 1 lingote de Luz.','La flecha cae menos en los primeros 40 bloques.\n\nDispara agachado para causar Lentitud III durante 3 s en un radio de 4 bloques. Gasta 12 de durabilidad. Recarga en 14 s.'],
 ['void_scythe','Guadaña del Vacío','Hacha de netherita y 3 lingotes de Oscuridad.','Golpe base 11 cada 0,7 s. El barrido alcanza hasta dos enemigos extra.\n\nCon más de dos corazones pulsa Usar. Sacrificas dos corazones para cargar el próximo golpe con marchitamiento. Golpea antes de 5 s. Recarga en 14 s.'],
 ['shadow_daggers','Dagas de Sombra','2 palos y 2 lingotes de Oscuridad. Deja un hueco libre.','Golpe base 6 cada 0,35 s.\n\nPulsa Usar para avanzar hasta 4 bloques con invisibilidad breve. Puedes repetir en los siguientes 5 s. Recarga en 12 s. El Paso Umbrío se bloquea en el Umbral.'],
 ['telluric_hammer','Martillo Telúrico','Hacha de netherita y 3 lingotes de Geoda Resonante.','Golpe base 11 cada 1,05 s.\n\nAgáchate y pulsa Usar. La onda empuja y ralentiza 2 s a los enemigos en 5 bloques. Gasta 10 de durabilidad. Recarga en 12 s.'],
 ['chitin_staff','Báculo de Quitina','2 varas de blaze y 2 lingotes de Quitina Templada. Deja un hueco libre.','Golpe base 8 cada 0,7 s.\n\nAgáchate y pulsa Usar. Las mandíbulas avanzan en línea hasta 8 bloques y debilitan al enemigo 3 s. Gasta 8 de durabilidad. Recarga en 10 s.']
];
const suits=[
 ['astral_light','Con media vida o menos recibes un 15 % menos de daño de golpes y proyectiles. Cada 75 s recibes un efecto positivo al azar durante 15 s.'],
 ['astral_dark','Con media vida o menos haces un 20 % más de daño cuerpo a cuerpo. Cada nivel de luz por debajo de 15 añade un 2 % a golpes y proyectiles, hasta un 30 %. Con ambos bonos, tus golpes ganan hasta un 50 %.'],
 ['geode','Recibes un 15 % menos de daño cuerpo a cuerpo de otros jugadores. Resistes un 65 % del empuje horizontal y eres inmune a Lentitud. El tercer puñetazo golpea en cono. Agáchate al golpear para adelantarlo. Recarga en 6 s.'],
 ['chitin','Recibes un 35 % menos de daño por caída y fuego, salvo lava, y un 20 % menos por proyectiles de jugadores. Ganas Velocidad I al moverte. Agáchate y salta en suelo blando para excavar. Al emerger golpeas, empujas y ciegas. Recarga en 16 s.']
];
const armorPart=['Casco','Peto','Pantalones','Botas'];
function suitTitle(n,i){
 const suffix=['de Luz','de la Oscuridad',['sísmico','sísmico','sísmicos','sísmicas'][i]+' de Geoda','del Ciempiés'][n];
 return armorPart[i]+' '+suffix;
}
const gear=[
 [meteor+'fragment','Fragmento astral','Extrae los núcleos del meteorito con un pico de diamante o netherita.\n\nRodea el centro con 8 fragmentos astrales. Para el lingote de Luz coloca un fragmento de eco en el centro. Para el lingote de Oscuridad coloca una rosa de Wither.\n\nLa mesa produce un lingote sin refinar. Termina el proceso en el alto horno.',items+'warland_meteor_fragment'],
 ...alloys.map(([id,name,part,center],n)=>[meteor+id,'Lingote de '+name+(n<2?' Refinado':''),'Coloca '+center+' en el centro y rodéalo con 8 '+part+'. '+(n<2?'Pasa el lingote sin refinar por el alto horno.':'Refina la mezcla en el alto horno.'),items+'warland_meteor_'+id]),
 ...equipment.map(([id,name,cost,effect])=>[meteor+id,name,cost+' Añade 2 polvos de blaze en el campamento del herrero.\n\n'+effect,items+'warland_meteor_'+id+(id==='horizon_bow'?'_standby':'')]),
 ...suits.flatMap(([id,effect],n)=>['helmet','chestplate','leggings','boots'].map((part,i)=>[
  meteor+id+'_'+part,suitTitle(n,i),
  'Lleva al Herrero Nómada la pieza de netherita ('+armorPart[i].toLowerCase()+'), '+['2 lingotes','3 lingotes','2 lingotes','1 lingote'][i]+' de '+alloys[n][1]+' y 2 polvos de blaze. Al mejorarla pierde el adorno.\n\nCon las cuatro piezas\n'+effect,
  items+'warland_meteor_'+id+'_'+part])),
 [venue+'molt_hook','Gancho de muda','Combina 1 pinza del Crustáceo costero con 2 hilos. Apunta a un bloque sólido a 2–25 bloques y pulsa Usar. Para frenar una caída, apunta al suelo bajo tus pies y aterriza en ese bloque antes de que se recoja.\n\nCambiar de ranura cancela el tirón. Recarga en 4,25 s. Tiene 2031 puntos de durabilidad. Irrompibilidad reduce el desgaste. No funciona en el Umbral, sobre montura ni durante cinemáticas. Consulta Alcance de fibra y Carrete veloz.',items+'warland_venue_molt_hook'],
 [meteor+'zephyr_panel','Paño del Céfiro','Combina 6 plumas del Búho Áureo, 1 membrana de fantasma, 1 lingote de oro y 1 fragmento de amatista. Necesitas dos paños para la capa.',items+'warland_venue_zephyr_panel'],
 [meteor+'zephyr_cloak','Capa de los Céfiros','Combina 2 paños del Céfiro y 1 hilo. Equípala en lugar del peto. Pulsa salto en el aire para planear sin daño de caída. Vuelve a pulsar para subir con una ráfaga por vuelo. Sin ráfaga, salto cierra la capa. Aterriza y espera la recarga de 12 s.\n\nGasta 1 de 592 por segundo. En el yunque, una pluma del Céfiro repone 148. No se abre en el Umbral, en agua, trepando ni sobre montura.',items+'warland_venue_zephyr_cloak'],
 [meteor+'primordial_totem','Tótem del Rugido Primordial','El Gorila de la selva lo suelta una vez al llegar al 20 % de vida. Recógelo antes que otros.\n\nPulsa Usar en la mano principal o agáchate con el tótem en la secundaria. Tras 0,75 s el rugido empuja en un cono de 60° a 8 bloques y causa Lentitud IV por 5 s. Los aliados visibles a 6 bloques ganan Fuerza I y Velocidad I por 5 s. Recarga en 18 s.\n\nLa mano secundaria ayuda en telarañas, bayas, lodo y nieve en polvo, salvo en el Umbral.',items+'warland_venue_primordial_totem']
];
const sport=[
 ['sports_menu','Entrar a la cancha','Cruza el arco violeta de La Cuna. El rojo lleva al fútbol en Brasa y el cian a Ultimate en Fulgor. También puedes usar /warland:deportes.\n\nGuarda tus cosas en la taquilla. El mando izquierdo abre el partido. El derecho entrega solo el equipo que te falta. Deja huecos libres y espera 5 min entre entregas.','sports_menu'],
 ['soccer_ball','Fútbol','Coloca el balón para practicar en Brasa. Lleva la bota en la mano principal y avanza hacia el balón para conducirlo. Acércate al rival para disputar la posesión.\n\nReto del día 13\nPasa 3 min en Brasa para ganar 10 piezas de pollo cocido.','soccer_ball_classic'],
 ['soccer_boot','Bota de fútbol','Selecciona la bota y mira el balón a 3 bloques o menos. Si lo controla un rival, disputa primero la posesión. Mantén Usar y suelta para chutar. Gira la cámara al cargar para dar efecto. Agáchate para elevar el tiro y darle más fuerza.','soccer_boot'],
 ['goalkeeper_gloves','Portería','Equipa los guantes en la mano secundaria. Agáchate para ampliar tu alcance al atrapar. En tu área mira al suelo para colocar el balón o al frente para sacar. Mantén Usar y suelta para ajustar la fuerza. Un saque directo con la mano no marca gol.','goalkeeper_gloves'],
 ['frisbee','Ultimate','En Fulgor usa el mando izquierdo para crear un partido o unirte. Cada cancha lleva su marcador. El rival recibe el saque. Atrapa el pase de un compañero en la zona de ataque. Ni los rebotes ni los pases a ti mismo cuentan.\n\nReto del día 17\nPasa 3 min en Fulgor para ganar 10 zanahorias doradas.','frisbee_blue'],
 ['frisbee_gold','Lanzar el disco','Pide el disco azul al mando derecho. Mantén Usar y suelta para lanzar. Gira la cámara al cargar para dar efecto. Agáchate para enviar el disco por arriba.','frisbee_blue']
].map(([id,name,text,icon])=>['warland:'+id,name,text,id==='frisbee_gold'?eventArt+'disc_throw':items+icon]);
const eventMobs=[...beasts,...defenders].map(([key,name,text])=>[(key==='coastal_crab'||key.startsWith('rift_')?venue:meteor)+key,name,text,leaf+'mob_'+key]);
export const newChapters=[encounters,gear,sport];
export const eventCards=[...eventMobs,...newChapters.flat()];
export const eventCategory=new Map(newChapters.flatMap((tab,i)=>tab.map(([id])=>[id,i+4])));
export const eventPublic=Object.fromEntries([...eventCategory.keys()].map(id=>[id,[1,1]]));
export function eventDiscoveries(player,world){
 const ids=new Set();
 for(const [key] of beasts){
  if(player?.getDynamicProperty?.(venue+'observed_'+key)===true)ids.add((key==='coastal_crab'?venue:meteor)+key);
 }
 const session=world?.getDynamicProperty?.(venue+'rift_session');
 if(typeof session==='string'){
  try{
   const phase=JSON.parse(session)?.phase;
   if(phase==='open'||phase==='reward')for(const [key] of defenders)ids.add(venue+key);
  }catch{/* An incomplete event record must not block the journal. */}
 }
 return ids;
}
