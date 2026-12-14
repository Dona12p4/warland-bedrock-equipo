// Guide data only. No simulation ticks, event spawns or player mutations.
// Chapters 0–3 are the original journal routes. Keep their indices stable.
const leaf='textures/ui/bitacora/', items='textures/items/';
const meteor='warland_meteor:', venue='warland_venue:';
export const eventChapters=['Eventos','Forja astral','Deportes'];
export const eventBadges=['textures/ui/warland_venue/agenda/book',leaf+'event_smith_preview_npc',items+'soccer_ball_classic'];
const beasts=[
 ['geode_colossus','Coloso de Geoda','En la sabana, busca un rinoceronte con cristales verdes. Cuando se petrifica, observa su lomo. Sus fragmentos líticos se combinan con amatista.'],
 ['astral_centipede','Ciempiés Astral','En el desierto se entierra bajo la arena. Vigila el suelo cuando se pierda de vista. Sus fragmentos quitinosos sirven para la aleación de quitina.'],
 ['coastal_crab','Crustáceo costero','Reconócelo en la playa por su caparazón turquesa y sus pinzas desiguales. Con una pinza de muda y dos hilos puedes fabricar un gancho.'],
 ['golden_owl','Búho Áureo del Páramo','Busca sus runas en los picos escarpados. Míralo al despegar. Sus plumas permiten tejer el paño que necesitas para la Capa de los Céfiros.'],
 ['gorilla','Gorila de la selva','Se desplaza sobre los nudillos en los claros de la selva. Al bajar al 20 % de vida puede entregar el Tótem del Rugido Primordial.']
];
const defenders=[
 ['rift_stalker','Acechador umbrío','Abre el asalto de la grieta. Se acerca a pie mientras los tiradores atacan a distancia. Intercéptalo antes de que alcance el cristal.'],
 ['rift_archer','Tirador umbrío','Dispara desde lejos. En la segunda oleada también hay tiradores en los dos puestos elevados. Revisa ambos flancos antes de reparar.'],
 ['rift_invoker','Invocador menor','En la segunda oleada lanza pulsos de oscuridad cada 12 s. Aléjate más de 8 bloques para salir de su alcance.'],
 ['rift_brute','Bruto de obsidiana','Entra por los pasillos durante la tercera oleada. Cada golpe al cristal le quita 11 puntos de vida. Evita que varios lleguen juntos.'],
 ['rift_ravager','Devastador de obsidiana','En la tercera oleada avanza junto a los brutos. Cada impacto resta 15 puntos al núcleo. Mantén libre el espacio junto al cristal.'],
 ['rift_herald','Heraldo del Eclipse','Jefe de la cuarta oleada. Puedes vencerlo o mantener el cristal en pie durante los 105 s del asalto. Los acechadores siguen llegando.']
];
const encounters=[
 [venue+'agenda','Agenda de eventos','Combina un libro y papel o escribe /warland:agenda. Consulta los 30 retos diarios y sus premios. Pulsa Ver eventos del mundo para leer las cuatro crónicas.',eventBadges[0]],
 [venue+'bestiario','Bestiario','Combina un libro y una pluma. Mira a un coloso en acción a menos de 40 bloques, sin obstáculos. Al registrar su conducta también se revela su ficha en Criaturas.',items+'warland_venue_bestiario'],
 ['event_meteor','Meteorito astral','Busca la zona del impacto en el mundo normal. Cuando se abra el núcleo del meteorito, pica las vetas lilas con diamante o netherita. Cada núcleo entrega un fragmento astral.',leaf+'event_falling_meteor_v2'],
 ['event_smith','Herrero Nómada','Visita el campamento con el equipo en el inventario. Cada trabajo cuesta además 2 polvos de blaze. Tienes dos trabajos por visita. Consulta Forja astral.',eventBadges[1]],
 ['event_colossi','Colosos errantes','Sigue la Agenda. Hay cinco encuentros en sabana, desierto, playa, picos escarpados y selva. Lleva el Bestiario para consultar tus notas.',leaf+'mob_geode_colossus'],
 ['event_rift','Grietas del Vacío','Defiende el cristal de 500 PV. La defensa completa tiene cuatro oleadas de 75, 90, 90 y 105 s. Durante la apertura, consulta a los atacantes en Criaturas.',leaf+'event_ancient_crystal'],
 ['event_repair','Reparar el cristal','Agáchate a menos de 3,5 bloques del cristal dañado durante 4 s. Un pulso recupera 20 PV. Si recibe daño, empieza de nuevo. Máximo de 100 PV por oleada.',leaf+'event_ancient_crystal'],
 [meteor+'astral_repair_core','Núcleo de reparación','El cofre astral de la grieta puede contener este núcleo, materiales de forja y libros. Para curar el cristal durante la defensa basta con agacharte junto a él.',items+'warland_meteor_astral_repair_core'],
 ['event_books','Libros de la grieta','Busca libros en el cofre astral. Alcance de fibra y Carrete veloz mejoran el gancho. Corriente sostenida y Segunda ráfaga mejoran la capa.',items+'warland_venue_zephyr_cloak']
];
const alloys=[
 ['light_ingot','Luz','fragmentos astrales','un fragmento de eco'],
 ['dark_ingot','Oscuridad','fragmentos astrales','una rosa de Wither'],
 ['resonant_geode_ingot','Geoda Resonante','fragmentos líticos','un fragmento de amatista'],
 ['tempered_chitin_ingot','Quitina Templada','fragmentos quitinosos','polvo de blaze']
];
const equipment=[
 ['astral_spear','Lanza Astral','Lanza de netherita y 1 lingote de Luz.','Golpe base 9, recarga 1,15 s. Su pulso empuja y levanta a los enemigos frente a ti.'],
 ['horizon_bow','Arco de Horizonte','Arco y 1 lingote de Luz.','Sus flechas caen menos durante los primeros 40 bloques.'],
 ['void_scythe','Guadaña del Vacío','Hacha de netherita y 3 lingotes de Oscuridad.','Golpe base 11, recarga 0,7 s. Su barrido puede alcanzar a dos objetivos adicionales.'],
 ['shadow_daggers','Dagas de Sombra','2 palos y 2 lingotes de Oscuridad.','Golpe base 6, recarga 0,35 s. Paso Umbrío funciona fuera del Umbral. Deja una ranura libre para las dagas.'],
 ['telluric_hammer','Martillo Telúrico','Hacha de netherita y 3 lingotes de Geoda Resonante.','Golpe base 11, recarga 1,05 s. Su onda empuja a los enemigos cercanos.'],
 ['chitin_staff','Báculo de Quitina','2 varas de blaze y 2 lingotes de Quitina Templada.','Golpe base 8, recarga 0,7 s. Sus mandíbulas avanzan en línea y debilitan al enemigo.']
];
const suits=[
 ['astral_light','Luz','Con media vida o menos recibes un 15 % menos de daño de golpes y proyectiles.'],
 ['astral_dark','Oscuridad','Ganas daño en la oscuridad y pegas más fuerte con media vida o menos.'],
 ['geode','Geoda','Resiste el empuje y la lentitud. El tercer puñetazo golpea en cono.'],
 ['chitin','Quitina','Reduce el daño por caída, fuego y proyectiles de otros jugadores.']
];
const gear=[
 [meteor+'fragment','Fragmento astral','Extrae los núcleos del meteorito. Reúne 8 fragmentos para preparar un lingote de Luz o un lingote de Oscuridad.',items+'warland_meteor_fragment'],
 ...alloys.map(([id,name,part,center])=>[meteor+id,'Lingote de '+name,'Coloca '+center+' en el centro y rodéalo con 8 '+part+'. Refina la mezcla en el alto horno.',items+'warland_meteor_'+id]),
 ...equipment.map(([id,name,cost,effect])=>[meteor+id,name,cost+' Añade 2 polvos de blaze en el campamento del herrero. '+effect,items+'warland_meteor_'+id+(id==='horizon_bow'?'_standby':'')]),
 ...suits.flatMap(([id,name,effect],n)=>['helmet','chestplate','leggings','boots'].map((part,i)=>[
  meteor+id+'_'+part,['Casco','Peto','Grebas','Botas'][i]+' de '+name,
  'Herrero Nómada · '+[2,3,2,1][i]+' de '+alloys[n][1]+', '+['casco','peto','grebas','botas'][i]+' de netherita y 2 polvos de blaze. Con las cuatro piezas, '+effect[0].toLowerCase()+effect.slice(1),
  items+'warland_meteor_'+id+'_'+part])),
 [venue+'molt_hook','Gancho de muda','Combina 1 pinza del Crustáceo costero con 2 hilos. Apunta a la roca para engancharte. Puede amortiguar la caída. No funciona en el Umbral.',items+'warland_venue_molt_hook'],
 [meteor+'zephyr_panel','Paño del Céfiro','Combina 6 plumas del Búho Áureo, 1 membrana de fantasma, 1 lingote de oro y 1 fragmento de amatista. Necesitas dos paños para la capa.',items+'warland_venue_zephyr_panel'],
 [meteor+'zephyr_cloak','Capa de los Céfiros','Combina 2 paños del Céfiro y 1 hilo. Equipa la capa. Salta y vuelve a pulsar salto en el aire para abrirla. Solo puedes volar fuera del Umbral.',items+'warland_venue_zephyr_cloak'],
 [meteor+'primordial_totem','Tótem del Rugido Primordial','Lo entrega el Gorila de la selva. El rugido ayuda al grupo y frena a los hostiles. Recarga de 18 s. El impulso en terreno difícil se bloquea en el Umbral.',items+'warland_venue_primordial_totem']
];
const sport=[
 ['sports_menu','Entrar a la cancha','Cruza el arco violeta. Rojo para fútbol, cian para Ultimate. Toca el mando o usa /warland:deportes. Guarda los objetos ajenos al partido en la taquilla antes de entrar.','sports_menu'],
 ['soccer_ball','Fútbol','Coloca el balón para practicar. Selecciona la bota y camina hacia él para conducirlo. Acércate al rival para disputar la posesión.','soccer_ball_classic'],
 ['soccer_boot','Bota de fútbol','Con la bota seleccionada, mira el balón de cerca. Mantén pulsado Usar y suelta para chutar. Gira la cámara mientras cargas para dar efecto.','soccer_boot'],
 ['goalkeeper_gloves','Portería','Equipa los guantes en la mano secundaria. Dentro de tu área mira al suelo para colocar el balón o al frente para sacar. Un saque directo con la mano no marca gol.','goalkeeper_gloves'],
 ['frisbee','Ultimate','Recibe el pase de un compañero dentro de la zona de ataque para sumar un punto. Comprueba hacia dónde ataca tu equipo después de anotar.','frisbee_blue'],
 ['frisbee_gold','Lanzar el disco','Mantén pulsado Usar y suelta para lanzar. Gira la cámara al cargar para darle efecto. Agáchate si quieres enviar el disco por arriba.','frisbee_gold']
].map(([id,name,text,icon])=>['warland:'+id,name,text,items+icon]);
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
