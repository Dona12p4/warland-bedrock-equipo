// The HTML reader and the journal share the same reference cards and destinations.
// IDs match the packs. The guard is an existing card, never a separate unlock flag.
const bookArt='textures/ui/bitacora/',itemArt='textures/items/';
function referencePages(){
 const pages=[];
 add('warland:cajero','Cajero','Elige Consignar y coloca tus monedas en las 16 casillas disponibles. Para sacar monedas elige Retirar y escribe la cantidad de Warcoins. Revisa el importe antes de confirmar. Sin seguro, otros pueden recoger tus monedas físicas al morir.','textures/ui/warland_venue/events/cajero',0);
 function add(id,title,body,icon,chapter,guard){
  pages.push({id,title,body,icon,chapter,guard,extra:true});
 }
 add('warland_meteor:core','Núcleo del meteorito','Es el bloque de vetas lilas del meteorito astral. Espera a que se abra y usa un pico de diamante o netherita. Cada núcleo entrega un fragmento astral.','textures/blocks/warland_meteor_core',4);
 for(const [id,title,body] of [
  ['colossus_fragment','Fragmento Lítico de Geoda','El Coloso de Geoda deja 24 fragmentos para repartir. Recógelos del suelo. Rodea un fragmento de amatista con 8 fragmentos líticos para preparar la mezcla de Geoda Resonante.'],
  ['centipede_fragment','Fragmento Quitinoso del Desierto','El Ciempiés Astral deja 24 fragmentos para repartir. Recógelos del suelo. Rodea un polvo de blaze con 8 fragmentos quitinosos para preparar la mezcla de Quitina Templada.'],
  ['molt_claw','Pinza de muda','El Crustáceo costero suelta una al mudar cuando le queda la mitad de vida o menos. Combínala con dos hilos para fabricar el gancho de muda.'],
  ['zephyr_feather','Pluma del Céfiro','El Búho Áureo del Páramo deja 24 plumas para repartir. Recógelas del suelo. Usa 6 para un paño del Céfiro y 2 paños para una capa de los Céfiros. Una pluma repara 148 puntos de la capa en el yunque.']
 ]){
  const ns=id==='molt_claw'?'warland_venue':'warland_meteor';
  add(ns+':'+id,title,body,itemArt+(id==='zephyr_feather'?'warland_venue':ns)+'_'+id,5);
 }
 for(const [id,title] of [['light_ingot','Luz'],['dark_ingot','Oscuridad'],['resonant_geode_alloy','Geoda Resonante'],['tempered_chitin_alloy','Quitina Templada']])
  add('warland_meteor:raw_'+id,id.endsWith('_ingot')?'Lingote de '+title+' sin refinar':'Mezcla de '+title,'Combina los ingredientes en la mesa de trabajo. Usa el alto horno para obtener el lingote de '+title+(id.endsWith('_ingot')?' Refinado':'')+'.',itemArt+'warland_meteor_raw_'+id,5);
 for(const [id,title,guard,body] of [
  ['brasa_en_bruto','Brasa en bruto','lingote_brasa','Pica las vetas de Brasa con un pico de Raíz o superior en el Nether, entre Y 15 y 96. Usa el horno o el alto horno para obtener el lingote de Brasa.'],
  ['geoda_eco','Geoda de Eco','prisma_eco','Busca las vetas en el suelo de la Hondonada Silente. Pica con un pico de Brasa o superior y combina la geoda con un fragmento de amatista para fabricar el prisma de Eco.'],
  ['opalo_corona','Ópalo de Corona','sello_corona','Se extrae en la Bóveda de Nácar con un pico de Eco o superior. Se combina con dos lingotes de oro para crear el sello de Corona.']
 ])add('warland:'+id,title,body,itemArt+id,2,'warland:'+guard);
 for(const [id,title,body,icon,chapter,guard] of [
  ['lobby','La Cuna','Dorado · Tienda\nVioleta · Deportes\nAzul · Observatorio\nVerde · Viaje aleatorio a tierra firme entre 160 y 1000 bloques.\n\nPara volver, elige Ir al lobby en la Bitácora. Quédate quieto 10 s o se cancela el viaje. No está disponible en el primer recorrido ni en cinemáticas. En el Umbral solo pueden usarlo los administradores.','sanctuary',0],
  ['mandate','Primer Mandato','La administración puede activar la pérdida de corazones entre los días 7 y 30. Si está activa, continúa tras el día 30. Consulta /warland:vida para ver si está activa y cuánta vida máxima te queda.\n\nPierdes hasta un corazón de vida máxima al morir, incluso con seguro. Conservas al menos medio. Solo en la beta puedes recuperar uno por 100 WC o el último medio por 50 WC. En la beta gratuita no pagas.','mandate',0],
  ['insurance','Seguro','Si está disponible en Salud, el seguro cuesta 40 WC y conserva tus objetos durante una muerte. No protege la experiencia ni los corazones.\n\nCon el Primer Mandato puedes perder hasta un corazón al morir. Siempre conservas medio. Solo en la beta recuperas un corazón por 100 WC o el último medio por 50 WC. En la beta gratuita no pagas.','life',0],
  ['missions','Misiones diarias','En la Bitácora abre Misiones. Cumple en orden los objetivos de tiempo conectado, enemigos derrotados y chunks explorados. Los premios de 1, 2 y 3 WC se abonan solos al cumplir cada dificultad.','quest',0],
  ['claim_tool','Delimitador','Deja un hueco en la barra rápida y abre Parcelas. Elige Uso personal si aún no tienes equipo o Asegurar si ya perteneces a uno y no tienes parcela. Tienes 2 min para confirmar. Golpea para mover la selección, usa para confirmar o agáchate al usar para cancelar.','plot',0],
  ['hollow','Hondonada Silente','Bioma del Umbral. Busca las vetas de la geoda de Eco en el suelo y presta atención a las vibraciones.','sanctuary',3,'warland:prisma_eco'],
  ['vault','Bóveda de Nácar','Una caverna independiente de cristales y arcos. Allí se extrae el ópalo de Corona.','sanctuary',3,'warland:sello_corona'],
  ['garden','Jardín de Esporas','Busca las gotas de Resina lúcida bajo las raíces. Guarda dos para los hongos junto al ciervo dormido.','sanctuary',3,'warland:sello_corona'],
  ['roots','Raicero Resonante','Es la zona del Umbral donde la Cucaracha Umbral detecta los pasos. Las botas de la armadura de Raíz ayudan a amortiguarlos.','sanctuary',3,'umbral'],
  ['mist','Sepulcro de Niebla','Hábitat del Espectro y del Creeper Fantasma en el Umbral. Consulta sus fichas antes de entrar.','sanctuary',3,'umbral'],
  ['ash','Cuenca de Ceniza','Aquí viven el Creeper térmico y el Creeper Magma.','sanctuary',3,'umbral'],
  ['arcade','Máquina de garra','Toca la máquina y mueve la garra con los controles de movimiento. Vuelve a tocarla o pulsa atacar para bajar la garra. Agáchate para salir. Consulta Peluches para ver los premios.','craft',2,'plush'],
  ['chest','Cofre Astral Sellado','Inflige al menos 25 PV de daño a enemigos de la grieta. Tras la victoria tienes 30 s para tocar el cofre junto al cristal y recoger tu botín personal.\n\nPuede incluir un Núcleo de reparación (75 %) y uno de los Libros de la grieta de nivel I (60 %). Los cofres de provisiones y materiales no requieren daño.','chest',4],
  ['crystal','Cristal de la grieta','Defiéndelo durante las cuatro oleadas de las Grietas del Vacío. Para reparar el cristal, agáchate junto a él. Al vencer, busca aquí el Cofre Astral Sellado.','crystal',4],
  ['forge','Forja astral','Combina los materiales del meteorito astral o de los colosos errantes en la mesa de trabajo. Refina en el alto horno.\n\nLleva la pieza base en la mochila, sin equiparla, los lingotes y 2 polvos de blaze al Herrero Nómada. Antes de confirmar, revisa la pieza. Conserva encantamientos y desgaste proporcional, pero pierde el adorno. Deja un hueco extra para dagas o báculo. Tienes dos trabajos por visita.','event_smith_preview_npc',5],
  ['astral_siphon','Sifón Astral','Para armas de la Forja astral, espadas, hachas o arcos normales. Al derrotar a un enemigo con el arma recuperas 1 PV en nivel I o 2 PV en nivel II. Recarga de 4 s.','astral_siphon',4],
  ['kinetic_leap','Impulso Cinético','Para botas normales o de la Forja astral. Corre y salta desde suelo firme. Saltas más alto y amortiguas 2,5 bloques extra de caída en nivel I o 3,5 en nivel II. Recarga de 5 s.','kinetic_leap',4],
  ['counter_aegis','Égida de Contraataque','Para petos normales o de la Forja astral. El cuarto golpe de combate avisa. Al quinto, ganas Absorción I y repeles enemigos a 3 bloques. En nivel I dura 4 s y devuelve 2 de daño. En II dura 6 s y devuelve 3. Recarga de 10 s.','counter_aegis',4],
  ['hook_reach','Alcance de fibra','El Gancho de muda alcanza 25 bloques de base. Con este libro llega a 32 en nivel I y 40 en nivel II.','hook_reach',4],
  ['hook_reel','Carrete veloz','Vuelve a lanzar el Gancho de muda tras 3,5 s en nivel I o 2,75 s en nivel II. Sin la mejora tarda 4,25 s.','hook_reel',4],
  ['zephyr_current','Corriente sostenida','Mejora la Capa de los Céfiros. Desciendes más despacio y planeas más rápido. El nivel II aumenta ambos efectos.','zephyr_current',4],
  ['zephyr_burst','Segunda ráfaga','Añade un impulso en el aire a la Capa de los Céfiros. La recarga baja de 12 s a 10 s en nivel I y a 8 s en nivel II.','zephyr_burst',4],
  ['locker','Taquilla','Ve al fondo del estadio, al norte. Toca la puerta de la taquilla y luego tu cofre de Ender personal. Guarda todo lo ajeno al deporte, incluidas la armadura puesta, la mano secundaria y las Warcoins físicas. La cancha te expulsará si llevas algo prohibido.','craft',6]
 ]){
  // Older recipe aliases cannot bypass a player's ten-second visit.
  const region={hollow:'silent',vault:'opal',garden:'garden',roots:'roots',mist:'sepulcher',ash:'ash'}[id];
  // Keep the old page IDs for saved routes. In prose the bare place name
  // belongs to the visit record; these pages describe resources and hazards.
  const detail={hollow:'Geodas en la Hondonada',vault:'Minería en la Bóveda',garden:'Resina en el Jardín',roots:'Ruido en el Raicero',mist:'Peligros del Sepulcro',ash:'Criaturas de Ceniza'};
  const event=chapter===4;
  const description=event&&id!=='crystal'&&id!=='chest'?body+'\n\nConsulta Libros de la grieta para ver cómo aplicarlo y cuánto cuesta.':body;
  const art=['forge','locker','lobby','claim_tool','mandate'].includes(id)?'textures/ui/warland_venue/events/'+id:event?'textures/ui/warland_venue/events/'+icon:region?'textures/ui/warland_venue/events/field_'+region:id==='arcade'?'textures/items/claw_machine':icon==='coin'?'textures/ui/warland_personal/coin':bookArt+icon;
  add('guide:'+id,region?detail[id]:title,region?title+'\n\n'+body:description,art,chapter,region?'atlas_'+region:guard);
 }
 return pages;
}

