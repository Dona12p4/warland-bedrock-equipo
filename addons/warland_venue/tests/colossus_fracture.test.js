import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {ColossusCombat} from '../src/core/ColossusCombat.js';
import {fracturePath,shorterLead,alternateCounter} from '../src/core/ColossusAbilities.js';

const engine='data:text/javascript,'+encodeURIComponent(`
 export const EntityDamageCause={contact:'contact'},EquipmentSlot={Mainhand:'mainhand',Offhand:'offhand'},
 GameMode={Survival:'survival',Adventure:'adventure'};
`);
registerHooks({resolve(s,c,n){return s==='@minecraft/server'?{url:engine,shortCircuit:true}:n(s,c);}});
const {ColossusAbilities}=await import('../src/bedrock/ColossusAbilities.js');
const at=(z,x=0,y=64)=>({x,y,z});
const ground=()=>64;
const allowed=()=>true;
function scene(kind,target,phase=5){
  const combat=new ColossusCombat(true);
  combat.cue(phase,0);
  const p={id:'a',isValid:true,location:target,hits:0,getHeadLocation(){return {...this.location,y:65.62};},
    getGameMode(){return 'survival';},getComponent(){return {currentValue:20};},
    applyDamage(){this.hits++;return true;},applyKnockback(){}};
  const fx=[];
  const mob={dimension:{isChunkLoaded:()=>true,getPlayers:()=>[p],spawnParticle:(id,pos)=>fx.push([id,pos]),
    wall:false,getBlockFromRay(start,h,{maxDistance}){
      if(h.y<-.99)return {block:at(start.z,start.x,63),faceLocation:{x:0,y:1,z:0}};
      if(this.wall&&start.z<4&&start.z+h.z*maxDistance>=4)return {block:at(4),faceLocation:{x:0,y:start.y-64,z:0}};
    }}};
  const rules=new ColossusAbilities(0,0),t={dx:0,dz:1,position:at(0),kind};
  const choose=(attack,now=0,manual=false)=>rules.choose(t,mob,now,allowed,ground,attack,p.location,manual?undefined:combat);
  const render=(cast,now)=>rules.render(cast,mob,now,allowed,combat);
  return {p,mob,rules,fx,choose,render};
}
test('La fractura sigue escalones, corta en el primer vacío y respeta los 16 bloques',()=>{
  const path=fracturePath(at(0),at(12),(x,z)=>z>=6?undefined:z>=4?65:64);
  assert.deepEqual(path.at(-1),at(5,0,65));
  assert.equal(fracturePath(at(0),at(12),(x,z)=>z>=5?66:64).length,5);
  assert.equal(fracturePath(at(0),at(17),ground).length,0);
  assert.equal(fracturePath(at(0),at(16),ground).length,17);
});
test('Fractura parte de la pisada y golpea una vez al pasar. Una pared o salir de la línea evita el daño',()=>{
  for(const action of ['quieto','cubierto','esquiva']){
    const {rules,mob,p,choose,render}=scene('geode_colossus',at(9));
    const cast=choose('mortero');rules.start(cast,0);
    assert.ok(cast.fracture);render(cast,0);render(cast,24);
    mob.dimension.wall=action==='cubierto';
    if(action==='esquiva')p.location=at(9,2);
    for(let tick=26;tick<=32;tick+=2)render(cast,tick);
    assert.equal(p.hits,0);
    for(let tick=34;tick<=52;tick+=2)render(cast,tick);
    assert.equal(p.hits,action==='quieto'?1:0);
    assert.equal(choose('mortero').fracture,undefined);
  }
  assert.equal(scene('geode_colossus',at(9),4).choose('mortero').fracture,undefined);
});
test('La cola de ensayo nunca golpea un disco remoto. La emboscada sigue la cabeza y fija su salida',()=>{
  const {p,choose,rules,fx,render}=scene('astral_centipede',at(-7.6));
  const cast=choose('latigazo');assert.equal(cast.kind,'emboscada');assert.equal(cast.tail,undefined);
  rules.start(cast,0);
  p.location=at(-7.6,4);
  for(let tick=0;tick<=32;tick+=2)render(cast,tick);
  assert.ok(fx.filter(([id])=>id.endsWith('emboscada_aviso')).length>=15);
  assert.equal(p.hits,0);assert.equal(cast.target.z,-7.6);
  assert.equal(scene('astral_centipede',at(-7.6),3).choose('latigazo'),undefined);
});
test('La memoria solo cambia al iniciar. Ensayo manual, fin de ventana y fase I conservan el ataque pedido',()=>{
  const {choose,rules,mob}=scene('astral_centipede',at(5));
  const first=choose('latigazo');
  assert.equal(choose('latigazo').kind,'latigazo');
  rules.start(first,0);
  const alt=choose('latigazo',84);
  assert.equal(alt.kind,'emboscada');assert.equal(alt.backup.kind,'latigazo');
  assert.equal(choose('latigazo',84,true).kind,'latigazo');
  mob.dimension.wall=true;
  assert.equal(choose('latigazo',84).kind,'latigazo');
  mob.dimension.wall=false;
  assert.equal(choose('latigazo',241).kind,'latigazo');
  const early=scene('astral_centipede',at(5),3);
  early.rules.start(early.choose('latigazo'),0);
  assert.equal(early.choose('latigazo',84).kind,'latigazo');
});
test('Geoda separa fractura del mortero y alterna a desplome únicamente en su flanco',()=>{
  const {choose,rules,p}=scene('geode_colossus',at(1,2));
  const fracture=choose('mortero');rules.start(fracture,0);
  assert.ok(fracture.fracture);
  const shell=choose('mortero',84);rules.start(shell,84);
  assert.equal(shell.kind,'mortero');assert.equal(shell.fracture,undefined);
  assert.equal(choose('mortero',155).kind,'desplome');
  p.location=at(12);assert.equal(choose('mortero',155).kind,'mortero');
});
test('En largo alcance no se alarga el latigazo y la corrección de predicción es de como máximo 1,25 bloques',()=>{
  assert.equal(alternateCounter('emboscada',at(0),{dx:0,dz:1},at(6)),undefined);
  assert.deepEqual(shorterLead(at(10),at(0)),at(8.75));
  assert.deepEqual(shorterLead(at(4),at(0)),at(3));
});
test('Fractura · una consulta para cuatro centros sin perder un contacto en el extremo',()=>{
  const {p,mob,choose,render}=scene('geode_colossus',at(9));
  const cast=choose('mortero');
  let queries=0;
  mob.dimension.getPlayers=({location,maxDistance})=>{
    queries++;
    return Math.hypot(p.location.z-location.z,p.location.y-location.y)<=maxDistance?[p]:[];
  };
  p.location=at(4.25,0,65.7);
  render(cast,29);
  assert.equal(queries,1);
  assert.equal(p.hits,1);
  render(cast,31);
  assert.equal(queries,2);
  assert.equal(p.hits,1);
});
