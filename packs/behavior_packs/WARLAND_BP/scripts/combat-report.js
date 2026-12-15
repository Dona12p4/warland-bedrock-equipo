import {world,system,EquipmentSlot} from '@minecraft/server';
import {issue,recordCombat} from './report-journal.js';

const PLAYER='minecraft:player';
const read=(fn,fallback=null)=>{try{return fn()??fallback}catch{return fallback}};
const round=x=>Number.isFinite(x)?Math.round(x*100)/100:null;
const human=e=>e?.typeId===PLAYER;
const parts=[EquipmentSlot.Head,EquipmentSlot.Chest,EquipmentSlot.Legs,EquipmentSlot.Feet];
function item(stack){
    if(!stack)return '';
    const enchants=read(()=>stack.getComponent('minecraft:enchantable')?.getEnchantments(),[]);
    return stack.typeId+enchants.map(e=>'+'+e.type.id+':'+e.level).sort().join('');
}
function hand(entity){
    return read(()=>item(entity.getComponent('minecraft:equippable').getEquipment(EquipmentSlot.Mainhand)),'');
}
function gear(entity){
    const eq=read(()=>entity.getComponent('minecraft:equippable'));
    if(!eq)return '';
    return parts.map(slot=>read(()=>item(eq.getEquipment(slot)),'')).join('|');
}
function effects(entity){
    return read(()=>entity.getEffects().map(e=>e.typeId+':'+(e.amplifier+1)).sort().join(','),'');
}
function participant(e){
    if(!e)return '';
    return human(e)?'p'+read(()=>e.getDynamicProperty('warland:player_id'),e.id):e.id;
}
function source(ds){
    const shot=read(()=>ds.damagingProjectile);
    const a=read(()=>shot?.getComponent('minecraft:projectile')?.owner)??read(()=>ds.damagingEntity);
    return {a,shot};
}
export function observeCombat({day,java,ready}){
    // Before damage: save armor even when the last point of durability is spent.
    // Only the AFTER event can create a row. Cancelled hits never count.
    const snapshots=new Map(),pending=new Map(),dead=new Map(),shots=new Map();
    let scheduled=false;
    const later=()=>{
        if(scheduled)return;
        scheduled=true;
        system.run(()=>{
            scheduled=false;
            for(const event of pending.values()){
                try{recordCombat(event)}catch(error){issue(error)}
            }
            pending.clear();dead.clear();snapshots.clear();transitions.clear();
        });
    };
    // In this engine even the "before hurt" callback may expose already reduced
    // health. Keep only real health transitions, never estimate HP by adding damage.
    const transitions=new Map();
    const attach=(row,delta)=>{
        row.before=delta.before;row.hp=delta.hp;row.loss=round(delta.before-delta.hp);
    };
    world.afterEvents.entityHealthChanged.subscribe(({entity,oldValue,newValue})=>{
        try{
            if(!(oldValue>newValue&&oldValue>0))return;
            const delta={before:round(oldValue),hp:round(Math.max(0,newValue)),tick:system.currentTick};
            const row=pending.get(entity.id);
            if(row&&row.tick===delta.tick&&row.loss==null)attach(row,delta);
            else transitions.set(entity.id,delta);
            later();
        }catch(error){issue(error)}
    });
    world.afterEvents.entitySpawn.subscribe(({entity})=>{
        try{
            const id=entity.typeId;
            if(!/:(arrow|thrown_trident|fireworks_rocket)$/.test(id))return;
            const shooter=read(()=>entity.getComponent('minecraft:projectile')?.owner);
            if(!human(shooter))return;
            const weapon=hand(shooter);
            if(!/^minecraft:(bow|crossbow|trident)(\+|$)/.test(weapon))return;
            if(shots.size>=512)shots.delete(shots.keys().next().value);
            shots.set(entity.id,{weapon,owner:shooter.id,tick:system.currentTick});
        }catch(error){issue(error)}
    });
    world.beforeEvents.entityHurt.subscribe(e=>{
        try{
            if(!ready()||e.cancel||!(e.damage>0))return;
            const t=e.hurtEntity,{a}=source(e.damageSource);
            if(!human(a)&&!human(t))return;
            const health=t.getComponent('minecraft:health');
            snapshots.set(t.id,{tick:system.currentTick,from:a?.id,armor:gear(t),
                max:round(health?.effectiveMax),defense:effects(t),mode:human(t)?read(()=>t.getGameMode()):null});
            later();
        }catch(error){issue(error)}
    });
    // A death can precede or follow the damage callback in the same tick.
    world.afterEvents.entityDie.subscribe(e=>{
        try{
            const t=e.deadEntity,{a}=source(e.damageSource);
            if(!human(t)&&!human(a))return;
            const last=pending.get(t.id);
            if(last&&last.tick===system.currentTick&&last.cause===e.damageSource.cause&&last.actor===participant(a))last.kill=true;
            else dead.set(t.id,{tick:system.currentTick,cause:e.damageSource.cause,actor:participant(a)});
            later();
        }catch(error){issue(error)}
    });
    world.afterEvents.entityHurt.subscribe(e=>{
        try{
            if(!ready()||!(e.damage>0))return;
            const t=e.hurtEntity,ds=e.damageSource,{a,shot}=source(ds);
            if(!human(t)&&!human(a))return;
            const tick=system.currentTick,cause=ds.cause;
            const prev=snapshots.get(t.id),before=prev?.tick===tick&&prev.from===a?.id?prev:null;
            snapshots.delete(t.id);
            const owner=participant(a),victim=participant(t);
            const death=dead.get(t.id);
            const kill=death?.tick===tick&&death.cause===cause&&death.actor===owner;
            const hp=read(()=>t.getComponent('minecraft:health'));
            const shotData=shot?shots.get(shot.id):null;
            const launch=shotData&&shotData.owner===a?.id&&tick-shotData.tick<1200?shotData.weapon:null;
            const melee=cause==='entityAttack'&&!shot;
            const context=melee&&human(a)?java.describe(a,t):null;
            let weapon=melee?hand(a):launch;
            if(cause==='magic'&&t.typeId==='warland:apagavelas_prototype'&&human(a)){
                const held=hand(a);
                if(held.startsWith('warland:espada_espectral_prueba'))weapon=held;
            }
            const row={
                at:Date.now(),tick,version:'__WARLAND_BUILD__',day:read(day,0),dim:read(()=>t.dimension.id,'?'),
                actor:owner,src:a?.typeId??'',dst:t.typeId,victim,cause,
                mode:human(a)?read(()=>a.getGameMode()):null,
                targetMode:before?.mode??(human(t)?read(()=>t.getGameMode()):null),
                weapon:weapon??'',projectile:shot?.typeId??'',
                armor:before?.armor??gear(t),offense:effects(a),defense:before?.defense??effects(t),
                shield:human(t)&&read(()=>t.getComponent('minecraft:equippable').getEquipment(EquipmentSlot.Offhand)?.typeId==='minecraft:shield',false),
                distance:a?read(()=>{const x=a.location,y=t.location;return round(Math.hypot(x.x-y.x,x.y-y.y,x.z-y.z))}):null,
                damage:round(e.damage),before:null,hp:null,loss:null,max:before?.max??round(read(()=>hp.effectiveMax)),
                kill,charge:round(context?.charge),critical:context?.critical??null,sweep:context?.sweep??false
            };
            const delta=transitions.get(t.id);
            if(delta?.tick===tick&&delta.hp===round(Math.max(0,read(()=>hp.currentValue,delta.hp)))){
                attach(row,delta);
            }
            transitions.delete(t.id);
            const prior=pending.get(t.id);
            if(prior)recordCombat(prior);
            pending.set(t.id,row);
            later();
        }catch(error){issue(error)}
    });
}