// Context matters: an echo shard is not an Echo geode. Never link arbitrary substrings.
const aliases={
 core:'núcleos del meteorito|núcleo del meteorito abierto',event_meteor:'meteorito',agenda:'Agenda|/warland:agenda',
 event_colossi:'colosos|coloso en acción',event_smith:'herrero|campamento del herrero',
 event_rift:'grieta abierta|asalto de la grieta',event_repair:'reparar el cristal',
 crystal:'cristal dañado|cristal de 500 PV|cristal',chest:'cofre astral de la grieta|cofre astral',
 fragment:'fragmentos astrales',light_ingot:'lingotes de Luz|lingote de Luz',dark_ingot:'lingotes de Oscuridad|lingote de Oscuridad',
 tempered_chitin_ingot:'lingotes de Quitina Templada|aleación de quitina',resonant_geode_ingot:'lingotes de Geoda Resonante',
 colossus_fragment:'fragmentos líticos|fragmento lítico',centipede_fragment:'fragmentos quitinosos|fragmento quitinoso',
 zephyr_feather:'plumas del Búho Áureo|plumas del Céfiro',zephyr_panel:'paños del Céfiro',
 golden_owl:'Búho Áureo',molt_hook:'gancho',zephyr_cloak:'capa',coastal_crab:'Crustáceo costero',
 rift_archer:'tiradores',rift_brute:'brutos',rift_stalker:'acechadores',
 umbral:'El Vacío|Umbral|Vacío',lobby:'lobby',market:'tienda del lobby|puesto de Salud|Mercado Suspendido',warcoins:'WC',
 claims:'terrenos|terrenos del equipo|parcela|Asegurar',teams:'equipo de jugadores',missions:'misiones',
 alarma:'sirena',ambar_ancestral:'ámbar colgante|ámbar',sports_menu:'cancha|/warland:deportes',
 soccer_ball:'balón',soccer_boot:'bota|chutar',goalkeeper_gloves:'guantes',frisbee:'disco|partido de Ultimate',
 brasa_en_bruto:'vetas de Brasa',geoda_eco:'geoda de Eco|geodas de Eco',opalo_corona:'ópalo de Corona|ópalos de Corona',
 resina_lucida:'resinas lúcidas',regente:'Regente',astado:'Astado'
};
// Associations that cannot be inferred from a spelling alone, including reverse uses.
const families=[
 ['fragment','core event_meteor light_ingot dark_ingot'],['event_meteor','core agenda fragment'],
 ['agenda','event_meteor event_colossi event_rift event_smith'],['event_colossi','bestiario geode_colossus astral_centipede coastal_crab golden_owl gorilla'],
 ['event_rift','event_repair crystal chest event_books astral_repair_core rift_stalker rift_archer rift_invoker rift_brute rift_ravager rift_herald'],
 ['event_repair','crystal rift_archer'],['event_books','chest astral_siphon kinetic_leap counter_aegis molt_hook zephyr_cloak hook_reach hook_reel zephyr_current zephyr_burst'],['molt_hook','hook_reach hook_reel'],['zephyr_cloak','zephyr_current zephyr_burst'],['bestiario','geode_colossus astral_centipede coastal_crab golden_owl gorilla'],
 ['colossus_fragment','geode_colossus resonant_geode_ingot'],['centipede_fragment','astral_centipede tempered_chitin_ingot'],
 ['molt_claw','coastal_crab'],['zephyr_feather','golden_owl'],['gorilla','primordial_totem'],
 ['light_ingot','astral_spear horizon_bow astral_light_chestplate'],['dark_ingot','void_scythe shadow_daggers astral_dark_chestplate'],
 ['resonant_geode_ingot','telluric_hammer geode_chestplate'],['tempered_chitin_ingot','chitin_staff chitin_chestplate'],
 ['forge','event_meteor event_smith event_colossi fragment'],['event_smith','light_ingot dark_ingot resonant_geode_ingot tempered_chitin_ingot astral_spear horizon_bow void_scythe shadow_daggers telluric_hammer chitin_staff astral_light_chestplate astral_dark_chestplate geode_chestplate chitin_chestplate'],
 ['sports_menu','locker soccer_ball frisbee'],['soccer_ball','soccer_boot goalkeeper_gloves'],['frisbee','frisbee_gold'],
 ['warcoins','cajero market missions'],['claims','teams claim_tool'],['teams','impostor'],['market','lobby insurance'],
 ['ambar_ancestral','botas_raiz lobby'],['lingote_brasa','pico_brasa'],['sello_corona','pico_corona vault'],['prisma_eco','pico_eco hollow'],
 ['past','coloso_pasivo lobby'],['plush','arcade'],
 ['fundidor','brasa_en_bruto corazon_fragua'],['asta_dorada','remache_asta'],
 ['astado','resina_lucida corona_resina asta_dorada'],['quebramareas','fulgor_crudo perla_tormenta espina_marea'],['regente','ala_nacar nacar_cuarzo'],
 ...['brasa','eco','corona'].map((id,i)=>['aleacion_'+id,['casco','yelmo','diadema'][i]+'_'+id+' coraza_'+id+' grebas_'+id+' botas_'+id]),
 ['umbral','brujula_umbral_prueba vision_umbral claridad_umbral_i claridad_umbral roots mist ash hollow vault garden shadow_boss_prototype thermal_creeper_prototype garganta_abierta_prototype'],
 ['roots','rastreador_prototype botas_raiz'],['hollow','palpador_prototype sculk_creeper'],['mist','apagavelas_prototype ghost_creeper'],
 ['ash','thermal_creeper_prototype magma_creeper'],
 ['atlas_ash','ash'],['atlas_roots','roots'],['atlas_sepulcher','mist'],
 ['atlas_silent','hollow'],['atlas_garden','garden candil pescador mordebrote'],['atlas_pool','mordebrote'],['atlas_opal','vault'],
 ['vision_umbral','thermal_creeper_prototype ghost_creeper magma_creeper claridad_umbral_i garganta_abierta_prototype'],['espada_espectral_prueba','ghost_creeper apagavelas_prototype peto_del_osario'],
 ['apagavelas_prototype','peto_del_osario']
];
const phraseKeys={
 rift_archer:{reparar:'event_repair','segunda oleada':'event_rift'},rift_invoker:{'segunda oleada':'event_rift'},rift_brute:{'tercera oleada':'event_rift'},rift_ravager:{cristal:'crystal','tercera oleada':'event_rift'},rift_herald:{'cuarta oleada':'event_rift'},event_books:{grieta:'event_rift'},event_repair:{defensa:'event_rift'},
 golden_owl:{plumas:'zephyr_feather',paño:'zephyr_panel'},
 frisbee:{pase:'frisbee_gold',Fulgor:'sports_menu','Reto del día 17':'agenda'},soccer_ball:{portería:'goalkeeper_gloves',Brasa:'sports_menu','Reto del día 13':'agenda'},garganta_abierta_prototype:{sonido:'coraza_eco'},zephyr_cloak:{paños:'zephyr_panel'},teams:{zona:'claims'},
 impostor:{equipo:'teams'},sports_menu:{partido:'locker'},
 corona_resina:{Astado:'astado'},
 brujula_umbral_prueba:{grieta:'umbral'},
 past:{salida:'lobby'},umbral:{brújula:'brujula_umbral_prueba'},
 warcoins:{tienda:'market',Observatorio:'past'},lobby:{Observatorio:'past',Deportes:'sports_menu'},mandate:{tienda:'market'}
};

