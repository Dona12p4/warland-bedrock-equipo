// Shared metadata for the smithing table, vein discovery and the journal.
export const metals=[
 {id:'brasa',name:'Brasa',head:'casco',ore:'brasa_en_bruto',material:'lingote_brasa',unit:'Lingote de Brasa',location:'En la netherrack del Nether, entre Y 15 y 96.',recipe:'Funde la Brasa en bruto en un horno o alto horno.'},
 {id:'eco',name:'Eco',head:'yelmo',ore:'geoda_eco',material:'prisma_eco',unit:'Prisma de Eco',location:'En el suelo de la Hondonada Silente, el bioma del Warden en el Umbral.',recipe:'Combina una geoda de Eco con un fragmento de amatista.'},
 {id:'corona',name:'Corona',head:'diadema',ore:'opalo_corona',material:'sello_corona',unit:'Sello de Corona',location:'Baja por el Jardín de Esporas y busca la Bóveda de Nácar en las cuevas del Vacío.',recipe:'Combina un ópalo de Corona con dos lingotes de oro en la mesa de trabajo.'}
];
const powers={
 brasa:'Fuego −60 % y lava −30 %. Carga con 5 golpes completos. El sexto empuja e incendia 3 s sin romper bloques. Recarga de 25 s.',
 eco:'Visión plena en el Umbral. Amortigua las vibraciones y dificulta que te localicen por sonido. El calor y el aire aún te delatan.',
 corona:'Aliados a 8 bloques reciben un 10 % menos de daño de criaturas. Agáchate dos veces para repeler hostiles y dar Velocidad I al equipo 5 s. Recarga de 60 s.'
};
export const guideMetals=metals.flatMap(m=>[
 ['warland:'+m.material,m.unit,m.location+' Usa un pico de netherita. '+m.recipe,'textures/items/'+m.material],
 ['warland:coraza_'+m.id,'Armadura de '+m.name,'Equipa netherita. Con el material en la mano, agáchate y usa una mesa de herrería. '+m.head[0].toUpperCase()+m.head.slice(1)+' y botas cuestan 1 por pieza. Coraza y grebas, 2. Con 4 piezas, '+powers[m.id],'textures/items/coraza_'+m.id]
]);
