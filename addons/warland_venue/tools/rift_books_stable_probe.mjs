// Run only in a disposable stable BDS. Native item/slot semantics; the XP/connection adapter is simulated.
import {world,system,ItemStack,EnchantmentTypes} from '@minecraft/server';
import {bookChoices,executeBookChoice,markBookSample,isBookSample,recoverRiftAnvil} from './bedrock/RiftAnvilTransaction.js';
import {applyRiftEnchant,makeRiftBook,readRiftBook} from './bedrock/RiftBooks.js';
const check=(ok,message)=>{if(!ok)throw Error(message);};
async function exercise(){
  const dim=world.getDimension('overworld'),at={x:8,y:185,z:8},area='venue_books_probe';
  await world.tickingAreaManager.createTickingArea(area,{dimension:dim,from:at,to:{...at,x:12}});
  try{
    const bags=[8,12].map(x=>{const b=dim.getBlock({...at,x});b.setType('minecraft:chest');return b.getComponent('inventory').container;});
    const reads=new Set();
    const bag={size:36,getItem(i){reads.add(i);return bags[i<27?0:1].getItem(i%27);},setItem(i,item){bags[i<27?0:1].setItem(i%27,item);}};
    const data=new Map();
    let cut=false;
    const p={level:35,selectedSlotIndex:0,xpEarnedAtCurrentLevel:0,totalXpNeededForNextLevel:12,
      getComponent:()=>({container:bag}),getDynamicProperty:k=>data.get(k),
      setDynamicProperty(k,v){if(v===undefined)data.delete(k);else data.set(k,v);},
      getTotalXp(){return this.level*12;},addLevels(n){this.level+=n;if(cut){cut=false;throw Error('corte simulado tras el débito');}}};
    const fresh=()=>makeRiftBook('astral_siphon',1);
    const choose=(kind,slot)=>bookChoices(p).find(c=>c.kind===kind&&c.targetSlot===slot);
    const run=(kind,slot)=>{const c=choose(kind,slot);check(c,'opción '+kind);return executeBookChoice(p,c);};
    for(let i=0;i<3;i++)bag.setItem(i,fresh());
    const blade=new ItemStack('minecraft:iron_sword');
    blade.nameTag='Ensayo';blade.getComponent('durability').damage=7;blade.setLore(['Historia de prueba']);
    blade.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('sharpness'),level:3});
    bag.setItem(27,blade);bag.setItem(4,new ItemStack('minecraft:iron_sword'));
    check(choose('apply',4)&&!bookChoices(p,true).length,'equipo personal y respaldo de muestras');
    const stale=choose('apply',27);
    p.selectedSlotIndex=1;
    check(!executeBookChoice(p,stale).ok&&p.level===35,'formulario obsoleto');
    p.selectedSlotIndex=0;p.level=4;
    const poorChoice=choose('apply',27);reads.clear();
    check(!executeBookChoice(p,poorChoice).ok&&p.level===4,'XP insuficiente');
    console.warn('[Venue/Perfil] Ranuras distintas al confirmar sin XP: '+reads.size);
    check(reads.size===2&&reads.has(0)&&reads.has(27),'solo libro y pieza al confirmar');
    check(bag.getItem(0),'conservar libro sin XP');
    p.level=35;
    check(run('apply',27).ok&&p.level===30&&!bag.getItem(0),'aplicación I');
    p.selectedSlotIndex=1;
    check(run('combine',2).ok&&p.level===24&&!bag.getItem(1),'fusión');
    check(!isBookSample(bag.getItem(2))&&readRiftBook(bag.getItem(2)).rank===2,'libro personal II');
    p.selectedSlotIndex=2;cut=true;
    check(!run('apply',27).ok&&p.level===14,'corte tras XP');
    check(recoverRiftAnvil(p)?.ok&&p.level===14&&!recoverRiftAnvil(p),'recuperación idempotente');
    const out=bag.getItem(27);
    check(!bag.getItem(2)&&out.getDynamicProperty('warland_venue:astral_siphon')===2,'resultado II');
    check(out.nameTag==='Ensayo'&&out.getComponent('durability').damage===7&&out.getComponent('enchantable').getEnchantments()[0].level===3&&
      out.getLore().includes('Historia de prueba')&&out.getLore().includes('§dSifón Astral II'),'metadatos');
    for(const set of ['astral_light','astral_dark','geode','chitin']){
      for(const [piece,id] of [['boots','kinetic_leap'],['chestplate','counter_aegis']]){
        const item=new ItemStack('warland_meteor:'+set+'_'+piece),gearLore='warland_venue.armor.'+set+'.0';
        check(item.localizationKey==='item.'+item.typeId+'.name','clave visible de '+item.typeId+': '+item.localizationKey);
        item.nameTag='Mi pieza '+set;item.getComponent('durability').damage=16;
        item.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('protection'),level:4});
        item.setLore([{translate:gearLore},'Recuerdo']);item.setDynamicProperty('otro:dato','personal');bag.setItem(30,item);
        // Reproduce the native loot receipt's raw lore set/unset cycle, not just a freshly spawned book.
        const altarBook=makeRiftBook(id,1);
        altarBook.setLore([...altarBook.getRawLore(),'reserva']);altarBook.setLore(altarBook.getRawLore().slice(0,-1));
        bag.setItem(0,altarBook);p.selectedSlotIndex=0;p.level=12;
        check(run('apply',30).ok&&p.level===7&&!bag.getItem(0),'altar en '+item.typeId);
        const out=bag.getItem(30);
        check(!isBookSample(out)&&out.nameTag===item.nameTag&&out.getDynamicProperty('otro:dato')==='personal'&&
          out.getDynamicProperty('warland_venue:'+id)===1&&out.getComponent('durability').damage===16&&
          out.getComponent('enchantable').getEnchantment('protection')?.level===4&&out.getRawLore().some(l=>l.translate===gearLore),'datos de '+item.typeId);
      }
    }
    bag.setItem(0,markBookSample(fresh()));
    check(choose('apply',4),'libro de muestra sobre equipo propio');
    const altered=fresh();altered.setDynamicProperty('otro:dato','conservar');bag.setItem(0,altered);
    check(!bookChoices(p).length,'libro alterado consumible');
    for(const [id,type] of [['astral_siphon','minecraft:iron_sword'],['kinetic_leap','warland_meteor:astral_light_boots'],['counter_aegis','warland_meteor:chitin_chestplate']]){
      const one=applyRiftEnchant(new ItemStack(type),id,1),key='warland_venue:'+id;
      one.nameTag='Mi pieza';one.getComponent('durability').damage=9;
      bag.setItem(27,one);bag.setItem(0,makeRiftBook(id,1));p.selectedSlotIndex=0;p.level=9;
      const upgrade=choose('apply',27);
      check(upgrade?.rank===2&&upgrade.levels===10,'pieza I + libro I no ofrece mejora: '+id);
      check(!run('apply',27).ok&&p.level===9&&bag.getItem(0)&&bag.getItem(27).getDynamicProperty(key)===1,'saldo insuficiente en mejora');
      p.level=10;cut=id==='astral_siphon';
      const applied=run('apply',27);
      if(id==='astral_siphon')check(!applied.ok&&recoverRiftAnvil(p)?.ok&&!recoverRiftAnvil(p),'recuperación mejora I+I');
      else check(applied.ok,'aplicar mejora I+I');
      const improved=bag.getItem(27),lines=improved.getLore();
      check(improved.getDynamicProperty(key)===2&&lines.length===1&&lines[0].endsWith(' II')&&
        improved.nameTag==='Mi pieza'&&improved.getComponent('durability').damage===9&&!bag.getItem(0)&&p.level===0,'resultado mejora I+I');
      for(const rank of [1,2]){
        bag.setItem(0,makeRiftBook(id,rank));check(!choose('apply',27),'nivel II debe ser el máximo');
      }
    }
    const hook=new ItemStack('warland_venue:molt_hook');
    hook.nameTag='Estela';hook.setLore(['De mi tripulación']);hook.setDynamicProperty('otro:memoria',9);
    check(!hook.getComponent('durability'),'este ensayo necesita el gancho sin durabilidad');
    bag.setItem(27,hook);p.selectedSlotIndex=0;p.level=30;
    for(const id of ['hook_reach','hook_reel']){
      const fromChest=makeRiftBook(id,1);
      fromChest.setLore([...fromChest.getRawLore(),'reserva']);
      fromChest.setLore(fromChest.getRawLore().slice(0,-1));bag.setItem(0,fromChest);
      check(run('apply',27).ok&&!bag.getItem(0),'aplicar desde cofre: '+id);
      bag.setItem(0,makeRiftBook(id,1));
      const up=choose('apply',27);check(up?.rank===2&&up.levels===10,'mejora I + libro I: '+id);
      cut=id==='hook_reel';
      const paid=executeBookChoice(p,up);
      if(id==='hook_reel')check(!paid.ok&&recoverRiftAnvil(p)?.ok&&!recoverRiftAnvil(p),'recuperar carrete sin segundo cobro');
      else check(paid.ok,'subir alcance');
      bag.setItem(0,makeRiftBook(id,2));check(!choose('apply',27),'nivel máximo: '+id);
    }
    const gear=bag.getItem(27);
    check(p.level===0&&gear.nameTag==='Estela'&&gear.getDynamicProperty('otro:memoria')===9,'gancho: saldo, nombre y dato');
    check(['hook_reach','hook_reel'].every(id=>gear.getDynamicProperty('warland_venue:'+id)===2),'ambos rangos del gancho');
    check(gear.getLore().join('|')==='De mi tripulación|§dAlcance de fibra II|§dCarrete veloz II','lore final: '+gear.getLore());
    for(const [id,other] of [['hook_reach','hook_reel'],['hook_reel','hook_reach']]){
      bag.setItem(0,makeRiftBook(id,1));bag.setItem(1,makeRiftBook(other,1));
      check(!choose('combine',1),'rechazar fusión de encantamientos distintos');
      bag.setItem(1,makeRiftBook(id,1));p.level=6;
      check(run('combine',1).ok&&p.level===0&&!bag.getItem(0),'fusión: '+id);
      const fused=readRiftBook(bag.getItem(1));
      check(fused?.id===id&&fused.rank===2,'identidad y rango del libro fusionado: '+id);
    }
    console.warn('[Venue/LibroGancho] PASS Alcance y Carrete II simultáneos, XP 5/10 por mejora y 6 por fusión, nombre y lore propios, datos ajenos y recuperación tras interrumpir el débito.');
    console.warn('[Venue/PruebaEstable] PASS equipo propio, libros del altar y de muestra, mejora directa I+I para Sifón/Impulso/Égida, nivel II máximo, ocho piezas con clave traducible (Luz, Oscuridad, Geoda y Quitina), Protección IV, lore traducido, nombre, desgaste, dato ajeno, XP 5/6/10 y recuperación.');
  }finally{world.tickingAreaManager.removeTickingArea(area);}
}
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>exercise().catch(e=>console.error('[Venue/PruebaEstable] FAIL '+e+' '+e.stack)),15));
