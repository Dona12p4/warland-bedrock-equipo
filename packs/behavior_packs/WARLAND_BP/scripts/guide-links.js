// The HTML reader and the journal share the same reference cards and destinations.
// IDs match the packs. The guard is an existing card, never a separate unlock flag.
const bookArt='textures/ui/bitacora/',itemArt='textures/items/';
function referencePages(){
 const pages=[];
 add('warland:cajero','Cajero','Elige depositar para guardar monedas en tu saldo o retirar para llevarlas en la mochila. Revisa la cantidad de Warcoins antes de confirmar.','textures/ui/warland_personal/coin',0);
 function add(id,title,body,icon,chapter,guard){
  pages.push({id,title,body,icon,chapter,guard,extra:true});
 }
 add('warland_meteor:core','Núcleo del meteorito','Es el bloque de vetas lilas del meteorito astral. Espera a que se abra y usa un pico de diamante o netherita. Cada núcleo entrega un fragmento astral.','textures/blocks/warland_meteor_core',4);
 for(const [id,title,body] of [
  ['colossus_fragment','Fragmento lítico','Lo suelta el Coloso de Geoda. Rodea un fragmento de amatista con ocho fragmentos líticos para preparar la mezcla de Geoda Resonante.'],
  ['centipede_fragment','Fragmento quitinoso','Lo suelta el Ciempiés Astral. Necesitas ocho y polvo de blaze para preparar la mezcla de Quitina Templada.'],
  ['molt_claw','Pinza de muda','Es el botín del Crustáceo costero. Combina una pinza con dos hilos para fabricar el gancho de muda.'],
  ['zephyr_feather','Pluma del Céfiro','La deja el Búho Áureo del Páramo. Seis plumas sirven para un paño del Céfiro. Para la capa de los Céfiros necesitas dos paños.']
 ]){
  const ns=id==='molt_claw'?'warland_venue':'warland_meteor';
  add(ns+':'+id,title,body,itemArt+(id==='zephyr_feather'?'warland_venue':ns)+'_'+id,5);
 }
 for(const [id,title] of [['light_ingot','Luz'],['dark_ingot','Oscuridad'],['resonant_geode_alloy','Geoda Resonante'],['tempered_chitin_alloy','Quitina Templada']])
  add('warland_meteor:raw_'+id,'Mezcla de '+title,'Es el resultado de combinar los ingredientes en la mesa de trabajo. Refínala en el alto horno para obtener el lingote de '+title+'.',itemArt+'warland_meteor_raw_'+id,5);
 for(const [id,title,guard,body] of [
  ['brasa_en_bruto','Brasa en bruto','lingote_brasa','Pica las vetas de Brasa con un pico de Raíz o superior en el Nether, entre Y 15 y 96. Usa el horno o el alto horno para obtener el lingote de Brasa.'],
  ['geoda_eco','Geoda de Eco','prisma_eco','Busca las vetas en el suelo de la Hondonada Silente. Pica con un pico de Brasa o superior y combina la geoda con un fragmento de amatista para fabricar el prisma de Eco.'],
  ['opalo_corona','Ópalo de Corona','sello_corona','Se extrae en la Bóveda de Nácar con un pico de Eco o superior. Se combina con dos lingotes de oro para crear el sello de Corona.']
 ])add('warland:'+id,title,body,itemArt+id,2,'warland:'+guard);
 for(const [id,title,body,icon,chapter,guard] of [
  ['lobby','La Cuna','Dorado · Tienda. Violeta · Deportes. Azul · Observatorio. Verde · Viaje aleatorio a tierra firme en un radio de 1.000 bloques.','sanctuary',0],
  ['insurance','Seguro','El seguro de la tienda cuesta 40 WC y conserva los objetos durante una muerte. No protege la experiencia ni los corazones. Se compra en Salud.','life',0],
  ['missions','Misiones diarias','En la Bitácora abre Misiones. El tiempo conectado, los enemigos derrotados y los chunks explorados dan Warcoins al completar cada objetivo.','quest',0],
  ['claim_tool','Delimitador','Abre Parcelas y elige Asegurar. Usa el delimitador para confirmar la selección o agáchate al usarlo para cancelar.','plot',0],
  ['hollow','Hondonada Silente','Bioma del Umbral. Busca las vetas de la geoda de Eco en el suelo y presta atención a las vibraciones.','sanctuary',3,'warland:prisma_eco'],
  ['vault','Bóveda de Nácar','Una caverna independiente de cristales y arcos. Allí se extrae el ópalo de Corona.','sanctuary',3,'warland:sello_corona'],
  ['garden','Jardín de Esporas','Sigue el descenso hacia las cuevas del Vacío para alcanzar la Bóveda de Nácar.','sanctuary',3,'warland:sello_corona'],
  ['roots','Raicero Resonante','Es la zona del Umbral donde la Cucaracha Umbral detecta los pasos. Las botas de la armadura de Raíz ayudan a amortiguarlos.','sanctuary',3,'umbral'],
  ['mist','Sepulcro de Niebla','Hábitat del Espectro y del Creeper Fantasma en el Umbral. Consulta sus fichas antes de entrar.','sanctuary',3,'umbral'],
  ['ash','Cuenca de Ceniza','Es el hábitat del Creeper Magma en el Umbral.','sanctuary',3,'umbral'],
  ['arcade','Máquina de garra','La máquina permite coleccionar peluches de animales. Consulta Peluches para ver cuáles hay.','craft',2,'plush'],
  ['chest','Cofre astral','Aparece durante el reparto de botín de las Grietas del Vacío. Puede contener el núcleo de reparación y libros de la grieta.','event_ancient_crystal',4],
  ['crystal','Cristal de la grieta','Es el objetivo que debes defender durante las oleadas de las Grietas del Vacío. Para reparar el cristal, agáchate junto a él.','event_ancient_crystal',4],
  ['forge','Forja astral','Reúne los materiales del meteorito astral o de los colosos errantes. Usa la mesa de trabajo y el alto horno. Lleva los lingotes al Herrero Nómada.','event_smith_preview_npc',5],
  ['hook_reach','Alcance de fibra','Libro del cofre astral para el gancho de muda. Aumenta el alcance a 32 bloques en nivel I y a 40 en nivel II.','craft',4],
  ['hook_reel','Carrete veloz','Permite volver a lanzar el gancho de muda tras 3,5 s en nivel I y 2,75 s en nivel II. Busca el libro en el cofre astral.','craft',4],
  ['zephyr_current','Corriente sostenida','Mejora la capa de los Céfiros. Desciendes más despacio y planeas más rápido. Busca el libro en el cofre astral.','craft',4],
  ['zephyr_burst','Segunda ráfaga','Añade un impulso en el aire a la capa de los Céfiros. La recarga es de 10 s en nivel I y 8 s en nivel II. Busca el libro en el cofre astral.','craft',4],
  ['locker','Taquilla','Guarda los objetos ajenos al partido antes de entrar a la cancha de fútbol o de Ultimate.','craft',6]
 ])add('guide:'+id,title,body,icon==='coin'?'textures/ui/warland_personal/coin':bookArt+icon,chapter,guard);
 return pages;
}

