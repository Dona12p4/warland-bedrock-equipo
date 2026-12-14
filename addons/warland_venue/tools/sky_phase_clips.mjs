// Pose keys use the same 20 Hz clock as the encounter. Only the server moves
// the root. Preserving that split also keeps the crab's terrain layer additive.
function timeline(ticks){
  const bones={};
  function track(name,values,channel='rotation'){
    if(values.length!==ticks.length)throw Error('Incomplete phase track '+name);
    (bones[name]??={})[channel]=Object.fromEntries(ticks.map((t,i)=>[
      t/20,typeof values[i]==='number'?[values[i],0,0]:values[i]
    ]));
  }
  return {track,clip:{animation_length:ticks.at(-1)/20,loop:'hold_on_last_frame',bones}};
}
const sides=[['izq',1],['der',-1]];

function gorilla(rage){
  const {track,clip}=timeline(rage?[0,5,9,13,17,21,25,29,32]:[0,8,15,21,27,31,34,37,46,53,60]);
  if(rage){
    // Wind up, beat the chest on alternate sides, then roar.
    track('torax',[0,4,[-9,-5,0],[-7,5,0],[-10,-5,0],-13,-10,-3,0]);
    track('cabeza',[0,-3,-6,3,-6,-13,-7,2,0]);
    track('mandibula',[0,2,5,3,8,19,14,4,0]);
    for(const [side,s] of sides){
      const hit=s>0?[0,0,1,0,1,0,0,0,0]:[0,0,0,1,0,0,0,0,0];
      track('brazo_'+side,[0,-35,-72,-72,-72,-81,-54,-18,0].map((x,i)=>
        [x+hit[i]*16,hit[i]*s*19,s*(hit[i]?7:x*.37)]));
      track('codo_'+side,[0,-12,-48,-48,-48,-29,-14,-5,0].map((x,i)=>[x,hit[i]*s*26,0]));
      track('mano_'+side,[0,5,13,13,13,9,6,1,0]);
    }
  }else{
    // Weight on the knuckles, fists spread overhead, both hands plant at 34.
    track('torax',[0,3,6,-6,-9,-4,6,4,2,-2,0]);
    track('cabeza',[0,-2,-4,7,12,8,-4,-3,-1,1,0]);
    track('mandibula',[0,3,7,15,19,14,3,6,4,1,0]);
    for(const [side,s] of sides){
      track('brazo_'+side,[0,-14,-35,-122,-157,-112,-12,-8,-23,-11,0].map((x,i)=>
        [x,0,s*[0,-4,-9,-25,-14,-8,-3,-4,-5,-3,0][i]]));
      track('codo_'+side,[0,-5,-16,-22,-18,-10,-6,-7,-6,-2,0]);
      track('mano_'+side,[0,2,7,13,9,6,3,3,2,1,0]);
      track('muslo_'+side,[0,-7,-14,-29,-35,-28,-15,-12,-5,-1,0]);
      track('rodilla_'+side,[0,10,20,42,50,40,22,17,7,2,0]);
      track('pie_'+side,[0,-3,-6,-13,-15,-12,-7,-5,-2,-1,0]);
    }
  }
  return clip;
}

function crab(rage){
  const {track,clip}=timeline(rage?[0,5,10,14,18,22,27,32]:[0,10,21,30,34,39,45,50,55,62,72,80]);
  const brace=rage?[0,-2,8,6,10,8,3,0]:[0,-1,8,12,2,-2,0,-3,-2,1,1,0];
  track('torax',brace.map(x=>-x));
  // Lift the claws, snap the larger pincer twice, or spread both to release the tide.
  const open=rage?[0,4,16,-18,14,-21,4,0]:[0,3,11,17,-14,-18,-12,-17,-14,-5,1,0];
  track('dedo_maza',open.map(y=>[0,y,0]));
  for(const [side,s] of sides){
    const lift=rage?[0,1,-21,-12,-23,-14,-6,0]:[0,1,-7,-15,-2,1,-1,2,1,0,-2,0];
    const spread=rage?[0,3,-26,-9,-24,-7,-11,0]:[0,-6,8,13,-27,-30,-27,-29,-24,-16,-3,0];
    track(s>0?'brazo_maza':'brazo_garfio',lift.map((x,i)=>[x,s*spread[i],s*brace[i]*.4]));
    track('palpo_'+side,open.map(v=>[0,0,-s*v]));
    track('ojo_'+side,brace.map(v=>[0,s*v*.6,0]));
    for(let i=0;i<4;i++){
      // Front legs brace harder. Counter the thorax pitch at the hind pair.
      const factor=[2,1.25,.5,-.35][i];
      track('coxa_'+side+'_'+i,brace.map(v=>[0,0,s*v*factor]));
      track('tibia_'+side+'_'+i,brace.map(v=>[0,0,-s*v*factor*1.42]));
    }
  }
  return clip;
}

