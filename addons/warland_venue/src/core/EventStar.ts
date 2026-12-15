// Navegación exclusiva de eventos. No se guarda un historial de ubicaciones.
export const STAR_RANGE=24;
export const STAR_HIDE=16;
const styles={meteor:1,rift:2,smith:3,colossus:4} as const;
export type StarKind=keyof typeof styles;
export interface StarPoint{x:number;y:number;z:number}
export interface StarTarget{style:number;token:string;at:StarPoint}
// Los cuatro eventos aportan registros de forma distinta; solo se leen los campos de cada fase.
type Source=Record<string,any>;

export function eventStar(kind:StarKind,e:Source|undefined,now:number):StarTarget|undefined{
  if(!e)return;
  let at:StarPoint|undefined;
  switch(kind){
    case 'meteor':{
      const forming=['ready','falling','building'].includes(e.phase);
      if(!forming&&(!['sealed','open'].includes(e.phase)||!(now<e.expiresAt)))return;
      at=e.center;break;
    }
    case 'rift':
      if(e.phase!=='open'||!(now<e.ends))return;
      at=e.s;break; // Boca en superficie, nunca la sala de recompensas.
    case 'smith':
      if(e.phase!=='open'||(e.visit&&!(now<e.visit.endsAt)))return;
      at=e.anchor;break;
    case 'colossus':
      if(e.phase!=='walk'||e.closing||!(now<e.due))return;
      at=e.position;break;
    default:return;
  }
  if(!at||![at.x,at.y,at.z].every(Number.isFinite)||
    Math.max(Math.abs(at.x),Math.abs(at.z))>30000000||Math.abs(at.y)>2048)return;
  const dimension=e.dimension??'minecraft:overworld';
  if(dimension!=='overworld'&&dimension!=='minecraft:overworld')return;
  return {style:styles[kind],token:kind+'/'+(e.id??e.token),at};
}

export function farFromEvent(head:StarPoint,at:StarPoint,visible:boolean):boolean{
  const dx=head.x-at.x,dz=head.z-at.z,limit=visible?STAR_HIDE:STAR_RANGE;
  return dx*dx+dz*dz>=limit*limit;
}

// Dos enteros por eje evitan truncar destinos a millones de bloques de distancia.
export function starCoordinates(at:StarPoint){
  const x=Math.round(at.x),z=Math.round(at.z);
  return {x:x%4096,hx:Math.trunc(x/4096),y:Math.round(at.y),z:z%4096,hz:Math.trunc(z/4096)};
}