// Context matters: an echo shard is not an Echo geode. Never link arbitrary substrings.
const aliases={
 core:'núcleos del meteorito|núcleo del meteorito abierto',event_meteor:'meteorito',agenda:'Agenda|/warland:agenda',
 event_colossi:'colosos|coloso en acción',event_smith:'herrero|campamento del herrero',
 event_rift:'grieta abierta|asalto de la grieta',event_repair:'reparar el cristal',
 crystal:'cristal dañado|cristal de 500 PV|cristal',chest:'cofre astral de la grieta',
 fragment:'fragmentos astrales',light_ingot:'lingotes de Luz',dark_ingot:'lingotes de Oscuridad',
 tempered_chitin_ingot:'lingotes de Quitina Templada|aleación de quitina',resonant_geode_ingot:'lingotes de Geoda Resonante',
 colossus_fragment:'fragmentos líticos',centipede_fragment:'fragmentos quitinosos',
 zephyr_feather:'plumas del Búho Áureo|plumas del Céfiro',zephyr_panel:'paños del Céfiro',
 golden_owl:'Búho Áureo',molt_hook:'gancho',zephyr_cloak:'capa',coastal_crab:'Crustáceo costero',
 rift_archer:'tiradores',rift_brute:'brutos',rift_stalker:'acechadores',
 umbral:'El Vacío|Umbral|Vacío',lobby:'lobby',market:'tienda del lobby|puesto de Salud|Mercado Suspendido',warcoins:'WC',
 claims:'terrenos|terrenos del equipo|parcela|Asegurar',teams:'equipo de jugadores',missions:'misiones',
 alarma:'sirena',ambar_ancestral:'ámbar colgante|ámbar',sports_menu:'cancha|/warland:deportes',
 soccer_ball:'balón',soccer_boot:'bota|chutar',goalkeeper_gloves:'guantes',frisbee:'disco|partido de Ultimate',
 brasa_en_bruto:'vetas de Brasa',geoda_eco:'geoda de Eco',opalo_corona:'ópalo de Corona'
};
// Associations that cannot be inferred from a spelling alone, including reverse uses.
const families=[
 ['fragment','core event_meteor light_ingot dark_ingot'],['event_meteor','core agenda fragment'],
 ['agenda','event_meteor event_colossi event_rift event_smith'],['event_colossi','bestiario geode_colossus astral_centipede coastal_crab golden_owl gorilla'],
 ['event_rift','event_repair crystal chest event_books astral_repair_core rift_stalker rift_archer rift_invoker rift_brute rift_ravager rift_herald'],
 ['event_repair','crystal rift_archer'],['event_books','molt_hook zephyr_cloak hook_reach hook_reel zephyr_current zephyr_burst'],['molt_hook','hook_reach hook_reel'],['zephyr_cloak','zephyr_current zephyr_burst'],['bestiario','geode_colossus astral_centipede coastal_crab golden_owl gorilla'],
 ['colossus_fragment','geode_colossus resonant_geode_ingot'],['centipede_fragment','astral_centipede tempered_chitin_ingot'],
 ['molt_claw','coastal_crab'],['zephyr_feather','golden_owl'],['gorilla','primordial_totem'],
 ['light_ingot','astral_spear horizon_bow astral_light_chestplate'],['dark_ingot','void_scythe shadow_daggers astral_dark_chestplate'],
 ['resonant_geode_ingot','telluric_hammer geode_chestplate'],['tempered_chitin_ingot','chitin_staff chitin_chestplate'],
 ['forge','event_meteor event_smith event_colossi fragment'],['event_smith','light_ingot dark_ingot resonant_geode_ingot tempered_chitin_ingot astral_spear horizon_bow void_scythe shadow_daggers telluric_hammer chitin_staff astral_light_chestplate astral_dark_chestplate geode_chestplate chitin_chestplate'],
 ['sports_menu','locker soccer_ball frisbee'],['soccer_ball','soccer_boot goalkeeper_gloves'],['frisbee','frisbee_gold'],
 ['warcoins','cajero market missions'],['claims','teams claim_tool'],['teams','impostor'],['market','lobby insurance'],
 ['ambar_ancestral','botas_raiz lobby'],['lingote_brasa','coraza_brasa'],['sello_corona','coraza_corona vault'],['prisma_eco','coraza_eco hollow'],
 ['past','coloso_pasivo lobby'],['plush','arcade'],
 ['umbral','brujula_umbral_prueba vision_umbral claridad_umbral_i claridad_umbral roots mist ash hollow vault garden shadow_boss_prototype thermal_creeper_prototype garganta_abierta_prototype'],
 ['roots','rastreador_prototype botas_raiz'],['hollow','palpador_prototype sculk_creeper'],['mist','apagavelas_prototype ghost_creeper'],
 ['ash','magma_creeper'],
 ['vision_umbral','thermal_creeper_prototype ghost_creeper magma_creeper claridad_umbral_i garganta_abierta_prototype'],['espada_espectral_prueba','ghost_creeper apagavelas_prototype peto_del_osario'],
 ['apagavelas_prototype','peto_del_osario']
];
const phraseKeys={
 rift_archer:{reparar:'event_repair','segunda oleada':'event_rift'},rift_invoker:{'segunda oleada':'event_rift'},rift_brute:{'tercera oleada':'event_rift'},rift_ravager:{núcleo:'crystal','tercera oleada':'event_rift'},rift_herald:{'cuarta oleada':'event_rift'},event_books:{grieta:'event_rift'},event_repair:{defensa:'event_rift'},
 golden_owl:{plumas:'zephyr_feather',paño:'zephyr_panel'},coastal_crab:{pinzas:'molt_claw'},
 frisbee:{pase:'frisbee_gold'},soccer_ball:{portería:'goalkeeper_gloves'},garganta_abierta_prototype:{sonido:'coraza_eco'},thermal_creeper_prototype:{calor:'coraza_eco'},zephyr_cloak:{paños:'zephyr_panel'},teams:{zona:'claims'},
 impostor:{equipo:'teams'},sports_menu:{partido:'locker'},
 brujula_umbral_prueba:{grieta:'umbral'},
 past:{salida:'lobby'},umbral:{brújula:'brujula_umbral_prueba'},
 warcoins:{tienda:'market'}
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
  if(recipes[id]?.[0]?.startsWith('warland_meteor:raw_'))local.mezcla=short(recipes[id][0]);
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
// Default Bedrock pixel advances include the one-pixel gap after each glyph.
function textWidth(text){
 let width=0;
 for(const c of text.normalize('NFD').replace(/[\u0300-\u036f]/g,'')){
  width+="i!.,:;|'".includes(c)?2:"l`".includes(c)?3:" It[]".includes(c)?4:
   "fk()<>\"{}".includes(c)?5:c==='@'?7:6;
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
 const ingredients=(visual?.cells??[]).map(r=>({...r,name:r.text,text:'wl:'+r.slot}));
 let x=0,y=4+ingredients.length,space=false;
 function newline(){x=0;y+=14;space=false}
 function put(word,target,reserve=0){
  if(!word)return;
  const w=textWidth(word);
  if(x&&x+w+reserve+(space?4:0)>160)newline();
  const previous=lines.at(-1);
  if(previous&&previous.y===y&&previous.target===target){
   previous.word+=(space?' ':'')+word;
  }else{
   lines.push({word,x:x+(space&&x?4:0)+2,y,target});
  }
  x+=w+(space&&x?4:0);
  space=false;
 }
 function write(word,target,reserve=0){
  if(target&&textWidth(word)<=157){put(word,target,reserve);return}
  const chunks=word.split(/(\s+)/);
  for(const [i,chunk] of chunks.entries()){
   if(!chunk)continue;
   if(/^\s/.test(chunk)){space=true;continue}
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
   if(x&&x+14+textWidth(row.text)>160)newline();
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

