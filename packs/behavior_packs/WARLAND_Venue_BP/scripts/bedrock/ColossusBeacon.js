import {world} from '@minecraft/server';
import {COLOSSUS_TOKEN} from '../core/ColossusBeacon.js';
import {COAST} from '../core/CoastalCrab.js';
export function livePosition(t) {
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

