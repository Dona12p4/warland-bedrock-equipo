import {isZephyrWing} from '../core/RiftEnchantments.js';
import {ButtonState,EquipmentSlot,GameMode,InputButton,system,type Player} from '@minecraft/server';
import {ZEPHYR} from '../config/Zephyr.js';

// Temporary, read-only sampling for one operator; the timer exists only during their test.
const active=new Set<string>();
// Marcas de la capa por jugador medido; se consumen en el muestreo del tick siguiente.
interface Mark{intent?:string;open?:boolean;pending?:number;act?:string[]}
const marks=new Map<string,Mark>();
export function flightMark(id:string,m:Mark){
  if(!active.has(id))return;
  const old=marks.get(id);
  marks.set(id,{...old,...m,act:[...(old?.act??[]),...(m.act??[])]});
}
export function traceCreativeAscent(p:Player){
  if(p.getGameMode()!==GameMode.Creative)throw Error('Cambia a creativo para medir el ascenso.');
  if(active.has(p.id))throw Error('Ya hay una medición de vuelo en curso.');
  const id=p.id,dimension=p.dimension.id,start=system.currentTick;
  active.add(id);
  p.sendMessage('[Vuelo] Midiendo 10 s. Activa el vuelo y mantén Saltar.');
  let previous=p.location.y;
  const samples:string[]=[];
  let flying=0,jump=0,down=0,stopped=0,cloakTicks=0,heldFlying=0;
  const ticks:string[]=[];
  function finish(){system.clearRun(timer);active.delete(id);marks.delete(id);}
  const timer=system.runInterval(()=>{
    try{
      if(!p.isValid||p.dimension.id!==dimension||p.getGameMode()!==GameMode.Creative){finish();return;}
      const y=p.location.y,dy=y-previous,pressed=p.inputInfo.getButtonState(InputButton.Jump)===ButtonState.Pressed;
      const airborne=p.isFlying;
      if(airborne)flying++;
      if(pressed)jump++;
      if(pressed&&airborne){heldFlying++;if(dy<-.03)down++;else if(Math.abs(dy)<=.03)stopped++;}
      const slot=p.getComponent('minecraft:equippable')?.getEquipmentSlot(EquipmentSlot.Chest);
      if(slot?.hasItem()&&(slot.typeId===ZEPHYR.cloak||isZephyrWing(slot)))cloakTicks++;
      const m=marks.get(id)??{};marks.delete(id);
      const btn=p.inputInfo.getButtonState(InputButton.Jump),vy=p.getVelocity().y;
      ticks.push((system.currentTick-start)+':btn='+btn+',vuelo='+(airborne?1:0)+',suelo='+(p.isOnGround?1:0)+',cae='+(p.isFalling?1:0)+
        ',intencion='+(m.intent??'-')+',abierta='+(m.open?1:0)+',rafagaPend='+(m.pending??'-')+',acciones='+((m.act??[]).join('/')||'-')+
        ',y='+y.toFixed(2)+',vy='+vy.toFixed(2));
      previous=y;
      const elapsed=system.currentTick-start;
      if(elapsed%10===0)samples.push(y.toFixed(1));
      if(elapsed<200)return;
      console.warn('[Venue/vuelo] vuelo='+flying+' salto='+jump+' ambos='+heldFlying+' conCapa='+cloakTicks+
        ' bajaConSalto='+down+' pausaConSalto='+stopped+' Y cada 10 ticks='+samples.join(','));
      for(let i=0;i<ticks.length;i+=10)console.warn('[Venue/vuelo] ticks '+ticks.slice(i,i+10).join(' | '));
      p.sendMessage('[Vuelo] Medición guardada en el registro del servidor.');
    }catch(error){console.warn('[Venue/vuelo] Medición interrumpida: '+String(error));}
    finish();
  },1);
}
