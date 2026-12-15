// Guía de eventos (0.1.185, relevo y elevación fijos desde 0.1.186): emblema y distancia en bloques dibujados por el cliente en dirección al objetivo, como la estrella
// de 0.1.181 pero sin pegarse al borde, alta en el cielo y con aparición suave. Funciones y constantes puras, sin Bedrock.
import type {Point} from './Colossi.js';
import type {StarTarget} from './EventStar.js';

// Emblemas de la guía en el orden de la propiedad `warland_venue:star_species` (0..7) y de las texturas del controlador.
export const EMBLEM_SLUGS=['gorilla','golden_owl','coastal_crab','geode_colossus','astral_centipede','meteor','smith','rift'] as const;
export const emblemIndex=(slug:string):number=>(EMBLEM_SLUGS as readonly string[]).indexOf(slug);

// Estilo de EventStar de cada evento que no es coloso (1 meteorito, 2 grieta, 3 herrero).
export const EVENT_EMBLEMS:Record<number,string>={1:'meteor',2:'rift',3:'smith'};
export const guideEmblem=(star:StarTarget):string|undefined=>EVENT_EMBLEMS[star.style];

export const GUIDE_HIDE=30;   // a 30 bloques o menos del objetivo la guía se desvanece
export const GUIDE_SHOW=34;   // y solo vuelve a aparecer a más de 34 (histéresis)
export const GUIDE_FADE_TICKS=40;   // el ancla vive tras apagarse para que el cliente haga el fundido
export const GUIDE_REANCHOR=13;     // ancla nueva cuando la cabeza está a más de 13 bloques de la actual (nace a +5 de altura)
export const GUIDE_HANDOFF_TICKS=8;  // la ancla anterior solo se solapa 2 pasadas del bucle (4 ticks c/u) con la nueva, ya a plena opacidad; luego se retira de golpe
export const GUIDE_RECHECK_TICKS=80; // se reenvían las propiedades privadas por si el primer paquete llegó tarde

// Valores que debe repetir el Molang del cliente (assets/event_star/entity/event_star.entity.json); una prueba los compara.
export const GUIDE_PITCH=12;       // elevación fija en grados sobre el horizonte, sin depender de la distancia ni de la altura (antes 12 a 30)
export const GUIDE_CONE_SHOW=.829; // coseno (≈34°) para aparecer
export const GUIDE_CONE_STAY=.8;   // y (≈37°) para conservarse
export const GUIDE_FADE_RATE=2.5;  // fundido por segundo (q.delta_time): unos 0,4 s completos, sin depender de los FPS

const flat=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export function guideShown(head:Point,target:Point,wasVisible:boolean):boolean{
  return flat(head,target)>(wasVisible?GUIDE_HIDE:GUIDE_SHOW);
}
// ¿Hace falta un ancla nueva? El cliente solo dibuja con el ancla a menos de 32 bloques de la cámara.
export function guideAnchorStale(head:Point,anchor:Point):boolean{
  return (head.x-anchor.x)**2+(head.y-anchor.y)**2+(head.z-anchor.z)**2>GUIDE_REANCHOR**2;
}

// Valor inicial de `warland_venue:star_seed` de un ancla nueva: 1 si releva a un ancla que ya se dibujaba (el cliente empieza con
// v.vis=1 y no hay fundido de entrada), 0 si es una aparición genuina (fundido normal).
export const guideSeed=(replacesVisible:boolean):0|1=>replacesVisible?1:0;
// ¿Puede retirarse ya un ancla relevada? Desde el tick `until` (se quita de golpe, sin apagar `star_on` para que no se funda).
export const guideRetired=(tick:number,until:number):boolean=>tick>=until;
