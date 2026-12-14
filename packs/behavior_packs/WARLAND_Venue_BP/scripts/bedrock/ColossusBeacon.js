import {world,system} from '@minecraft/server';
import {COLOSSUS_TOKEN} from '../core/ColossusBeacon.js';
import {COAST} from '../core/CoastalCrab.js';
import {createStarTracker} from './EventStars.js';
import {eventStar} from '../core/EventStar.js';
function livePosition(t) {
    if (!t.entityId)
        return;
    try {
        const entity = world.getEntity(t.entityId);
        const type = t.kind === 'coastal_crab' ? COAST.id : 'warland_meteor:' + t.kind;
        if (!entity?.isValid || entity.dimension.id !== 'minecraft:overworld' || entity.typeId !== type ||
            entity.getDynamicProperty(COLOSSUS_TOKEN) !== t.token ||
            !((entity.getComponent('minecraft:health')?.currentValue ?? 0) > 0))
            return;
        const pos = entity.location;
        if (Number.isFinite(pos.x) && Number.isFinite(pos.y) && Number.isFinite(pos.z))
            {
                const body={gorilla:[2.05,1.6],golden_owl:[1.8,1],coastal_crab:[1,1.48],geode_colossus:[2.25,1.3],astral_centipede:[1,1.35]};
                const [h,r]=body[t.kind]??[1,.65],a=entity.getRotation().y*Math.PI/180;
                return {x:pos.x-r*Math.sin(a),y:pos.y+h,z:pos.z+r*Math.cos(a)};
            }
    }
    catch { /* Unloaded or removed between the read and the position sample. */ }
}

export function registerColossusBeacon(read,otherEvent){
    const stars=createStarTracker();
    system.runInterval(()=>{
        const t=read(),ms=Date.now(),live=t?.phase==='walk'&&!t.closing&&ms<t.due;
        const star=live?eventStar('colossus',{...t,position:livePosition(t)},ms):otherEvent?.(ms);
        if(star)stars.tick(star,world.getAllPlayers());
    },4);
}
