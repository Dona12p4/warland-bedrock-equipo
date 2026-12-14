// Loaded only by the isolated simulated-player test.
import {world} from '@minecraft/server';
world.afterEvents.worldLoad.subscribe(()=>{
 const plot={id:'lab38',name:'Parcela de laboratorio',leader:'offline',members:['offline'],claims:[{x:625,z:625,dimension:'minecraft:overworld'}]};
 world.setDynamicProperty('warland:t_lab38',JSON.stringify(plot));
});
