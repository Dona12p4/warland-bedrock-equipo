import {arrange,scores} from './duel_music.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {scoreTempo,colossusScoreSound,colossusScoreTrack,scoreSpecies,scoreTiming} from '../src/core/ColossusScore.ts';

const rate=24000;
const tau=2*Math.PI;
const hz=n=>440*2**((n-69)/12);
const recipes={
  geode_colossus:[[0,.52,112,85,.34,'stone'],[.17,.55,93,54,.32,'stone']],
  astral_centipede:[[0,.19,390,210,.24,'rattle'],[.14,.16,260,125,.23,'rattle'],[.28,.33,375,140,.23,'sand']],
  coastal_crab:[[0,.42,110,176,.36,'surf'],[.18,.45,170,82,.26,'surf']],
  golden_owl:[[0,.43,410,525,.28,'air'],[.26,.47,513,312,.27,'air']],
  gorilla:[[0,.32,101,53,.42,'wood'],[.18,.42,84,48,.31,'wood']],
};

function mix(length,voices,seed){
  const frames=Math.ceil(length*rate),out=new Float32Array(frames);
  for(const [start,duration,first,last,gain,timbre] of voices){
    let noise=0;
    for(let i=0,frame=Math.round(start*rate);i<duration*rate&&frame+i<frames;i++){
      const t=i/rate,u=t/duration;
      let envelope=Math.min(1,t/.022)*(1-u)**1.55;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const raw=seed/2147483648-1;
      noise=.96*noise+.04*raw;
      const phase=tau*(first*t+(last-first)*t*u/2);
      const main=Math.sin(phase),overtone=Math.sin(phase*2.07),grain=raw-noise;
      let value;
      switch(timbre){
        case 'stone':value=.55*main+.19*Math.sin(phase*2.73)*(1-u)+.50*noise;break;
        case 'rattle':value=.32*main+.27*grain*(.65+.35*Math.sin(phase*.22));break;
        case 'sand':value=.22*grain+.75*noise;break;
        case 'surf':value=.21*main+.31*grain+.6*noise;envelope*=Math.sin(Math.PI*Math.min(1,t/.16)/2);break;
        case 'air':value=.53*main+.09*overtone+.35*noise;envelope*=Math.sin(Math.PI*Math.min(1,t/.18)/2);break;
        case 'wood':value=.63*main+.20*overtone+.36*noise;break;
        default:value=.74*main+.14*overtone+.06*Math.sin(phase*3);
      }
      out[frame+i]+=value*gain*envelope;
    }
  }
  return out;
}

function accent(kind,moment){
  const scale=moment==='entry'?1:moment==='exit'?.93:.71;
  const tune=moment==='entry'?1:moment==='exit'?.76:.91;
  const volume=moment==='ambient'?.88:1;
  return mix(scoreTiming[moment]/20,recipes[kind].map(([a,d,first,last,gain,timbre])=>
    [a*scale,d*scale,first*tune,last*tune,gain*volume,timbre]),0x4d2f8);
}

function music(track){
  const fury=track==='fury',length=scoreTiming[track]/20,beat=fury?.34:.43;
  const notes=fury?[50,57,58,53,45,53,60,57,46,53,57,52,45,52,53,50]:[50,57,53,52,46,53,57,52,45,52,53,50];
  const voices=notes.map((note,i)=>[i*beat,.63,hz(note),hz(note),fury?.14:.13,'lyre']);
  for(const [i,note] of [38,34,33,38].entries()){
    const from=i*beat*(notes.length/4);
    voices.push([from,1.15,hz(note),hz(note),.17,'lyre'],[from,.36,76,48,fury?.19:.12,'wood']);
  }
  if(fury)for(const i of [2,5,8,11,14]){
    voices.push([i*beat,.24,71,43,.14,'wood']);
  }
  const pcm=mix(length,voices,0x152fa);
  for(let i=0;i<pcm.length;i++)pcm[i]*=Math.min(1,(pcm.length-i)/(rate*.37));
  return pcm;
}

function encode(file,pcm,codec,args){
  const buffer=Buffer.alloc(pcm.length*2);
  for(let i=0;i<pcm.length;i++)buffer.writeInt16LE(Math.round(Math.max(-.94,Math.min(.94,pcm[i]))*32767),i*2);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  execFileSync('ffmpeg',['-nostdin','-v','error','-y','-f','s16le','-ar',String(rate),'-ac','1','-i','pipe:0',
    '-c:a',codec,...args,'-fflags','+bitexact','-flags:a','+bitexact','-map_metadata','-1',file],{input:buffer});
}

export function buildColossusScore(root,write){
  const resource='resource_packs/',file=resource+'sounds/sound_definitions.json';
  const definition=JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
  const store=(id,pcm,spatial)=>{
    const relative='sounds/warland_venue/'+id.replace('warland_venue.','');
    encode(path.join(root,resource,relative+'.ogg'),pcm,'libvorbis',['-q:a','3']);
    definition.sound_definitions[id]={
      category:spatial?'ambient':'music',min_distance:spatial?4:1,max_distance:spatial?42:16,
      sounds:[{name:relative,is3D:spatial}],
    };
  };
  for(const kind of Object.keys(scoreSpecies)){
    for(const moment of ['entry','ambient','exit'])store(colossusScoreSound(kind,moment),accent(kind,moment),true);
  }
  for(const [i,song] of scores.entries()){
    const {kind,bpm}=song;
    if(scoreTempo[kind]!==bpm)throw Error('Tempo mismatch '+kind);
    // The 1.5 s warning has two rising notes and a species-specific timbre.
    store('warland_venue.frenzy_'+kind,mix(1.5,[
      ...recipes[kind],[.39,.5,123,168,.28,'wood'],[.73,.72,164,237,.26,'wood'],
      [.83,.58,329,393,.12,'air'],[1.02,.48,92,53,.32,'stone']
    ],201+i),true);
    store('warland_venue.rage_'+kind,mix(1.6,song.roar,101+i),true);
    for(const track of ['alert','fury'])store(colossusScoreTrack(track,kind),arrange(song,track==='fury',rate),false);
  }
  store('warland_venue.frenzy_open',mix(1.25,[
    [0,.54,119,54,.43,'stone'],[.11,.38,760,471,.15,'rattle'],
    [.14,.82,392,392,.24,'lyre'],[.27,.95,587,587,.23,'lyre']
  ],210),true);
  for(const track of ['alert','fury'])fs.rmSync(path.join(root,resource,'sounds/warland_venue/colossus_score_'+track+'.ogg'),{force:true});
  write(file,definition);
}

export function writeColossusScorePreview(file){
  const pcm=new Float32Array(25*rate);
  function add(source,start,volume){
    const begin=Math.round(start*rate);
    for(let i=0;i<source.length&&begin+i<pcm.length;i++){
      const t=(begin+i)/rate;
      pcm[begin+i]+=source[i]*(typeof volume==='function'?volume(t):volume);
    }
  }
  // Five entrances with their ambient voice, then alert, cue priority, fury and a clean end.
  for(const [i,kind] of Object.keys(scoreSpecies).entries()){
    add(accent(kind,'entry'),.25+i*2,.72);
    add(accent(kind,'ambient'),1.65+i*2,.51);
  }
  add(music('alert'),11,.48);
  add(music('fury'),17,t=>t>=18.7&&t<19.55?.075:.48);
  add(mix(.6,[[0,.20,127,71,.44,'stone'],[.24,.32,97,45,.47,'wood']],71),18.7,.92);
  add(accent('geode_colossus','exit'),23.5,.68);
  encode(file,pcm,'libmp3lame',['-q:a','3']);
}
