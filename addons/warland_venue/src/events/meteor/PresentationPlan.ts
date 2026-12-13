import {ROOT_FRAMES} from "./TrajectoryData.js";
import {CONTACT_POSES} from './ContactGeometryData.js';
import {PRESENTATION,LIMITS} from "../../config/Constants.js";
import {PRESENTATION_V3,LIGHT_ANCHOR_Y} from "../../config/PresentationV3.js";
import {add,type Vec,type EventRecord} from "../../core/Types.js";
import type {PlannedCell} from "./Shape.js";
const SETTLE_DEPTH=-ROOT_FRAMES[ROOT_FRAMES.length-1]!.p.y;
const SETTLED_FRAME=ROOT_FRAMES.find(k=>k.p.y===-SETTLE_DEPTH)!.tick;
const finalRoot=ROOT_FRAMES[ROOT_FRAMES.length-1]!.p,finalPose=CONTACT_POSES[CONTACT_POSES.length-1]!;
const lastMovingRoot=ROOT_FRAMES.filter(k=>k.p.x!==finalRoot.x||k.p.y!==finalRoot.y||k.p.z!==finalRoot.z).at(-1)?.tick??-1;
const stableRootFrame=ROOT_FRAMES.find(k=>k.tick>lastMovingRoot)!.tick;
const lastMovingPose=CONTACT_POSES.map((pose,i)=>pose.some((n,j)=>n!==finalPose[j])?i:-1).reduce((a,b)=>Math.max(a,b),-1);
export const VISUAL_SETTLED_FRAME=Math.max(stableRootFrame,lastMovingPose+1);

type PresentationVariant=Pick<EventRecord,'impactV3'|'sceneWarmupTicks'>;
export function elapsedForEvent(e:{contactDestruction?:boolean;sceneElapsed?:number},wallElapsed:number):number{return e.contactDestruction?(e.sceneElapsed??0):wallElapsed;}
export function sceneWarmupTicks(e:PresentationVariant):number{return e.impactV3?(e.sceneWarmupTicks??0):0;}
export function fallElapsed(e:PresentationVariant,elapsed:number):number{return elapsed-sceneWarmupTicks(e);}
export function impactTick(e:PresentationVariant):number{return e.impactV3?sceneWarmupTicks(e)+PRESENTATION_V3.impactTick:LIMITS.impactTick;}
/** Raíz y cuerpo han llegado a la pose final, no sólo al primer rebote de la raíz. */
export function visualSettledTick(e:PresentationVariant):number{return impactTick(e)+Math.max(0,VISUAL_SETTLED_FRAME-LIMITS.impactTick);}
export function sameCameraPose(a:{location:Vec;facingLocation:Vec}|undefined,b:{location:Vec;facingLocation:Vec}):boolean{
  return !!a&&(['location','facingLocation'] as const).every(key=>(['x','y','z'] as const).every(axis=>Math.abs(a[key][axis]-b[key][axis])<.0001));
}
function sourceFrame(elapsed:number,v3:boolean):number{
  const tick=Math.max(0,elapsed);
  return Math.min(LIMITS.animationTicks,v3?
    (tick<PRESENTATION_V3.impactTick?tick*LIMITS.impactTick/PRESENTATION_V3.impactTick:tick-PRESENTATION_V3.impactTick+LIMITS.impactTick):tick);
}
// La propiedad RP es entera; la trayectoria física usa además la fracción intermedia.
export function visualFrame(e:PresentationVariant,elapsed:number):number{return Math.floor(sourceFrame(fallElapsed(e,elapsed),e.impactV3===true));}
// Posiciones en bloques, derivadas de R3; ningún reloj de cliente mueve la raíz.
export function visualPosition(center:Vec,tick:number,v3=false,fallHeight:number=PRESENTATION_V3.startHeight):Vec {
  const frame=sourceFrame(tick,v3);
  const next=ROOT_FRAMES.findIndex(k=>k.tick>=frame);
  if(next<0)return add(center,ROOT_FRAMES[ROOT_FRAMES.length-1]!.p);
  const heightScale=v3&&frame<LIMITS.impactTick?fallHeight/ROOT_FRAMES[0]!.p.y:1;
  if(next===0)return add(center,{...ROOT_FRAMES[0]!.p,y:ROOT_FRAMES[0]!.p.y*heightScale});
  const a=ROOT_FRAMES[next-1]!,b=ROOT_FRAMES[next]!,t=(frame-a.tick)/(b.tick-a.tick);
  return add(center,{x:a.p.x+(b.p.x-a.p.x)*t,y:(a.p.y+(b.p.y-a.p.y)*t)*heightScale,z:a.p.z+(b.p.z-a.p.z)*t});
}
export function visualPositionForEvent(e:Pick<EventRecord,'center'|'impactV3'|'fallHeight'|'sceneWarmupTicks'|'obliqueEntry'>&{visualOffsetY?:number},elapsed:number):Vec{
  const falling=fallElapsed(e,elapsed),position=visualPosition(e.center,falling,e.impactV3===true,e.fallHeight??PRESENTATION_V3.startHeight);
  if(e.obliqueEntry&&e.impactV3&&falling<PRESENTATION_V3.impactTick){
    // Misma curva temporal y punto de contacto. No cambia registros anteriores.
    const lateral=Math.min(PRESENTATION_V3.obliqueEntry.maxLateral,(e.fallHeight??PRESENTATION_V3.startHeight)*PRESENTATION_V3.obliqueEntry.lateralRatio);
    const scale=lateral/Math.hypot(ROOT_FRAMES[0]!.p.x,ROOT_FRAMES[0]!.p.z);
    position.x=e.center.x+(position.x-e.center.x)*scale;
    position.z=e.center.z+(position.z-e.center.z)*scale;
  }
  if(e.visualOffsetY){
    // El contacto F32 sigue en center. Compensar el hundimiento R3 progresivamente;
    // offset6 deja el cuerpo sobre la superficie, sin subir toda la caída seis bloques.
    const frame=sourceFrame(falling,e.impactV3===true);
    const amount=frame>=SETTLED_FRAME?1:Math.max(0,Math.min(1,(e.center.y-position.y)/SETTLE_DEPTH));
    position.y+=e.visualOffsetY*amount;
  }
  return position;
}
export const lightAnchorForEvent=(e:Pick<EventRecord,'groupedClear'>):number=>e.groupedClear?LIGHT_ANCHOR_Y:0;
/** Solo origen físico de la entidad. La raíz RP compensa este desplazamiento;
 * cámara, partículas, contacto y forma siguen usando la posición visual original. */
