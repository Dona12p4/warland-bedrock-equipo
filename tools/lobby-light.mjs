// Refresh the daily and weekly lobby beams. Gate sprites and the arrival reel
// share the source texture, so the colour belongs in the particle material.
import fs from 'node:fs';
import {lightTints} from '../packs/behavior_packs/WARLAND_Lobby_BP/scripts/lobby-timeline-policy.js';
const file=id=>new URL('../packs/resource_packs/WARLAND_Lobby_RP/particles/'+id+'.json',import.meta.url);
const template=id=>JSON.parse(fs.readFileSync(file(id),'utf8'));
const save=(obj,id)=>{
 obj.particle_effect.description.identifier='warland:'+id;
 fs.writeFileSync(file(id),JSON.stringify(obj)+'\n');
};
// The emitter fires once per second. Retire its tail before the first dip.
const age='variable.particle_age';
const fade='math.min(1,'+age+'/0.20)*math.min(1,(variable.particle_lifetime-'+age+')/0.25)';
function beam(id,color,alpha){
 const obj=template(id),c=obj.particle_effect.components;
 c['minecraft:particle_lifetime_expression'].max_lifetime=1.45;
 c['minecraft:particle_appearance_tinting'].color=[...color,'('+fade+')*'+alpha];
 return obj;
}
for(const [i,color] of lightTints.entries()){
 for(const [id,alpha] of [['lobby_light',.89],['lobby_light_inner',.22]]){
  save(beam(id,color,alpha),id+'_d'+(i+1));
 }
 if(i>=7)continue;
 const born=template('lobby_birth'),t=born.particle_effect.components['minecraft:particle_appearance_tinting'];
 t.color=[...color,'('+t.color[3]+')*1'];
 save(born,'lobby_birth_d'+(i+1));
}
// Per-particle time includes the emission offset. Consecutive emitters and
// overlapping tails evaluate the very same two dips and the same eased fade.
const time='(variable.lobby_time+'+age+')';
const dip=(center,width)=>'math.max(0,1-math.abs('+time+'-'+center+')/'+width+')';
const shimmer='(1-0.38*'+dip(.50,.18)+'-0.62*'+dip(1,.21)+')';
const f='math.clamp(('+time+'-1.5)/1.5,0,1)';
const ease='('+f+'*'+f+'*(3-2*'+f+'))';
const rgb=['r','g','b'].map(k=>shimmer+'*math.lerp(variable.lobby_before_'+k+',variable.lobby_after_'+k+','+ease+')');
save(beam('lobby_light',rgb,'variable.lobby_alpha'),'lobby_light_shift');
