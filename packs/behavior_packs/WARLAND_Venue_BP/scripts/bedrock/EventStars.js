import {GameMode} from '@minecraft/server';
import {starInView} from '../core/EventStar.js';
import {hasOwnedCamera} from './Presentation.js';
import {venuePreferences} from './VenuePreferences.js';

const hidden = ['warland_lobby_gate','warland_past_film','warland_lobby_cinematic','warland_past_arrival'];
function canSee(p) {
    return p.isValid && p.dimension.id === 'minecraft:overworld' &&
        p.getGameMode() !== GameMode.Spectator && p.getComponent('minecraft:health')?.currentValue > 0 &&
        !hasOwnedCamera(p) && !hidden.some(tag => p.hasTag(tag)) &&
        !p.getDynamicProperty('warland:devour_recovery') && venuePreferences(p).beacon && venuePreferences(p).particles;
}

export function createStarTracker(){
    return {tick(star,players){
        if(!star)return 0;
        let emitted=0;
        const at=star.at;
        for(const p of players){
            try{
                if(!canSee(p))continue;
                const eye=p.getHeadLocation(),ray=starInView(eye,p.getViewDirection(),at);
                if(!ray||!p.dimension.isChunkLoaded(at))continue;
                const hit=p.dimension.getBlockFromRay(eye,ray.direction,{maxDistance:Math.max(.1,ray.distance-.5),includeLiquidBlocks:false,includePassableBlocks:false});
                if(hit)continue;
                p.spawnParticle('warland_venue:fixed_event_'+star.style,at);
                emitted++;
            }catch{ /* A viewer may disconnect or unload this chunk during the tick. */ }
        }
        return emitted;
    }};
}