function owl(rage){
  const {track,clip}=timeline(rage?[0,5,10,14,19,23,28,32]:[0,9,18,25,30,34,38,40,42,47,56,65,74]);
  // Fold into a steep descent, fan out before touchdown. At 42 the talons
  // match the existing presa overlay's first frame if the grab succeeds.
  track('tronco',rage?[0,6,12,8,15,8,3,0]:[24,27,16,34,108,131,114,78,24,14,10,4,0]);
  track('cabeza',rage?[0,3,-16,-7,-21,-12,-2,0]:[-18,-22,-10,-7,-3,-1,-5,-19,-8,-10,-4,-1,0]);
  track('pico_movil',rage?[0,-2,-8,-12,-16,-8,-3,0]:[0,0,-8,-5,-2,-1,-6,-12,0,0,0,0,0]);
  track('cola',rage?[0,4,-8,-3,-12,-4,1,0]:[-13,-16,-8,-4,2,6,1,-12,0,19,12,-3,0]);
  const fan=rage?[0,-2,-11,-7,-12,-6,-2,0]:[-4,-5,-8,-3,2,4,2,-7,0,-12,-8,-4,0];
  const spread=rage?[0,17,86,52,109,61,14,0]:[82,68,114,61,15,5,24,47,93,115,75,24,0];
  const pitch=rage?[0,-8,-33,-17,-38,-19,-4,0]:[-37,-30,-31,-13,-7,-4,-14,-31,-54,-50,-30,-9,0];
  const sweep=rage?[0,-7,-21,-14,-25,-12,-3,0]:[-21,-18,-26,-6,16,24,15,1,-30,-31,-19,-8,0];
  const fold=rage?[0,0,18,7,27,8,-3,0]:[17,6,24,12,-8,-10,-6,4,24,30,8,-3,0];
  const flex=rage?[0,-3,-5,6,-5,6,3,0]:[0,2,-5,4,3,0,-3,-4,0,-3,6,3,0];
  for(const s of [-1,1]){
    const suffix=s<0?'_neg_1':'1';
    for(const i of [1,2])track('timon'+(s<0?'_neg_':'')+i,fan.map(y=>[0,s*i*y,0]));
    track('hombro'+suffix,spread.map((z,i)=>[pitch[i],s*sweep[i],s*z]));
    track('muneca'+suffix,fold.map((z,i)=>[pitch[i]/9,s*sweep[i]*.9,s*z]));
    track('codo'+suffix,fold.map(z=>[0,-s*z*.26,s*z*.33]));
    for(const [bone,k] of [['metacarpo',.32],['abanico',.48],['primarias_internas',.63],['primarias_externas',1]]){
      track(bone+suffix,flex.map(z=>[-z*k*.3,-s*z*k*.42,s*z*k]));
    }
    if(!rage){
      track('pata'+suffix,[39,34,24,40,63,71,58,21,-23,-8,-4,0,0].map(x=>[x,0,s*Math.max(0,x)*.07]));
      track('pata'+suffix,[0,-2,0,0,0,0,-1,-3,-4,-2,-1,0,0].map(z=>[0,0,z]),'position');
    }
  }
  return clip;
}

export function skyClips(kind){
  const make={gorilla,coastal_crab:crab,golden_owl:owl}[kind];
  if(!make)throw Error('Unknown sky phase creature '+kind);
  return {rage:make(true),special:make(false)};
}
