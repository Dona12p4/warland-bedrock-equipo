import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import test from 'node:test';

const mock='data:text/javascript,'+encodeURIComponent(`
  export class ItemStack {
    constructor(typeId,amount){Object.assign(this,{typeId,amount});}
  }
`);
registerHooks({resolve(spec,ctx,next){
  return spec==='@minecraft/server'?{url:mock,shortCircuit:true}:next(spec,ctx);
}});

const {bindTrophyDelivery,claimTrophy,hasPendingTrophy}=await import('../src/bedrock/ColossusTrophies.js');
const {recordColossusCompletion,recordColossusObservation,readBestiaryProgress}=await import('../src/bedrock/BestiaryProgress.js');
const owl='golden_owl',crab='coastal_crab';
const progressKey='warland_venue:bestiary_progress';
const claimKey=kind=>'warland_venue:trophy_claim_'+kind;
const typeId=kind=>'warland_venue:trophy_'+kind;

function player(slots=[undefined],props=new Map()){
  const p={slots,props,isValid:true,messages:[],writes:[],inventoryReads:0,insertions:0};
  p.getDynamicProperty=key=>props.get(key);
  p.setDynamicProperty=(key,value)=>{
    p.writes.push([key,value]);
    if(value===undefined)props.delete(key);
    else props.set(key,value);
  };
  const container={size:slots.length,getItem:slot=>slots[slot],setItem(slot,item){
    p.insertions++;
    slots[slot]=item;
  }};
  p.container=container;
  p.getComponent=id=>{
    assert.equal(id,'minecraft:inventory');
    p.inventoryReads++;
    return {container};
  };
  p.sendMessage=message=>p.messages.push(message);
  return p;
}

function completed(p,kind=owl,encounter='120-32'){
  assert.equal(recordColossusCompletion(p,kind,encounter),true);
  return p;
}

test('Inventario lleno conserva el reclamo y permite entregar tras liberar una casilla',()=>{
  bindTrophyDelivery(()=>true);
  const sword={typeId:'minecraft:iron_sword',amount:1};
  const stone={typeId:'minecraft:stone',amount:64};
  const p=completed(player([sword,stone]));
  const progress=p.props.get(progressKey),before=p.writes.length;
  claimTrophy(p,owl);
  assert.deepEqual(p.slots,[sword,stone]);
  assert.equal(p.insertions,0);
  assert.equal(p.writes.length,before);
  assert.equal(p.props.get(progressKey),progress);
  assert.equal(hasPendingTrophy(p,owl),true);
  assert.match(p.messages.at(-1),/libera una casilla/i);

  p.slots[1]=undefined;
  claimTrophy(p,owl);
  assert.equal(p.slots[0],sword);
  assert.equal(p.slots[1].typeId,typeId(owl));
  assert.equal(p.slots[1].amount,1);
  assert.equal(p.insertions,1);
  assert.equal(p.props.get(progressKey),progress);
  assert.equal(hasPendingTrophy(p,owl),false);
});

test('El reclamo es independiente por especie y permanece consumido al reconectar',()=>{
  bindTrophyDelivery(()=>true);
  const p=completed(completed(player([undefined,undefined,undefined])),crab);
  const setItem=p.container.setItem;
  p.container.setItem=(slot,item)=>{
    assert.equal(hasPendingTrophy(p,owl),false);
    claimTrophy(p,owl);
    setItem(slot,item);
  };
  claimTrophy(p,owl);
  p.container.setItem=setItem;
  assert.equal(hasPendingTrophy(p,crab),true);
  claimTrophy(p,crab);
  const reconnected=player(p.slots,p.props);
  completed(reconnected,owl,'144-94');
  claimTrophy(reconnected,owl);
  claimTrophy(reconnected,crab);
  assert.deepEqual(reconnected.slots.map(item=>item?.typeId),[typeId(owl),typeId(crab),undefined]);
  assert.equal(p.insertions,2);
  assert.equal(reconnected.insertions,0);
  assert.equal(reconnected.props.get(claimKey(owl)),true);
  assert.equal(reconnected.props.get(claimKey(crab)),true);
});

test('Dos finalistas cobran por separado y un observador no hereda el reclamo',()=>{
  bindTrophyDelivery(()=>true);
  const first=completed(player()),second=completed(player()),observer=player();
  recordColossusObservation(observer,owl,'120-32',true);
  assert.equal(recordColossusCompletion(first,owl,'120-32'),false);
  claimTrophy(first,owl);
  claimTrophy(observer,owl);
  assert.equal(hasPendingTrophy(second,owl),true);
  assert.equal(observer.inventoryReads,0);
  assert.equal(observer.props.has(claimKey(owl)),false);
  claimTrophy(second,owl);
  assert.equal(first.insertions,1);
  assert.equal(second.insertions,1);
  assert.equal(first.slots[0].typeId,typeId(owl));
  assert.equal(second.slots[0].typeId,typeId(owl));
});

