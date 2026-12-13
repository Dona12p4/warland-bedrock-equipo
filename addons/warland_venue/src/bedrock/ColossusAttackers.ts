import {Player,type Entity,type EntityDamageSource} from '@minecraft/server';

// A hit arrow may already be invalid in afterEvents.entityHurt. Its id survives removal.
export class ColossusAttackers {
  private shots=new Map<string,{tick:number;player:Player}>();
  owner(source:EntityDamageSource){
    if(source.damagingEntity instanceof Player)return source.damagingEntity;
    const arrow=source.damagingProjectile;
    if(arrow?.isValid)return arrow.getComponent('minecraft:projectile')?.owner;
  }
  remember(arrow:Entity|undefined,player:Player,tick:number){
    if(!arrow)return;
    for(const [id,hit] of this.shots)if(tick-hit.tick>2)this.shots.delete(id);
    this.shots.set(arrow.id,{tick,player});
  }
  resolve(source:EntityDamageSource,tick:number){
    const arrow=source.damagingProjectile;
    if(arrow){
      const hit=this.shots.get(arrow.id);
      this.shots.delete(arrow.id);
      if(hit&&tick-hit.tick<=2)return hit.player;
    }
    return this.owner(source);
  }
}
