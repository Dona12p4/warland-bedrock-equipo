// Native inventory and XP, with lost acknowledgements injected after native writes.
import {world,system,GameMode,ItemStack,ItemLockMode,BlockVolume,EnchantmentTypes} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {makeRiftBook,readRiftBook} from './bedrock/RiftBooks.js';
import {listRiftAnvilOperations,executeRiftAnvilOperation} from './bedrock/LegacyRiftAnvil.js';
import {recoverRiftAnvil} from './bedrock/RiftAnvilTransaction.js';
const check=(ok,label)=>{if(!ok)throw Error(label);};
const KEY='warland_venue:rift_anvil';
function cutAfter(p,c,when){
  let stopped=false;
  const live=()=>{if(stopped)throw Error('Corte de ensayo');};
  const cut=(what,slot)=>{if(when(what,slot)){stopped=true;throw Error('Corte de ensayo');}};
  return {
    get level(){live();return p.level;},get xpEarnedAtCurrentLevel(){live();return p.xpEarnedAtCurrentLevel;},
    get totalXpNeededForNextLevel(){live();return p.totalXpNeededForNextLevel;},
    getTotalXp:()=>{live();return p.getTotalXp();},addLevels:n=>{live();p.addLevels(n);cut('xp');},
    setDynamicProperty:(key,val)=>{live();p.setDynamicProperty(key,val);if(val)cut(JSON.parse(val).phase);},
    getDynamicProperty:key=>{live();return p.getDynamicProperty(key);},
    getComponent:()=>({container:{size:36,getItem:s=>{live();return c.getItem(s);},
      setItem:(s,v)=>{live();c.setItem(s,v);cut(v?.lockMode===ItemLockMode.slot?'lock':'free',s);}
    }})
  };
}
async function run(){
  const d=world.getDimension('overworld'),at={x:360,y:215,z:360};
  await world.tickingAreaManager.createTickingArea('anvil_test',{dimension:d,from:{x:354,y:208,z:354},to:{x:366,y:220,z:366}});
  d.fillBlocks(new BlockVolume({x:354,y:214,z:354},{x:366,y:214,z:366}),'stone');
  const p=spawnSimulatedPlayer({...at,dimension:d},'Yunque',GameMode.Survival),c=p.getComponent('inventory').container;
  const ops=()=>listRiftAnvilOperations(p),find=(kind,slot)=>ops().find(op=>op.kind===kind&&(slot===undefined||op.targetSlot===slot));
  const process=(op,actor=p)=>{check(op,'opción disponible');return executeRiftAnvilOperation(actor,op);};
  const worn=()=>{
    const t=new ItemStack('warland_meteor:astral_light_chestplate');t.nameTag='Centinela';t.setLore(['§5Reliquia']);
    t.setDynamicProperty('test:owner','Yunque');t.getComponent('durability').damage=83;
    t.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('protection'),level:4});return t;
  };
  const preserved=(t,damage,level)=>t.nameTag==='Centinela'&&t.getLore()[0]==='§5Reliquia'&&
    t.getComponent('enchantable').getEnchantment('protection').level===4&&t.getComponent('durability').damage===damage&&
    t.getDynamicProperty('test:owner')==='Yunque'&&t.getDynamicProperty('warland_venue:counter_aegis')===level&&t.lockMode===ItemLockMode.none;
  const reset=(level=24)=>{for(let i=0;i<36;i++)c.setItem(i);p.resetLevel();p.addLevels(level);p.addExperience(3);};
  reset(0);c.setItem(0,worn());c.setItem(1,makeRiftBook('counter_aegis',1));
  const base=find('apply');check(base&&base.levels===5,'nivel I');
  check(!process(base).ok&&p.getDynamicProperty(KEY)===undefined&&c.getItem(1),'falta XP sin cargo');
  p.addLevels(24);const renamed=c.getItem(0);renamed.nameTag='Otra';c.setItem(0,renamed);
  check(!process(base).ok&&p.level===24&&c.getItem(1),'formulario obsoleto');
  c.setItem(0,worn());const charge=process(find('apply')),after=c.getItem(0);
  check(charge.ok&&p.level===19&&!c.getItem(1)&&preserved(after,83,1),'aplicación I preserva datos '+JSON.stringify([charge,p.level,after.nameTag,after.getLore(),after.getComponent('durability').damage,after.getComponent('enchantable').getEnchantments(),after.getDynamicPropertyIds(),after.lockMode,p.getDynamicProperty(KEY)]));
  c.setItem(1,makeRiftBook('counter_aegis',1));check(!find('apply'),'sin degradación ni doble I');
  c.setItem(2,makeRiftBook('counter_aegis',1));
  const merge=find('combine');check(merge.levels===6&&process(merge).ok&&p.level===13,'libros I+I');
  check(readRiftBook(c.getItem(merge.targetSlot)).rank===2&&!c.getItem(merge.ingredientSlot),'libro II');
  check(process(find('apply')).ok&&p.level===3&&preserved(c.getItem(0),83,2),'mejora I a II por 10');
  c.setItem(5,new ItemStack('warland_meteor:astral_repair_core',2));
  check(process(find('repair')).ok&&p.level===3&&c.getItem(5).amount===1&&preserved(c.getItem(0),0,2),'reparación de 1 núcleo');
  check(!find('repair'),'equipo al máximo');const vanilla=new ItemStack('minecraft:diamond_sword');vanilla.getComponent('durability').damage=100;c.setItem(1,vanilla);
  check(!find('repair',1),'equipo vanilla sin reparación Venue');check(!recoverRiftAnvil(p),'sin transacción pendiente');
  reset();c.setItem(2,worn());
  const legacy=makeRiftBook('counter_aegis',1);legacy.setLore(legacy.getRawLore());legacy.setLore([...legacy.getRawLore(),'temporal']);legacy.setLore(legacy.getRawLore().slice(0,-1));c.setItem(1,legacy);
  check(process(find('apply')).ok,'libro heredado desbloqueado con lore RawMessage');
  reset();const decorated=makeRiftBook('counter_aegis',1);decorated.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('unbreaking'),level:3});
  c.setItem(0,decorated);c.setItem(1,makeRiftBook('counter_aegis',1));c.setItem(2,worn());
  check(!find('combine')&&find('apply').ingredientSlot===1,'libro con hechizo vanilla adicional no se consume');
  const long=worn();long.setLore(Array.from({length:19},(_,i)=>'línea '+i));c.setItem(2,long);
  const xp=p.getTotalXp();check(!process(find('apply')).ok&&p.getTotalXp()===xp&&!p.getDynamicProperty(KEY)&&c.getItem(2).getLore().length===19,'resultado con lore lleno rechazado antes del cobro');
  console.warn('[RiftAnvil] OPERATIONS_PASS nombre, lore, propiedades, Protección IV, desgaste, costes 5/6/10, núcleo sobrante y formulario obsoleto.');
  let targetWrites=0;
  for(const [name,when,charged] of [
    ['primera reserva',(what,slot)=>what==='lock'&&slot===0,false],
    ['reserva completa',(what)=>what==='pay',true],
    ['débito nativo',(what)=>what==='xp',true],
    ['reescritura del resultado',(what,slot)=>what==='lock'&&slot===0&&++targetWrites===2,true],
    ['resultado reservado',(what)=>what==='commit',true],
    ['material cobrado',(what,slot)=>what==='free'&&slot===1,true],
    ['resultado desbloqueado',(what,slot)=>what==='free'&&slot===0,true],
  ]){
    reset();c.setItem(0,worn());c.setItem(1,makeRiftBook('counter_aegis',1));
    const op=find('apply');check(!process(op,cutAfter(p,c,when)).ok&&p.getDynamicProperty(KEY),name+' corta');
    const result=recoverRiftAnvil(p);check(result?.ok&&p.getDynamicProperty(KEY)===undefined,name+' recupera '+JSON.stringify(result));
    check(p.level===(charged?19:24)&&preserved(c.getItem(0),83,charged?1:undefined)&&!!c.getItem(1)===!charged,name+' saldo exacto');
    check(!recoverRiftAnvil(p)&&!c.getItem(0).keepOnDeath,'segunda recuperación sin cambio');
  }
  console.warn('[RiftAnvil] PASS siete interrupciones controladas, XP e ingredientes exactos, sin repetir la entrega.');
}
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>run().catch(e=>console.error('[RiftAnvil] FAIL '+e+' '+e.stack)),10));