export function buildReferences(entries,category,recipes){
 const extras=referencePages();
 const cards=[...entries.map(([id,title,body,icon])=>({id,title,body,icon,chapter:category(id)})),...extras];
 const byId=new Map(cards.map(r=>[r.id,r]));
 const short=id=>id.split(':').at(-1);
 const names=new Map(cards.map(r=>[short(r.id),r.id]));
 if(names.size!==cards.length)throw Error('Hay nombres de referencia duplicados en la Guía.');
 const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const terms=new Map(),items=new Map();
 for(const row of cards){
  const key=short(row.id);
  for(const phrase of [row.title,...(aliases[key]||'').split('|')])if(phrase)terms.set(fold(phrase),row.id);
  items.set(row.id,new Set());
 }
 const pair=(a,b)=>{
  if(!byId.has(a)||!byId.has(b))throw Error('Referencia de guía desconocida '+a+' / '+b);
  if(a!==b){items.get(a).add(b);items.get(b).add(a)}
 };
 for(const [product,parts] of Object.entries(recipes)){
  for(const id of parts){
   if(id.startsWith('minecraft:'))continue;
   pair(product,id);
   for(const raw of recipes[id]||[])if(!raw.startsWith('minecraft:'))pair(product,raw);
  }
 }
 for(const [key,ids] of families)for(const id of ids.split(' '))pair(names.get(key),names.get(id));
 // Resolve longest exact spans once. Never generate HTML or commands from prose.
 const cache=new Map();
 function read(id){
  if(cache.has(id))return cache.get(id);
  const row=byId.get(id),text=fold(row.body),key=short(id),hits=[];
  const local={...phraseKeys[key]};
  if(recipes[id]?.[0]?.startsWith('warland_meteor:raw_')){
   const raw=short(recipes[id][0]);
   local[raw.endsWith('_ingot')?'lingote sin refinar':'mezcla']=raw;
  }
  const scan=(phrase,target)=>{
   for(let start=text.indexOf(phrase);start>=0;start=text.indexOf(phrase,start+phrase.length)){
    const end=start+phrase.length;
    if(!/[a-z0-9_]/.test((text[start-1]||'')+(text[end]||'')))hits.push({start,end,target});
   }
  };
  for(const [phrase,target] of Object.entries(local))scan(fold(phrase),names.get(target));
  for(const [phrase,target] of terms)scan(phrase,target);
  hits.sort((a,b)=>a.start-b.start||b.end-a.end);
  let from=0;
  const runs=[],links=new Set();
  for(const h of hits){
   if(h.start<from)continue;
   if(h.start>from)runs.push([row.body.slice(from,h.start)]);
   const phrase=row.body.slice(h.start,h.end);
   if(h.target===id||!h.target)runs.push([phrase]);
   else {runs.push([phrase,h.target]);links.add(h.target)}
   from=h.end;
  }
  if(from<text.length)runs.push([row.body.slice(from)]);
  for(const ref of items.get(id))links.add(ref);
  const record={runs,links:[...links]};
  cache.set(id,record);return record;
 }
 return {extras,byId,read};
}

