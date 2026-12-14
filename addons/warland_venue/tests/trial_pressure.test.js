import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ColossusCombat} from '../src/core/ColossusCombat.js';

test('Fase II · resistencia solo en ensayo, fuera de la ventana verde',()=>{
  for(const duel of [true,false]){
    const c=new ColossusCombat(duel);
    c.cue(4,0);assert.equal(c.incomingDamage('p',20,0),20);
    c.cue(5,2);assert.equal(c.incomingDamage('p',20,3),duel?11:20);
    c.openRecovery(50,32);assert.equal(c.incomingDamage('p',20,69),duel?25:20);
    assert.equal(c.incomingDamage('p',20,70),duel?11:20);
  }
});
test('Fase II · rota entre amenazas válidas a distancia similar, sin cambiar el clásico',()=>{
  for(const trial of [true,false]){
    const c=new ColossusCombat(trial);
    c.cue(5,5);c.focus('A');
    assert.equal(c.targetCost('A',4)>c.targetCost('B',9),trial);
    assert.ok(c.targetCost('A',4)<c.targetCost('B',100));
  }
});
test('Las señales nunca programan daño ni círculos autónomos',()=>{
  const source=readFileSync('src/bedrock/TrialSignals.ts','utf8');
  assert.doesNotMatch(source,/dealColossusContact|applyDamage|TrialPressure|coloso_marca|runTimeout/);
});
test('Los perfiles de golpe de ensayo no reemplazan la colisión del recorrido clásico',()=>{
  for(const id of ['geode_colossus','astral_centipede','coastal_crab','gorilla','golden_owl']){
    const e=JSON.parse(readFileSync('behavior_packs/entities/'+id+'.json','utf8'))['minecraft:entity'];
    for(const name of id==='golden_owl'?['owl_air','owl_perched','owl_talons']:['duel_body']){
      const k='warland_venue:'+name;
      assert.ok(e.events[k].add.component_groups.includes(k));
      assert.ok(!e.events['warland_venue:short'].add.component_groups.includes(k));
      const boxes=e.component_groups[k]['minecraft:custom_hit_test'].hitboxes;
      assert.ok(boxes.length>=3&&boxes.every(b=>b.pivot.every(Number.isFinite)&&b.width>0&&b.height>0));
    }
  }
});
