import test from 'node:test';
import assert from 'node:assert/strict';
import {colossusImpactDamage} from '../src/core/ColossusAbilities.js';
import {HERALD_HIT,HERALD_ATTACKS,RECOVERY_TICKS,chooseHeraldAttack,heraldConnects} from '../src/core/HeraldDuel.js';

const origin={x:0,y:0,z:0},front={x:0,z:1};
const hits=(kind,x,z,y=0)=>heraldConnects(kind,origin,front,{x,y,z});

test('Heraldo distingue el flanco cercano, el tajo y la línea de la estocada',()=>{
  assert.deepEqual([chooseHeraldAttack(3,0),chooseHeraldAttack(3,1),chooseHeraldAttack(3,2)],[1,2,3]);
  assert.equal(chooseHeraldAttack(5,2),3);
  assert.ok(hits(1,0,3.8));assert.ok(!hits(1,2.1,1.5));assert.ok(hits(2,2.1,1.5));
  assert.ok(hits(3,.7,4.7));assert.ok(!hits(3,1,4.7));assert.ok(!hits(3,0,5.3));
  for(const kind of [1,2,3]){
    assert.ok(!hits(kind,0,-1));assert.ok(!hits(kind,0,1,5));
    assert.ok(HERALD_ATTACKS[kind].end-HERALD_ATTACKS[kind].contact+RECOVERY_TICKS>=50);
  }
});

test('Impacto del Heraldo conserva la inmunidad y limita el daño a vida completa',()=>{
  const impact=n=>colossusImpactDamage(n,HERALD_HIT.ceiling);
  assert.equal(impact(0),0);
  assert.ok(impact(HERALD_HIT.power)<20);
});
