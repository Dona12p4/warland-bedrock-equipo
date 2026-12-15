import {ZEPHYR} from '../config/Zephyr.js';

type Vector={x:number;y:number;z:number};
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

type MotionSample={last:Vector;before?:Vector;velocity:Vector};

// Average two position intervals: Bedrock can deliver a stationary tick followed by both steps.
export function observeGlideVelocity(prior:MotionSample|undefined,pos:Vector,reported:Vector):MotionSample{
  if(!prior||Math.hypot(pos.x-prior.last.x,pos.y-prior.last.y,pos.z-prior.last.z)>=5)
    return {last:pos,velocity:reported};
  const before=prior.before;
  const velocity=before?{
    x:.5*reported.x+.25*(pos.x-before.x),
    y:.5*reported.y+.25*(pos.y-before.y),
    z:.5*reported.z+.25*(pos.z-before.z),
  }:reported;
  return {last:pos,before:prior.last,velocity};
}

// The maximum recoverable altitude sinks with time and follows a dive at most
// three blocks above the flyer. Only the active burst raises this ceiling.
export function glideCeiling(previous:number,altitude:number,rank:0|1|2){
  return Math.min(previous-ZEPHYR.glideSink[rank],altitude+3);
}
// Diagnóstico de operador (apagado por defecto): cualquier valor desconocido equivale a 'normal'.
// 'clasico' conserva el planeo anterior (impulso vertical por tick, sin caída lenta) para comparar.
export const ZEPHYR_DIAGNOSTICS=['normal','clasico','sin_pose'] as const;
export type ZephyrDiagnostic=typeof ZEPHYR_DIAGNOSTICS[number];
export const parseZephyrDiagnostic=(raw:unknown):ZephyrDiagnostic=>
  typeof raw==='string'&&(ZEPHYR_DIAGNOSTICS as readonly string[]).includes(raw)?raw as ZephyrDiagnostic:'normal';
