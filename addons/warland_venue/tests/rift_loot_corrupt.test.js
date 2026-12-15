import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import test from 'node:test';

const engine='data:text/javascript,'+encodeURIComponent(`
  export class ItemStack{constructor(type,quantity){this.typeId=type;this.amount=quantity;}}
  export const EnchantmentTypes={get(){return undefined;}},ItemLockMode={none:'none',slot:'slot',inventory:'inventory'};
`);
registerHooks({resolve(name,context,next){return name==='@minecraft/server'?{url:engine,shortCircuit:true}:next(name,context);}});
const {recoverPendingRiftLoot,hasRiftLootTransaction,inspectRiftLoot}=await import('../src/bedrock/RiftLoot.js');
const player=()=>{const props=new Map(),writes=[];return {props,writes,
  getDynamicProperty:k=>props.get(k),setDynamicProperty(k,v){writes.push(k);v===undefined?props.delete(k):props.set(k,v);}};};

test('Botín de grieta corrupto: bloqueo conservador, un solo aviso y sin escrituras ni borrado',()=>{
  const warn=console.warn,logs=[];console.warn=m=>logs.push(m);
  try{
    const p=player(),key='warland_venue:rift_loot_pending',bad='{corrupto';p.props.set(key,bad);
    for(let i=0;i<3;i++){
      assert.equal(hasRiftLootTransaction(p),true);
      assert.equal(recoverPendingRiftLoot(p).status,'retry');
      assert.equal(inspectRiftLoot(p,'ev1').status,'retry');
    }
    assert.equal(p.props.get(key),bad);assert.deepEqual(p.writes,[]);
    assert.equal(logs.length,1);assert.match(logs[0],/Estado no legible; se conserva sin cambios/);
  }finally{console.warn=warn;}
});
