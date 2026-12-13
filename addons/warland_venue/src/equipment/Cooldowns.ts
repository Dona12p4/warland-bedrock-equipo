import {writeConfirmed,type PropertyStore} from '../core/Persistence.js';
export interface Cooldown {schema:1;started:number;expires:number}
export function readCooldown(raw:unknown):Cooldown|undefined {
  if(raw===undefined)return;
  if(typeof raw!=='string')throw Error('Recarga incompatible');
  const v=JSON.parse(raw) as Cooldown;
  if(!v||v.schema!==1||!Number.isSafeInteger(v.started)||!Number.isSafeInteger(v.expires)||v.started<0||v.expires<v.started||v.expires-v.started>60000)throw Error('Recarga corrupta');
  return v;
}
export function remainingCooldown(raw:unknown,now:number):number {
  const c=readCooldown(raw);if(!c)return 0;
  if(!Number.isSafeInteger(now)||now<0)throw Error('Reloj inválido');
  return Math.max(0,c.expires-now);
}
export function reserveCooldown(store:PropertyStore,key:string,now:number,duration:number):void {
  if(remainingCooldown(store.getDynamicProperty(key),now)>0)throw Error('Recarga activa');
  restartCooldown(store,key,now,duration);
}
export function restartCooldown(store:PropertyStore,key:string,now:number,duration:number):void {
  if(!Number.isSafeInteger(now)||!Number.isSafeInteger(duration)||duration<=0||duration>60000)throw Error('Recarga inválida');
  writeConfirmed(store,key,JSON.stringify({schema:1,started:now,expires:now+duration}));
}
/** El reloj no retrocede dentro de una sesión. No corrige adelantos del host. */
export class AbilityClock {
  private last=0;
  now(wall:number):number {if(!Number.isSafeInteger(wall)||wall<0)throw Error('Reloj inválido');return this.last=Math.max(this.last,wall);}
}
export function canPayLight(damage:number,max:number,unbreakable:boolean,cost=12):boolean {
  return !unbreakable&&Number.isInteger(damage)&&Number.isInteger(max)&&damage>=0&&max-damage>cost;
}
