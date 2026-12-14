/** BDS 1.26.70 reports projected HP during beforeEvents.entityHurt.
 * Preserve the original value across equipment modifiers and nested hits. */
export class ColossusHealth {
  private readonly prior=new WeakMap<object,number>();
  capture(event:object,projected:number,nominal:number){
    this.prior.set(event,projected+nominal);
  }
  before(event:object){
    const hp=this.prior.get(event);
    this.prior.delete(event);
    return hp;
  }
}

export function colossusDamageLimit(before:number|undefined,requested:number){
  if(before===undefined||!Number.isFinite(before)||!Number.isFinite(requested)||requested<=0||before<=1)return 0;
  return Math.min(requested,before-1);
}

// Native damage is float32. A capped fractional hit can land a few millionths above 1.
export const atRetirementHealth=(hp:number)=>hp<=1.0001;

/** Cosmetic landings after a short duel must not extend its scoring time. */
export function acceptsColossusHit(t:{phase:string;closing?:boolean;duel?:boolean;due:number},now:number){
  return t.phase==='walk'&&!t.closing&&(!t.duel||now<t.due);
}
