import test from 'node:test';
import assert from 'node:assert/strict';
import {naturalBambooChange,naturalLeafChange} from '../src/core/Vegetation.js';
import {cleanupDecision,reconcileWrite} from '../src/core/Transaction.js';
import {IDS} from '../src/config/Constants.js';
const leaf={type:'minecraft:oak_leaves',states:{persistent_bit:false,update_bit:false}};
const air={type:'minecraft:air',states:{}};
test('Hojas: solo estado update_bit; especie, persistencia, otras claves y protección permanecen estrictas',()=>{
 assert.equal(naturalLeafChange(leaf,{...leaf,states:{...leaf.states,update_bit:true}}),true);
 for(const current of [{...leaf,type:'minecraft:birch_leaves'},{...leaf,states:{...leaf.states,persistent_bit:true}},
  {...leaf,states:{...leaf.states,unknown:1}},{...leaf,protected:true},{...leaf,preserve:true},{type:'minecraft:chest',states:{}}])assert.equal(naturalLeafChange(leaf,current),false);
 assert.equal(naturalLeafChange({...leaf,type:'custom:oak_leaves'},{type:'minecraft:air',states:{}}),false);
});
test('Hojas naturales decaídas: rebase a aire antes de escribir evita restaurarlas y generar drops otra vez',()=>{
 assert.equal(naturalLeafChange(leaf,air),true);assert.equal(naturalLeafChange({...leaf,states:{...leaf.states,persistent_bit:true}},air),false);
 assert.equal(naturalLeafChange({type:'minecraft:oak_log',states:{}},air),false);
 const cell={kind:'meteor',before:leaf,after:{type:IDS.rock,states:{[IDS.slot]:1}},restoreOnCleanup:true};
 assert.equal(reconcileWrite(cell,air),'conflict','La transacción genérica sigue estricta');
 cell.before=air;assert.equal(reconcileWrite(cell,air),'write');
 assert.equal(cleanupDecision(cell,cell.after,1,true,'dry',true),'restore');assert.equal(cell.before.type,'minecraft:air');
});
test('Rollback superficial: respeta la física de hojas sin adoptar tronco/cofre/cambio de especie',()=>{
 const cell={kind:'meteor',before:leaf,after:{type:IDS.rock,states:{[IDS.slot]:1}},restoreOnCleanup:true};
 assert.equal(cleanupDecision(cell,air,1,true,'dry',true),'skip');
 assert.equal(cleanupDecision(cell,{...leaf,states:{...leaf.states,update_bit:true}},1,true,'dry',true),'skip');
 assert.equal(cleanupDecision(cell,air,1,true,'dry'),'conflict');
 assert.equal(cleanupDecision(cell,{type:'minecraft:chest',states:{}},1,true,'dry',true),'conflict');
});

test('Suelo: césped y tierra sin datos se concilian; contenedores/estados ajenos nunca',async()=>{
 const {naturalSoilChange}=await import('../src/core/Vegetation.js');
 const dirt={type:'minecraft:dirt',states:{dirt_type:'normal'}},grass={type:'minecraft:grass_block',states:{}};
 assert.equal(naturalSoilChange(dirt,grass),true);assert.equal(naturalSoilChange(grass,dirt),true);
 assert.equal(naturalSoilChange({type:'minecraft:dirt',states:{}},grass),true,'Permutación legado sin estado sigue legible');
 for(const value of [{...dirt,states:{dirt_type:'coarse'}},{type:'minecraft:barrel',states:{},protected:true},{...grass,protected:true},{...grass,preserve:true},{...grass,terrainSafety:'foreign_data'},{...grass,states:{foreign:true}},{type:'minecraft:stone',states:{}}]){
  assert.equal(naturalSoilChange(dirt,value),false);assert.equal(naturalSoilChange(value,grass),false);
 }
});

test('Bambú: solo admite hojas y edad del mismo tallo vanilla certificado',()=>{
 const before={type:'minecraft:bamboo',states:{age_bit:false,bamboo_leaf_size:'no_leaves',bamboo_stalk_thickness:'thin'},preserve:true,terrainSafety:'ordinary'};
 const grown={...before,states:{...before.states,age_bit:true,bamboo_leaf_size:'small_leaves'}};
 assert.equal(naturalBambooChange(before,grown),true);
 assert.equal(naturalBambooChange(grown,before),false);
 for(const foreign of [air,{...grown,type:'minecraft:bamboo_sapling'},{...grown,protected:true},
  {...grown,waterlogged:true},{...grown,terrainSafety:undefined},{...grown,terrainSafety:'foreign_data'},
  {...grown,states:{...grown.states,bamboo_stalk_thickness:'thick'}},{...grown,states:{...grown.states,age_bit:undefined}},
  {...grown,states:{...grown.states,bamboo_leaf_size:'custom'}},{...grown,states:{...grown.states,extra_bit:false}}]){
  assert.equal(naturalBambooChange(before,foreign),false);
 }
});