// Use the same IDs as the logical article. Fold locked references into prose
// before measuring, so an undiscovered destination never has a focus target.
// Advances in UI pixels checked with the Windows Bedrock font.
// A separator participates in line breaking and the next link's offset.
function textWidth(text){
 let width=0;
 for(const ch of text){
  const c=ch.normalize('NFD')[0];
  width+=ch==='í'?3:"i!¡.,:;|'·".includes(c)?2:c==='`'?3:"lIt[]×–".includes(c)?4:
   " ()<>\"{}°".includes(c)?5:c==='@'?7:6;
 }
 return width;
}
function bits(n,keys){
 if(n<0||n>=2**keys.length)throw Error('Texto fuera de la página de la Guía');
 return [...keys].filter((_,i)=>n&(1<<i)).map(k=>'§'+k).join('');
}
export function inlinePage({rows:[back,...links],runs,visual}){
 const targets=new Map(links.map(row=>[row.id,row])),parts=[];
 for(const [word,id] of runs){
  const target=targets.get(id),last=parts.at(-1);
  if(last&&last.target===target)last.word+=word;
  else parts.push({word,target});
 }
 const cited=new Set(parts.map(p=>p.target));
 const more=links.filter(link=>!cited.has(link));
 const lines=[];
 // Fixed slot positions follow Back. Reserve their one-pixel factory strides.
 const gap=textWidth(' ');
 const ingredients=(visual?.cells??[]).map(r=>({...r,name:r.text,text:'wl:'+r.slot}));
 let x=0,y=4+ingredients.length,space=false;
 function newline(){x=0;y+=14;space=false}
 function put(word,target,reserve=0){
  if(!word)return;
  const w=textWidth(word);
  if(x&&x+w+reserve+(space?gap:0)>160)newline();
  const previous=lines.at(-1);
  if(previous&&previous.y===y&&previous.target===target){
   previous.word+=(space?' ':'')+word;
  }else{
   lines.push({word,x:x+(space&&x?gap:0)+2,y,target});
  }
  x+=w+(space&&x?gap:0);
  space=false;
 }
 function write(word,target,reserve=0){
  if(target&&!/[\r\n]/.test(word)&&textWidth(word)<=157){put(word,target,reserve);return}
  const chunks=word.split(/(\s+)/);
  for(const [i,chunk] of chunks.entries()){
   if(!chunk)continue;
   if(/^\s/.test(chunk)){
    // Preserve authored lists. A blank line separates two paragraphs by half a row.
    const breaks=chunk.match(/\r\n?|\n/g)?.length||0;
    if(breaks){if(lines.length){newline();if(breaks>1)y+=7}else space=false}
    else space=true;
    continue;
   }
   put(chunk,target,i===chunks.length-1?reserve:0);
  }
 }
 for(const [i,part] of parts.entries()){
  const punctuation=parts[i+1]?.word.match(/^[.,;:?!]+/)?.[0]||'';
  write(part.word,part.target,textWidth(punctuation));
 }
 if(more.length){
  newline();y+=5;
  put('Ver también',undefined);newline();
  for(const row of more){
   if(x&&x+textWidth(' · ')+textWidth(row.text)>160)newline();
   if(x)write(' · ');
   write(row.text,row);
  }
 }
 // A form factory consumes one pixel per entry, including Back. Offset that
 // stride, and let the tail fill the remaining height of the scrolling page.
 const rows=[back,...ingredients];
 for(const {word,x,y,target} of lines){
  // The underline is measured here, never against its enclosing button.
  // Use a separate set of Bedrock material colours, reset before the text.
  const underline=target?bits(textWidth(word),'ghijmnpq'):'';
  const token=bits(x,'01234567')+bits(y-rows.length,'89abcdefo')+underline+(target?'§l':'')+'§r'+word;
  rows.push({...(target||{empty:true}),text:word,token});
 }
 return {rows,displayBody:bits(y+14-rows.length,'012345678')+'§r'};
}