test('La guarda de operaciones impide tocar inventario o consumir el reclamo',()=>{
  const first=completed(player()),blocked=completed(player());
  let checked=0;
  bindTrophyDelivery(p=>{checked++;return p===first;});
  claimTrophy(blocked,owl);
  assert.match(blocked.messages.at(-1),/operación de inventario/i);
  assert.equal(blocked.inventoryReads,0);
  assert.equal(blocked.props.has(claimKey(owl)),false);
  assert.equal(hasPendingTrophy(blocked,owl),true);
  claimTrophy(first,'constructor');
  assert.equal(first.inventoryReads,0);
  first.isValid=false;
  claimTrophy(first,owl);
  assert.equal(first.inventoryReads,0);
  assert.equal(checked,1);
  first.isValid=true;
  claimTrophy(first,owl);
  assert.equal(first.insertions,1);
  assert.equal(checked,2);
});

for(const written of [false,true]){
  test(`Fallo ambiguo de inventario ${written?'tras colocar':'sin colocar'} conserva la reserva y no reentrega`,t=>{
    bindTrophyDelivery(()=>true);
    const warning=t.mock.method(console,'warn',()=>{});
    const p=completed(player([undefined,undefined]));
    const setItem=p.container.setItem;
    p.container.setItem=(slot,item)=>{
      if(written)setItem(slot,item);
      throw Error('Fallo de inventario simulado');
    };
    claimTrophy(p,owl);
    assert.equal(p.props.get(claimKey(owl)),'reserved:0');
    assert.match(p.messages.at(-1),/pendiente de revisión/i);
    assert.equal(warning.mock.callCount(),1);
    const reconnected=player(p.slots,p.props);
    claimTrophy(reconnected,owl);
    assert.equal(reconnected.inventoryReads,0);
    assert.equal(reconnected.insertions,0);
    assert.equal(reconnected.slots.filter(item=>item?.typeId===typeId(owl)).length,Number(written));
  });
}

test('Bestiario confirma una escritura que devolvió error después de persistir',()=>{
  bindTrophyDelivery(()=>true);
  const p=player();
  const write=p.setDynamicProperty;
  p.setDynamicProperty=(key,value)=>{
    write(key,value);
    if(key===progressKey)throw Error('Confirmación de persistencia interrumpida');
  };
  completed(p);
  assert.equal(recordColossusCompletion(p,owl,'120-32'),false);
  assert.equal(readBestiaryProgress(p).species[owl].completed,1);
  claimTrophy(p,owl);
  assert.equal(p.insertions,1);
});

const {markFinalist,recoverFinalist,settleEncounter}=await import('../src/bedrock/ColossusResults.js');
test('Trofeos · el cierre natural sin conexión se recupera una sola vez al volver',()=>{
  const store=player(),p=player(),result={kind:owl,token:'encounter-owl'};
  markFinalist(store,p,result.token);
  recoverFinalist(store,p);
  assert.equal(p.props.has(progressKey),false);
  settleEncounter(store,result,()=>[]);
  const back=player([],p.props);
  recoverFinalist(store,back);
  recoverFinalist(store,back);
  settleEncounter(store,result,()=>[back]);
  assert.equal(readBestiaryProgress(back).species[owl].completed,1);
  assert.equal(hasPendingTrophy(back,owl),true);
  assert.equal(back.messages.length,1);
});
test('Trofeos · cancelar o cerrar otra especie no premia, historial acotado',()=>{
  const store=player(),p=player();
  markFinalist(store,p,'cancelled');
  for(let i=0;i<70;i++)settleEncounter(store,{kind:crab,token:'ok-'+i},()=>[p]);
  recoverFinalist(store,p);
  assert.equal(p.props.has(progressKey),false);
  assert.equal(JSON.parse(store.props.get('warland_venue:colossus_settled')).length,64);
  markFinalist(store,p,'fresh');
  settleEncounter(store,{kind:crab,token:'fresh'},()=>[p]);
  assert.equal(hasPendingTrophy(p,crab),true);
  assert.equal(hasPendingTrophy(p,owl),false);
});
test('Trofeos · el historial y el progreso corruptos nunca se sustituyen por datos vacíos',()=>{
  const store=player(),p=player();
  markFinalist(store,p,'ok');
  p.props.set(progressKey,'malformed');
  store.props.set('warland_venue:colossus_settled','broken');
  settleEncounter(store,{kind:owl,token:'ok'},()=>[p]);
  assert.equal(p.props.get(progressKey),'malformed');
  assert.equal(store.props.get('warland_venue:colossus_settled'),'broken');
  assert.throws(()=>recordColossusCompletion(p,owl,'ok'));
  assert.equal(p.props.get('warland_venue:colossus_finalist'),'ok');
});
test('Trofeos · sin confirmar reserva o recibo nunca se anuncia éxito ni se duplica',()=>{
  bindTrophyDelivery(()=>true);
  for(const point of ['reserve','receipt']){
    const p=player();
    recordColossusCompletion(p,owl,'owl-1');
    const set=p.setDynamicProperty;
    p.setDynamicProperty=(key,value)=>{
      if(key===claimKey(owl)&&value===true&&point==='receipt')return;
      set(key,value);
      if(key===claimKey(owl)&&point==='reserve')throw Error('reserva interrumpida');
    };
    claimTrophy(p,owl);
    claimTrophy(p,owl);
    assert.equal(p.insertions,point==='reserve'?0:1);
    assert.deepEqual(p.messages,['[Venue] Entrega pendiente de revisión. Avisa a un operador.']);
  }
});
