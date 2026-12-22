// title, action, amount, objective, reward, count, first-week leaf payout
export const days=[
 ['Primera cosecha','log',8,'Tala 8 troncos','bread',8,'Manzanas extra en las hojas de roble'],
 ['Bajo las estrellas','hostile',5,'Acaba con 5 monstruos','totem_of_undying',1,'Primer tótem con solo 5 bajas'],
 ['Fogón común','stone',32,'Pica 32 bloques de piedra','cooked_beef',12,'Carne cocida para tus viajes'],
 ['El primer techo','wood',24,'Coloca 24 tablones','torch',32,'Una reserva de antorchas'],
 ['Ruta del carbón','coal',6,'Extrae 6 menas de carbón','iron_ingot',8,'Hierro para equiparte'],
 ['Guardia del pueblo','hostile',8,'Acaba con 8 monstruos','totem_of_undying',1,'Segundo tótem de la semana'],
 ['Mesa compartida','minute',15,'Juega 15 minutos','golden_apple',3,'Tres manzanas doradas'],
 ['La forja despierta','iron',8,'Extrae 8 menas de hierro','diamond',2],
 ['Fondo abisal','deep',40,'Pica 40 bloques de pizarra profunda','ender_pearl',3],
 ['Visitante del Umbral','dark',3,'Explora el Umbral durante 3 minutos','golden_carrot',12],
 ['Flor de resina','resin',2,'Recolecta 2 nódulos de resina solar','glow_ink_sac',6],
 ['Piedra y sal','rock',32,'Excava 32 bloques de roca del Umbral','amethyst_shard',10],
 ['El primer saque','futbol',3,'Pasa 3 minutos en el estadio Brasa','cooked_chicken',10],
 ['Feria del Eclipse','arcade',3,'Termina 3 partidas en el salón','firework_rocket',8],
 ['Al rojo vivo','nether',48,'Pica 48 bloques de netherrack','gold_ingot',10],
 ['La veta escondida','metal',1,'Extrae Brasa, Eco o Corona','diamond',3],
 ['El vuelo del disco','disco',3,'Pasa 3 minutos en el estadio Fulgor','golden_carrot',10],
 ['Guardianes del nácar','den',2,'Derrota 2 habitantes hostiles de las cuevas','prismarine_crystals',8],
 ['Caminos de luz','light',16,'Coloca 16 antorchas o faroles','lantern',6],
 ['Banco de pruebas','score',8,'Suma 8 puntos en el salón','emerald',6],
 ['Patrulla nocturna','hostile',16,'Acaba con 16 monstruos','golden_apple',3],
 ['Donde nace el rayo','lagoon',2,'Extrae 2 fulguritas en las pozas','prismarine_shard',12],
 ['La cantera','deep',96,'Pica 96 bloques de pizarra profunda','redstone',24],
 ['Tierra de ceniza','dark',7,'Pasa 7 minutos en el Umbral','ender_pearl',6],
 ['Juego de manos','arcade',5,'Termina 5 partidas en el salón','amethyst_shard',12],
 ['Bosque nuevo','tree',8,'Planta 8 retoños','bone_meal',24],
 ['La bóveda','den',4,'Derrota 4 habitantes hostiles de las cuevas','diamond',4],
 ['Una última ronda','score',15,'Suma 15 puntos en el salón','gold_ingot',12],
 ['La resistencia','hostile',24,'Acaba con 24 monstruos','totem_of_undying',1],
 ['El último amanecer','minute',30,'Juega 30 minutos','enchanted_golden_apple',1]
];
export const labels={bread:'Pan',totem_of_undying:'Tótem de inmortalidad',cooked_beef:'Filete',torch:'Antorcha',iron_ingot:'Hierro',golden_apple:'Manzana dorada',diamond:'Diamante',ender_pearl:'Perla de Ender',golden_carrot:'Zanahoria dorada',glow_ink_sac:'Saco de tinta brillante',amethyst_shard:'Fragmento de amatista',cooked_chicken:'Pollo cocido',firework_rocket:'Cohete',gold_ingot:'Oro',prismarine_crystals:'Cristales de prismarina',lantern:'Farol',emerald:'Esmeralda',prismarine_shard:'Fragmento de prismarina',redstone:'Redstone',bone_meal:'Polvo de hueso',enchanted_golden_apple:'Manzana dorada encantada'};
export const denizens=new Set(['pescador','sierpe','cascajo','mordebrote','voltaica','regente','sapo_voltio','zancuda','colmillo'].map(n=>'warland:'+n));
export function mining(id){
 if(/^warland:veta_(eco|brasa|corona)$/.test(id))return 'metal';
 if(id==='warland:umbral_resina')return 'resin';
 if(id==='warland:umbral_fulgurita')return 'lagoon';
 if(/^warland:umbral_(basalto_azul|lutita)$/.test(id))return 'rock';
 if(!id.startsWith('minecraft:'))return;
 if(id.endsWith('_log')||id.endsWith('_stem'))return 'log';
 if(id.endsWith('coal_ore'))return 'coal';
 if(id.endsWith('iron_ore'))return 'iron';
 if(id==='minecraft:netherrack')return 'nether';
 if(id==='minecraft:deepslate')return 'deep';
 if(id==='minecraft:stone')return 'stone';
}
export function building(id){
 if(id.endsWith('_planks')||id==='minecraft:planks')return 'wood';
 if(id.endsWith('_sapling')||id==='minecraft:sapling')return 'tree';
 if(/:(soul_)?(torch|lantern)$/.test(id))return 'light';
}
