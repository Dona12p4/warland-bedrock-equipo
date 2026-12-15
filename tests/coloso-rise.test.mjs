import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync('packs/behavior_packs/WARLAND_BP/scripts/past-coloso-rise.js','utf8');
const {createColosoRise,withinRiseRange}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const player=(x,y=62,z=-782,dimension='warland:past')=>({location:{x,y,z},dimension:{id:dimension}});
const entity=id=>({id,isValid:true,location:{x:275,y:62,z:-782},dimension:{id:'warland:past'},properties:{},setProperty(k,v){this.properties[k]=v;}});
const a=entity('one'),run=createColosoRise();
assert.equal(withinRiseRange(player(325),a),false);
assert.equal(withinRiseRange(player(325.001),a),false);
assert.equal(withinRiseRange(player(310),a),true);
assert.equal(withinRiseRange(player(310.001),a),false);
assert.equal(withinRiseRange(player(275,97),a),true);
assert.equal(withinRiseRange(player(275,97.001),a),false);
assert.equal(withinRiseRange(player(275,112),a),false);
assert.equal(withinRiseRange(player(275,112.001),a),false);
assert.equal(withinRiseRange(player(275,62,-782,'overworld'),a),false);
assert.equal(run.update(a,[player(326)],101),false);
assert.equal(run.debug().state,1);
assert.equal(run.update(a,[player(325),player(310.01)],104),false);
assert.equal(run.debug().state,1);
assert.equal(run.update(a,[player(310)],106),false);
assert.deepEqual(run.debug(),{id:'one',start:106,state:2});
run.update(a,[],166); // It must finish even if the triggering player walks away.
assert.equal(a.properties['warland:rest_time'],3);
run.update(a,[player(280),player(300)],181);
assert.equal(run.debug().start,106); // Second player cannot restart it.
assert.equal(run.update(a,[],289),false);
assert.equal(run.update(a,[],290),true);
assert.equal(a.properties['warland:rest_time'],9.2);
assert.equal(a.properties['warland:rest_state'],3);
for(let tick=295;tick<2000;tick+=5)assert.equal(run.update(a,[player(275)],tick),true);
const b=entity('replacement');
assert.equal(run.update(b,[player(330)],2001),false);
assert.equal(run.debug().state,1);
assert.equal(run.debug().start,null);
run.update({...b,isValid:false},[],2010);assert.equal(run.debug().id,null);
// The update intentionally has no access to player controls, camera or TP.
assert.doesNotMatch(source,/\.teleport\(|\.camera\.|inputPermissions|runCommand|playAnimation/);
console.log('Coloso rise: boundary, shared lifecycle, replacement and camera independence pass');
