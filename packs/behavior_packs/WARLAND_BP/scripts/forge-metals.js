// Shared metadata for the smithing table, vein discovery and the journal.
export const metals=[
 {id:'brasa',name:'Brasa',head:'casco',ore:'brasa_en_bruto',material:'lingote_brasa',unit:'Lingote de Brasa',location:'En la netherrack del Nether, entre Y 15 y 96.',recipe:'Funde la Brasa en bruto en un horno o alto horno. Junta nueve lingotes para hacer un bloque de Brasa fundida.'},
 {id:'eco',name:'Eco',head:'yelmo',ore:'geoda_eco',material:'prisma_eco',unit:'Prisma de Eco',location:'En el suelo de la Hondonada Silente. Vigila al Palpador y evita activar los chilladores que invocan al Warden.',recipe:'Combina una geoda de Eco con un fragmento de amatista.'},
 {id:'corona',name:'Corona',head:'diadema',ore:'opalo_corona',material:'sello_corona',unit:'Sello de Corona',location:'Busca las vetas junto al nido de la Bóveda de Nácar.',recipe:'Combina un ópalo de Corona con dos lingotes de oro en la mesa de trabajo.'}
];
const forgeSite=' En el mundo normal, usa terreno libre, propio o de tu equipo, fuera del santuario.';
const powers={
 brasa:'Fuego y magma −60 % y lava −30 %. Da 5 golpes completos con un arma o herramienta. El sexto empuja e incendia 3 s. No carga durante los 25 s de recarga.',
 eco:'Visión plena en el Umbral. Amortigua las vibraciones y dificulta que te localicen por sonido. El calor y el aire aún te delatan.',
 corona:'Tus aliados a 8 bloques sufren un 10 % menos de daño de hostiles. Agáchate dos veces para repeler enemigos y dar Velocidad I a esos aliados 5 s. Recarga de 60 s.'
};
const amber={id:'raiz',head:'capucha',name:'Raíz',material:'ambar_ancestral',unit:'Ámbar ancestral'};
// Raw materials keep their pick recipes. Only armour uses the six-ingot alloy.
export const armourMetals=[
 ['brasa','brasa','Brasa','Brasa en bruto','Corazón de fragua','corazon_fragua','El Fundidor','Brasa viva'],
 ['eco','fulgor','Fulgor','Esquirla de fulgor','Espina de marea','espina_marea','Quebramareas','Eco de tormenta'],
 ['corona','nacar','Nácar','Cuarzo de Nácar','Ala de nácar','ala_nacar','La Regente de Nácar','Corona nacarada']
].map(([id,key,metal,raw,prize,trophy,boss,name])=>({
 ...metals.find(m=>m.id===id),metal,raw,prize,trophy,boss,key,
 block:'bloque_'+key+'_refinado',bar:'lingote_'+key,material:'aleacion_'+id,
 barName:'Lingote de '+metal,blockName:'Bloque de '+metal+(key==='brasa'?' fundida':' fundido'),unit:'Lingote de '+name
}));
export const guideMetals=[
 ['warland:asta_dorada','Asta dorada','El Astado la entrega en el Jardín de Esporas. Combínala con cuatro gotas de Resina lúcida para hacer tres Remaches de asta.','textures/items/asta_dorada',true],
 ['warland:remache_asta','Remache de asta','Equipa una pieza dañada de Brasa, Eco o Corona. Agáchate y usa un remache en la mesa de herrería para recuperar hasta el 25 % de durabilidad.'+forgeSite,'textures/items/remache_asta',true],
 ['warland:nacar_cuarzo','Cuarzo de Nácar','Extrae los cristales pálidos de la Bóveda de Nácar. Fúndelos para obtener un Lingote de Nácar.','textures/blocks/nacar/cuarzo'],
 ...armourMetals.flatMap(m=>[
  ['warland:'+m.trophy,m.prize,(m.id==='brasa'?'En el Nether, deja 3 × 3 × 3 bloques libres sobre el magma. Agáchate y usa una Brasa en bruto sin gastarla. Derrota al Fundidor.':'Derrota a '+m.boss.replace(/^La /,'la ')+' en su gruta.')+' Coloca el trofeo en el centro de la mesa de trabajo.','textures/items/'+m.trophy,true],
  ...(m.id==='brasa'?[]:[['warland:'+m.bar,m.barName,'Funde '+m.raw+' en un horno o alto horno. Combina nueve lingotes para obtener un '+m.blockName+'.','textures/items/'+m.bar,true]]),
  ['warland:'+m.block,m.blockName,'Ocupa las nueve casillas con el mismo material. Rodea el objeto '+m.prize+' con ocho bloques para preparar la armadura de '+m.name+'.','textures/blocks/forja/'+m.block,true],
  ['warland:'+m.material,m.unit,'Coloca '+m.prize+' en el centro y ocho bloques de '+m.metal+' alrededor. Recibes seis lingotes para las cuatro piezas de '+m.name+'.','textures/items/'+m.material,true]
 ]),
 ...[amber,...metals].map((m,i)=>['warland:pico_'+m.id,'Pico de '+m.name,
   ['Extrae Brasa en el Nether.','Extrae Eco en la Hondonada Silente.','Extrae Corona en la Bóveda de Nácar.','Extrae el doble de los cuatro minerales de la forja.'][i]+
   (i<3?' Duplica '+['el ámbar.','el ámbar y la Brasa.','el ámbar, la Brasa y el Eco.'][i]:'')+' Velocidad de minado '+(10+2*i)+'.','textures/items/pico_'+m.id,true]),
 ...metals.map((m,i)=>['warland:'+m.material,m.unit,m.location+' Usa un pico de '+['Raíz','Brasa','Eco'][i]+' o superior. '+m.recipe,'textures/items/'+m.material]),
 ...[amber,...armourMetals].flatMap(m=>[m.head,'coraza','grebas','botas'].map((part,i)=>[
 'warland:'+part+'_'+m.id,part[0].toUpperCase()+part.slice(1)+' de '+m.name,
 'Equipa '+['casco','peto','grebas','botas'][i]+' de netherita. Agáchate y usa la mesa de herrería con '+[1,2,2,1][i]+' de '+m.unit+'.'+forgeSite+' Con 4 piezas, '+(powers[m.id]||'daño por caída −25 %. Tres golpes en 5 s atrapan enemigos a 4 bloques durante 2 s. Recarga de 45 s.')+' Pierdes el adorno y las propiedades especiales de la netherita.'+(m.id==='raiz'?' El remache de asta no repara Raíz.'+(i===3?' Al caminar, amortiguan los pasos ante la Cucaracha Umbral.':''):''),
 'textures/items/'+part+'_'+m.id])),
 ['warland:umbral_resina','Resina solar','Compacta cuatro gotas de Resina lúcida para iluminar caminos. Si rompes el bloque, recuperas una sola gota.','textures/blocks/gruta/resina'],
 ['warland:umbral_fulgurita','Fulgurita azul','Compacta cuatro esquirlas de fulgor para iluminar las Pozas. Si rompes el bloque, recuperas una sola esquirla.','textures/blocks/gruta/fulgurita'],
 ['warland:resina_lucida','Resina lúcida','Busca gotas de ámbar bajo las raíces del Jardín. Combina cuatro con un Asta dorada para hacer remaches, o júntalas en un cuadrado para preparar Resina solar.','textures/items/resina_lucida'],
 ['warland:fulgor_crudo','Esquirla de fulgor','Busca las vetas turquesas de las Pozas de Fulgor. Funde cada esquirla para obtener un Lingote de Fulgor o junta cuatro para preparar Fulgurita azul.','textures/items/fulgor_crudo']
];
