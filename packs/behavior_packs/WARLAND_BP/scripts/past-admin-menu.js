import {world} from '@minecraft/server';
import {operator,requireAccess} from './operators.js';
import {restartFirstJourney} from './first-journey.js';
import {inPast} from './past-policy.js';
import {enterPast,exitPast,startPastFilm} from './past.js';

export function pastAdminPage(p){
 const allowed=()=>operator(p);
 if(!allowed())throw Error('Solo administradores autorizados.');
 const action=(id,text,glyph,fn)=>({id,text,icon:'textures/ui/bitacora/'+glyph,close:true,run:async()=>{
  if(!allowed())throw Error('Solo administradores autorizados.');
  return await fn();
 }});
 return {title:'El Pasado',body:'',symbol:'sanctuary',rows:[
  action('past-film','Introducción y recorrido','guide',()=>startPastFilm(p)),
  action('past-archive','Cinemática del Titán','mob_pasado',()=>startPastFilm(p,false,true)),
  action('past-intact','Antes de la ceniza','plot',()=>enterPast(p,true)),
  action('past-lobby','Llegada al lobby','sanctuary',()=>inPast(p)?exitPast(p,true):p.runCommand('warland:llegada')),
  {id:'past-restart',text:'Reiniciar ciclo',icon:'textures/ui/bitacora/team',page:'past-restart'},
  {text:'Volver',page:'dimensions'},
 ]};
}

export function journeyPlayers(admin,confirm){
 requireAccess(admin);
 const online=world.getAllPlayers().filter(p=>p.isValid).sort((a,b)=>a.name.localeCompare(b.name));
 const rows=online.map(({id,name})=>({
  text:name,icon:'textures/ui/bitacora/face',close:true,
  run:async()=>{
   requireAccess(admin);
   return confirm('¿Enviar a '+name+' a la introducción de El Pasado? Conserva sus objetos y progreso.',async()=>{
    await restartFirstJourney(admin,id,name);
    if(admin.isValid&&admin.id!==id)admin.sendMessage('§aIntroducción iniciada para '+name+'.');
   });
  }
 }));
 rows.push({text:'Volver',page:'past'});
 return {title:'Reiniciar ciclo',symbol:'team',body:'Elige un jugador conectado.',rows};
}
