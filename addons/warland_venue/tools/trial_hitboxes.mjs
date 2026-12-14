import {landGrades,landGroup,landReset,landYawSteps} from '../src/core/LandHitbox.ts';
import {trialBoxes,orientedBox} from '../src/core/ColossusBody.ts';
export {trialBoxes};
// Rotate offsets, not the square world-aligned tests themselves. Pitch the
// rhino's rigid root, but only translate the articulated centipede sections.
function landTargets(entity,kind){
  const steps=landYawSteps[kind],cent=kind==='astral_centipede';
  const groups=[];
  for(let k=0;k<(cent?steps/2:steps);k++){
    const a=k*2*Math.PI/steps,dx=-Math.sin(a),dz=Math.cos(a);
    for(const [i,[front,rear]] of landGrades[kind].entries()){
      const id=landGroup(k,i);
      const hitboxes=trialBoxes[kind].map(body=>orientedBox(body,cent,dx,dz,front,rear));
      groups.push(id);
      entity.component_groups[id]={'minecraft:custom_hit_test':{hitboxes}};
      entity.events[id]={add:{component_groups:[id]}};
      entity.events[id+'_off']={remove:{component_groups:[id]}};
    }
  }
  entity.events[landReset]={remove:{component_groups:groups}};
}
export function trialTarget(path,data){
  const kind=path.match(/^behavior_packs\/entities\/(\w+)\.json$/)?.[1];
  if(!kind||!Object.hasOwn(trialBoxes,kind))return data;
  const entity=data['minecraft:entity'],id='warland_venue:duel_body';
  if(Object.hasOwn(landYawSteps,kind)){landTargets(entity,kind);return data;}
  entity.component_groups[id]={'minecraft:custom_hit_test':{hitboxes:trialBoxes[kind]}};
  entity.events[id]={add:{component_groups:[id]}};
  return data;
}
