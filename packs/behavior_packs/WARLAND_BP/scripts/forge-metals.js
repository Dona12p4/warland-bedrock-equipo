// Shared metadata for the smithing table, vein discovery and the journal.
export const metals=[
 {id:'brasa',name:'Brasa',head:'casco',ore:'brasa_en_bruto',material:'lingote_brasa',unit:'Lingote de Brasa',location:'En la netherrack del Nether, entre Y 15 y 96.',recipe:'Funde la Brasa en bruto en un horno o alto horno.'},
 {id:'eco',name:'Eco',head:'yelmo',ore:'geoda_eco',material:'prisma_eco',unit:'Prisma de Eco',location:'En el suelo de la Hondonada Silente, el bioma del Warden en el Umbral.',recipe:'Combina una geoda de Eco con un fragmento de amatista.'},
 {id:'corona',name:'Corona',head:'diadema',ore:'opalo_corona',material:'sello_corona',unit:'Sello de Corona',location:'Busca las vetas junto al nido de la Bóveda de Nácar.',recipe:'Combina un ópalo de Corona con dos lingotes de oro en la mesa de trabajo.'}
];
const powers={
 brasa:'Fuego −60 % y lava −30 %. Carga con 5 golpes completos. El sexto empuja e incendia 3 s sin romper bloques. Recarga de 25 s.',
 eco:'Visión plena en el Umbral. Amortigua las vibraciones y dificulta que te localicen por sonido. El calor y el aire aún te delatan.',
 corona:'Aliados a 8 bloques reciben un 10 % menos de daño de criaturas. Agáchate dos veces para repeler hostiles y dar Velocidad I al equipo 5 s. Recarga de 60 s.'
};
const amber={id:'raiz',head:'capucha',name:'Raíz',material:'ambar_ancestral',unit:'Ámbar ancestral'};
export const guideMetals=[
 ...[amber,...metals].map((m,i)=>['warland:pico_'+m.id,'Pico de '+m.name,
   ['Extrae Brasa en el Nether.','Extrae Eco en la Hondonada Silente.','Extrae Corona en la Bóveda de Nácar.','Extrae el doble de los cuatro minerales de la forja.'][i]+
   (i<3?' Duplica '+['el ámbar.','el ámbar y la Brasa.','el ámbar, la Brasa y el Eco.'][i]:'')+' Velocidad de minado '+(10+2*i)+'.','textures/items/pico_'+m.id,true]),
 ...metals.map((m,i)=>['warland:'+m.material,m.unit,m.location+' Usa un pico de '+['Raíz','Brasa','Eco'][i]+' o superior. '+m.recipe,'textures/items/'+m.material]),
 ...[amber,...metals].flatMap(m=>[m.head,'coraza','grebas','botas'].map((part,i)=>[
 'warland:'+part+'_'+m.id,part[0].toUpperCase()+part.slice(1)+' de '+m.name,
 'Equipa '+['casco','peto','grebas','botas'][i]+' de netherita. Agáchate y usa la mesa de herrería con '+[1,2,2,1][i]+' de '+m.unit+'. Con 4 piezas, '+(powers[m.id]||'daño por caída −25 %. Tres golpes en 5 s atrapan enemigos a 4 bloques durante 2 s. Recarga de 45 s.'),
 'textures/items/'+part+'_'+m.id])),
 ['warland:umbral_resina','Resina solar','Compacta cuatro gotas del Jardín para iluminar caminos.','textures/blocks/gruta/resina'],
 ['warland:umbral_fulgurita','Fulgurita','Compacta cuatro esquirlas de las Pozas para iluminar bajo el agua.','textures/blocks/gruta/fulgurita'],
 ['warland:resina_lucida','Resina lúcida','Busca gotas de ámbar bajo las raíces del Jardín. Junta cuatro en un cuadrado para reconstruir un bloque de resina luminosa.','textures/items/resina_lucida'],
 ['warland:fulgor_crudo','Esquirla de fulgor','Busca las vetas turquesas de las Pozas de Fulgor. Combina cuatro esquirlas en un cuadrado para obtener fulgurita luminosa.','textures/items/fulgor_crudo']
];