export function physicalVisualPositionForEvent(e:Parameters<typeof visualPositionForEvent>[0]&Pick<EventRecord,'groupedClear'>,elapsed:number):Vec{
  const position=visualPositionForEvent(e,elapsed);
  return{...position,y:position.y+lightAnchorForEvent(e)};
}
export function cameraPose(center:Vec,tick:number,v3=false,fallHeight:number=PRESENTATION_V3.startHeight):{location:Vec;facingLocation:Vec}{
  return {location:add(center,PRESENTATION.cameraOffset),facingLocation:add(visualPosition(center,tick,v3,fallHeight),{x:0,y:4,z:0})};
}
export function cameraPoseForEvent(e:Pick<EventRecord,'center'|'impactV3'|'fallHeight'|'sceneWarmupTicks'|'obliqueEntry'|'fluidSurfaceY'>&{visualOffsetY?:number},elapsed:number):{location:Vec;facingLocation:Vec}{
  const pose={location:add(e.center,PRESENTATION.cameraOffset),facingLocation:add(visualPositionForEvent(e,elapsed),{x:0,y:4,z:0})};
  // Solo la nueva escena sube junto al meteorito: evita mirar desde el suelo a un actor a ~107 bloques.
  // La cámara termina en el encuadre anterior; no atraviesa el centro excavado.
  if(sceneWarmupTicks(e)>0){
    pose.location.y=Math.max(pose.location.y,pose.facingLocation.y,
      e.fluidSurfaceY===undefined?-Infinity:e.fluidSurfaceY+PRESENTATION.cameraOffset.y);
    // Al entrar bajo agua/lava se encuadra la superficie, sin perseguir visualmente un cuerpo oculto.
    if(e.fluidSurfaceY!==undefined)pose.facingLocation.y=Math.max(pose.facingLocation.y,e.fluidSurfaceY);
  }
  return pose;
}
/** Ganancia privada de la escena global; la distancia es física, no la cámara.
 * El valor histórico soundRadius se conserva como escala, ya no como corte.
 * El piso evita ganancia nula, no acredita audibilidad en un dispositivo. */
export const SOUND_GAIN_FLOOR_V3=.18;
export function soundGainV3(distance:number):number{
  if(!Number.isFinite(distance))return 0;
  return SOUND_GAIN_FLOOR_V3+(1-SOUND_GAIN_FLOOR_V3)/(1+Math.max(0,distance)/PRESENTATION_V3.soundRadius);
}
export function cameraReason(distance:number,height:number,session:boolean,health:number,recentDamage:boolean):string|undefined {
  if(distance>PRESENTATION.radius||Math.abs(height)>=60)return 'range';
  if(!session)return 'session';
  if(health<12)return 'health';
  if(recentDamage)return 'damage';
  return undefined;
}
// Solo reordena destinos finales ANTES de persistirlos; sin escrituras temporales.
export function presentationOrder<T extends PlannedCell>(plan:T[]):T[]{
  return [...plan].sort((a,b)=>{
    if(a.kind==='excavate'&&b.kind!=='excavate')return -1;
    if(b.kind==='excavate'&&a.kind!=='excavate')return 1;
    return (a.kind==='excavate'?b.p.y-a.p.y:a.p.y-b.p.y)||a.p.x-b.p.x||a.p.z-b.p.z;
  });
}