// Sustentación vertical: la caída lenta vanilla sustituye al impulso vertical por tick (que hacía temblar la cámara).
// Sin apoyo durante el impulso pagado (la gravedad actúa) ni en picado pronunciado.
export function glideSupport(s:{open:boolean;launching:boolean;lookY:number;onGround:boolean}):'slow'|'none'{
  return s.open&&!s.launching&&!s.onGround&&s.lookY>=ZEPHYR.diveLook?'slow':'none';
}
// Freno único: la caída lenta rebaja la gravedad pero no frena la velocidad vertical ya acumulada (apertura, fin de picado o de ráfaga).
// Un solo impulso vertical discreto hasta brakeTarget, con enfriamiento (nunca por tick). Devuelve la velocidad a añadir; 0 = sin freno.
export function brakeImpulse(s:{support:'slow'|'none';vy:number;tick:number;lastBrake:number;creative?:boolean}):number{
  // En creativo nunca hay impulso vertical: choca con el vuelo creativo del cliente; la caída lenta basta.
  if(s.creative||s.support!=='slow'||s.vy>=ZEPHYR.brakeBelow||s.tick-s.lastBrake<ZEPHYR.brakeCooldownTicks)return 0;
  return Math.min(ZEPHYR.brakeMax,ZEPHYR.brakeTarget-s.vy);
}
// Intención de vuelo creativo: mientras exista, la capa no actúa (sin impulsos, freno, ráfaga, caída lenta ni apertura).
// 'flying'/'held'/'flightGrace' pliegan la capa; 'jumpGrace' solo la pausa (deja armada la ráfaga pendiente).
export type CreativeIntent='flying'|'held'|'flightGrace'|'jumpGrace'|null;
export function creativeFlightIntent(s:{creative:boolean;flying:boolean;jumpHeld:boolean;tick:number;lastFlyingTick:number;lastJumpTick:number}):CreativeIntent{
  if(!s.creative)return null;
  if(s.flying)return 'flying';
  if(s.jumpHeld)return 'held';
  if(s.tick-s.lastFlyingTick<ZEPHYR.creativeFlightGraceTicks)return 'flightGrace';
  if(s.tick-s.lastJumpTick<ZEPHYR.creativeJumpGraceTicks)return 'jumpGrace';
  return null;
}
// Ráfaga creativa pendiente: espera el retraso; se cancela si hubo vuelo o un segundo toque; dispara solo si sigue sin volar y con la capa abierta.
export function creativeBurstDecision(s:{armedAt:number;tick:number;flying:boolean;sawFlying:boolean;secondTap:boolean;open:boolean}):'wait'|'cancel'|'fire'{
  if(s.flying||s.sawFlying||s.secondTap)return 'cancel';
  if(s.tick-s.armedAt<ZEPHYR.creativeBurstDelayTicks)return 'wait';
  return s.open?'fire':'cancel';
}
// Apertura automática creativa: solo tras caer creativeFallTicks ticks seguidos sin intención de vuelo.
export function creativeAutoOpen(fallTicks:number,intent:CreativeIntent):boolean{
  return intent===null&&fallTicks>=ZEPHYR.creativeFallTicks;
}
export function glideImpulse(v:Vector,look:Vector,rank:0|1|2,headroom:number,launching=false,previous?:Vector,reduced=false,horizontalOnly=false):Vector{
  const speed=Math.hypot(v.x,v.z),flat=Math.hypot(look.x,look.z);
  const up=Math.max(0,look.y),down=Math.max(0,-look.y);
  const cruise=ZEPHYR.cruise[rank];
  const desired=Math.min(1,flat*2)*(cruise+.39*down-.47*up);
  const heading=Math.atan2(v.z,v.x),aim=Math.atan2(look.z,look.x);
  const angle=Math.atan2(Math.sin(aim-heading),Math.cos(aim-heading));
  const yaw=speed>.04?heading+clamp(angle,-.11,.11)*Math.min(1,4*flat):aim;
  const turnLoss=.09*(1-Math.cos(angle))*flat;
  const response=up>0 && desired<speed ? .065 : .24;
  const correction=clamp((desired-speed)*response+.07*speed-turnLoss*speed,-.17,.085);
  const next=Math.max(0,Math.min(speed+correction,Math.max(ZEPHYR.glideLimit,speed-.17)));
  const flare=Math.max(0,speed-.34)*up*1.9;
  const sink=-(ZEPHYR.glideSink[rank]+.045)-.72*down;
  const targetY=Math.min(sink+Math.min(.38,flare),.32*headroom-ZEPHYR.glideSink[rank]);
  // During the initial paid impulse gravity can act normally. Above the budget
  // even a motionless player receives no upward assistance.
  const support=.065*clamp(Math.max(headroom/.35,(targetY-v.y)/.06),0,1);
  const vertical=launching&&headroom>0&&v.y>0?0:clamp(support+.38*(targetY-v.y),-.24,.23);
  const x=next*Math.cos(yaw)-v.x,z=next*Math.sin(yaw)-v.z;
  if(!previous)return {x,y:horizontalOnly?0:vertical,z};
  // Ease changes to steering over a few ticks. Keep vanilla collisions and the paid launch immediate.
  // Keep the correction for sudden turns, collisions and launch. Filter small fluctuations only.
  const weight=reduced&&!launching&&Math.hypot(x-previous.x,z-previous.z)<.055 ? .26 : .45;
  const vx=v.x+weight*x+(1-weight)*previous.x,vz=v.z+weight*z+(1-weight)*previous.z;
  const speedLimit=Math.max(ZEPHYR.glideLimit,speed-.17);
  const scale=Math.min(1,speedLimit/Math.max(.001,Math.hypot(vx,vz)));
  const liftWeight=reduced&&Math.abs(vertical-previous.y)<.045 ? .23 : .45;
  const vy=liftWeight*vertical+(1-liftWeight)*previous.y;
  return {x:vx*scale-v.x,y:horizontalOnly?0:launching?vertical:headroom<=0?Math.min(vy,vertical):vy,z:vz*scale-v.z};
}
