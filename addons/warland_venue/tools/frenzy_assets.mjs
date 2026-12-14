import fs from 'node:fs';
import path from 'node:path';

// Times in ticks. Both hands are physical anchors, including on the forelegs.
const anchors={
 geode_colossus:['crest','front','rear'],
 astral_centipede:['neck','ridge','tail'],
 coastal_crab:['left','right','mouth'],
 golden_owl:['left','right','left'],
 gorilla:['left','right','left']
};
const clipsFolder=path.resolve(import.meta.dirname,'../../models_src/colosos/frenesi_01');
export function frenzyClips(kind,desc){
 const source=JSON.parse(fs.readFileSync(path.join(clipsFolder,kind+'.animation.json'),'utf8')).animations;
 const clips={};
 const [first,second,third]=anchors[kind];
 for(const [key,ticks,pulses] of [
   ['duel_warn',30,[[3,first],[6,second],[12,third],[18,second],[23,first],[25,second]]],
   ['duel_break',60,[[3,first],[5,second],[11,third],[18,first],[25,second],[32,third],[39,first],[46,second],[53,first]]],
   ['duel_tension',12,[[1,first],[7,second]]]
 ]){
   const id='animation.warland_venue.'+kind+'.'+key;
   const clip=source[id];
   if(!clip||clip.animation_length*20!==ticks)throw Error('Bad clip length '+id);
   // Blockbench exports constants as strings. Keep all numeric tracks as
   // numbers so the client has no new keyframe expressions to compile.
   for(const channels of Object.values(clip.bones)){
     for(const track of Object.values(channels))for(const values of Object.values(track)){
       for(let i=0;i<values.length;i++){
         const numeric=Number(values[i]);
         if(!Number.isFinite(numeric))throw Error('Non-numeric keyframe '+id);
         values[i]=numeric;
       }
     }
   }
   const effect=key==='duel_break'?'frenzy_open':'frenzy_heat';
   clip.particle_effects=Object.fromEntries(pulses.map(([at,point])=>[(at/20).toFixed(2),{
     effect,locator:'duel_'+point,bind_to_actor:false
   }]));
   if(key!=='duel_tension'){
     (desc.sound_effects??={})[key]='warland_venue.frenzy_'+(key==='duel_warn'?kind:'open');
     clip.sound_effects={'0.05':{effect:key}};
   }
   clips[key]=clip;
 }
 return clips;
}

// One state selector per frame, no nested q.property calls in transitions.
// Values 0..3 continue to select the 0.1.160 animations. A pressure pulse
// has a body pose only at rest, never during a committed animation.
export const gestureCodes={duel_rage:1,duel_special:3,duel_tension:6,duel_warn:8,duel_break:16};

export function addFrenzySignals({desc,rest,raw,render}){
 if(!rest)throw Error('Missing idle pose');
 desc.scripts.initialize.push('v.wl_timer = 0;','v.wl_act = 0;','v.wl_red = 0;','v.wl_raw = 0;','v.wl_skin = 0;','v.wl_wear = 0;');
 const pre=desc.scripts.pre_animation??=[];
 pre.push(
   'v.wl_bank = '+raw+';',
   'v.wl_rare = v.wl_bank >= 120;',
   'v.wl_bank = v.wl_rare ? v.wl_bank - 120 : v.wl_bank;',
   'v.wl_wear = v.wl_bank >= 80 ? 2 : (v.wl_bank >= 40 ? 1 : 0);',
   'v.wl_raw = v.wl_bank - 40 * v.wl_wear;',
   'v.wl_phase = v.wl_raw >= 20 ? v.wl_raw - 20 : v.wl_raw;',
   'v.wl_red = v.wl_raw >= 28 && v.wl_raw < 36;',
   'v.wl_skin = v.wl_wear * 2 + v.wl_red + 6 * v.wl_rare;',
   'v.wl_hit = v.wl_phase >= 4 && v.wl_phase < 8;',
   'v.wl_act = (v.wl_phase == 1 || v.wl_phase == 5) ? 1 : 0;',
   'v.wl_act = (v.wl_phase == 3 || v.wl_phase == 7 || v.wl_phase == 15) ? 3 : v.wl_act;',
   'v.wl_act = ((v.wl_phase == 4 || v.wl_phase == 6) && ('+rest+')) ? 6 : v.wl_act;',
   'v.wl_act = (v.wl_phase >= 8 && v.wl_phase < 12) ? 8 : v.wl_act;',
   'v.wl_act = v.wl_phase >= 16 ? 16 : v.wl_act;',
   'v.wl_hot = v.wl_hit || v.wl_act == 8;',
   'v.wl_timer = v.wl_hot ? v.wl_timer + q.delta_time : 0;',
   'v.wl_beat = math.sin(360 * math.clamp(v.wl_timer / 0.6, 0, 1));',
   'v.wl_blink = v.wl_hit ? 0.22 * v.wl_beat * v.wl_beat : 0;',
   'v.wl_blink = v.wl_act == 8 ? 0.19 : v.wl_blink;',
   'v.wl_blink = v.wl_act == 16 ? 0.19 : v.wl_blink;',
   'v.wl_roar = math.clamp((q.life_time - v.duel_start) / 1.6, 0, 1);',
   'v.wl_blink = v.wl_phase == 1 ? 0.19 * math.sin(180 * v.wl_roar) : v.wl_blink;',
 );
 const tint=render.overlay_color;
 for(const [i,channel] of ['r','g','b'].entries()){
   const base=tint[channel];
   tint[channel]='v.wl_act == 16 ? '+[.27,1,.45][i]+' : (v.wl_hot ? '+[1,.38,.11][i]+' : '+base+')';
 }
 tint.a='v.wl_blink > 0 ? v.wl_blink : this';
}
