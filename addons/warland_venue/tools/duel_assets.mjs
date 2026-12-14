import {applyWear,buildSpires} from './colossus_wear.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {duelProperty,roarTicks} from '../src/core/DuelPhase.ts';
import {landClips} from './land_phase_clips.mjs';
import {addFrenzySignals,frenzyClips,gestureCodes} from './frenzy_assets.mjs';
import {frenzyEffects,presentDuel} from './duel_presentation.mjs';
import {skyClips} from './sky_phase_clips.mjs';

const profiles={
 geode_colossus:['stomp',['crystal_*']],
 astral_centipede:['emboscada',['cr_*','pinza_*']],
 coastal_crab:['chorro_de_salmuera',['ojo_*','maza']],
 gorilla:['salto',['mano_*','mandibula']],
 golden_owl:['picado',['pico_movil','primarias_externas*']]
};
export function buildDuels(root,write){
 buildSpires(write);
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 for(const [kind,[attack,parts]] of Object.entries(profiles)){
   const bp='behavior_packs/entities/'+kind+'.json',behavior=read(bp);
   const props=behavior['minecraft:entity'].description.properties;
   props[duelProperty]={type:'int',range:[0,239],default:0,client_sync:true};
   if(Object.keys(props).length>32)throw Error(kind+' exceeds the property budget');
   write(bp,behavior);
   const rp='resource_packs/',client=rp+'entity/'+kind+'.entity.json',entity=read(client);
   const desc=entity['minecraft:client_entity'].description;
   const motion=rp+'animations/'+kind+'.animation.json',clips=read(motion);
   const base=clips.animations[desc.animations[attack]];
   if(!base)throw Error('Missing base clip '+attack);
   const {rage,special}=kind==='geode_colossus'||kind==='astral_centipede'?landClips(kind,base):skyClips(kind);
   if(rage.animation_length*20!==roarTicks)throw Error('Phase length mismatch');
   const ac=rp+'animation_controllers/'+kind+'.json',control=read(ac);
   const states=control.animation_controllers[desc.animations.motion??desc.animations.movement].states;
   const exits={};
   for(const edge of Object.values(states).flatMap(s=>s.transitions)){
     for(const [name,expr] of Object.entries(edge)){
       if(name in exits&&exits[name]!==expr)throw Error('Ambiguous pose '+kind+' '+name);
       exits[name]=expr;
     }
   }
   // Keep one motion controller, the original idle state and the independent
   // terrain animation from 0.1.160. Isolate new clips in their own library.
   const q="q.property('"+duelProperty+"')";
   const library={format_version:clips.format_version,animations:{}};
   const actions={duel_rage:rage,duel_special:{...special,...(base.sound_effects?{sound_effects:base.sound_effects}:{})},...frenzyClips(kind,desc)};
   const entries=Object.entries(gestureCodes).map(([key,code])=>({[key]:'v.wl_act == '+code}));
   for(const state of Object.values(states))state.transitions.unshift(...entries);
   for(const [key,clip] of Object.entries(actions)){
     const id='animation.warland_venue.'+kind+'.'+key;
     desc.animations[key]=id;
     const target=key==='duel_rage'||key==='duel_special'?clips:library;
     target.animations[id]=clip;
     states[key]={animations:[key],transitions:[
       ...entries.filter(entry=>!Object.hasOwn(entry,key)),
       ...Object.entries(exits).map(([name,expr])=>({[name]:'v.wl_act != '+gestureCodes[key]+' && ('+expr+')'}))
     ]};
   }
   // The centipede's rest clip supplies the offsets that connect the plates.
   // Tensing a mandible must not replace that track with the straight bind pose.
   states.duel_tension.animations.unshift(exits.idle?'idle':'reposo');
   states.duel_tension.blend_transition=.05;
   states.duel_warn.blend_transition=.10;
   states.duel_break.blend_transition=.12;
   write(rp+'animations/'+kind+'_frenzy.animation.json',library);
   const rc=rp+'render_controllers/'+kind+'.json',name='controller.render.warland_venue.'+kind;
   const render=desc.render_controllers[0]==='controller.render.default'?
     {format_version:'1.8.0',render_controllers:{[name]:{geometry:'Geometry.default',materials:[{'*':'Material.default'}],textures:['Texture.default']}}}:read(rc);
   const materials=render.render_controllers[name].materials;
   desc.materials.charged='entity_emissive_alpha';
   for(const part of parts){
     let binding=materials.find(item=>Object.hasOwn(item,part));
     if(!binding){binding={};materials.push(binding);}
     binding[part]='v.wl_raw > 0 ? Material.charged : ('+(binding[part]??'Material.default')+')';
   }
   desc.render_controllers=[name];
   const model=rp+'models/entity/'+kind+'.geo.json',geo=read(model);
   presentDuel(kind,{desc,geo,states,clips,render:render.render_controllers[name],q:'v.wl_raw'},write);
   frenzyEffects(kind,desc,write);
   addFrenzySignals({desc,rest:exits.idle??exits.reposo,raw:q,render:render.render_controllers[name]});
   applyWear(kind,desc,render.render_controllers[name]);
   write(model,geo);write(ac,control);write(motion,clips);
   write(rc,render);write(client,entity);
 }
}
