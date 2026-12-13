// Runs only in the disposable stable BDS. Bedrock supplies the rays, collision, impulses,
// and item data. A player-sized actor supplies physics; the facade supplies player input.
import {BlockVolume, GameMode, ItemStack, system, world} from '@minecraft/server';
import {hookLanding,registerMoltHookComponent} from './bedrock/MoltHook.js';
import {applyRiftEnchant} from './bedrock/RiftBooks.js';
import {hookReach,hookTiming} from './equipment/MoltHook.js';

const wait = ticks => new Promise(resolve => system.runTimeout(resolve, ticks));
const check = (ok, message) => { if (!ok) throw Error(message); };

async function trial(d, start, block, reach, reel) {
  const actor = d.spawnEntity('venue_probe:walker',start);
  const notes=[], timers=[];
  let impulses=0;
  let hook=new ItemStack('warland_venue:molt_hook');
  if(reach)hook=applyRiftEnchant(hook,'hook_reach',reach);
  if(reel)hook=applyRiftEnchant(hook,'hook_reel',reel);
  const target={x:block.x+.5,y:block.y+.76,z:block.z+.5};
  const head=()=>({...actor.location,y:actor.location.y+1.62});
  const look=()=>{
    const h=head(),x=target.x-h.x,y=target.y-h.y,z=target.z-h.z,k=Math.hypot(x,y,z);
    return {x:x/k,y:y/k,z:z/k};
  };
  const player={
    id:actor.id,dimension:d,get isValid(){return actor.isValid;},
    get location(){return actor.location;}, get isOnGround(){return actor.isOnGround;},
    getHeadLocation:head,getViewDirection:look,getRotation:()=>({x:0,y:-90}),
    getBlockFromViewDirection:opts=>d.getBlockFromRay(head(),look(),opts),
    selectedSlotIndex:0,getGameMode:()=>GameMode.Survival,
    getComponent:id=>id==='minecraft:inventory'?{container:{getItem:()=>hook}}:undefined,
    getVelocity:()=>actor.getVelocity(),applyImpulse:v=>{impulses++;actor.applyImpulse(v);},
    getDynamicProperty:k=>actor.getDynamicProperty(k),setDynamicProperty:(k,v)=>actor.setDynamicProperty(k,v),
    startItemCooldown:(_category,n)=>timers.push(n),playAnimation:()=>{},
    onScreenDisplay:{setActionBar:msg=>notes.push(msg)}
  };
  let component;
  registerMoltHookComponent({registerCustomComponent:(_id,c)=>{component=c;}});
  try{
    const duration=hookTiming(reel).end;
    const opts={maxDistance:hookReach(reach),includeLiquidBlocks:false,includePassableBlocks:false};
    const first=player.getBlockFromViewDirection(opts);
    check(first && hookLanding(d,first,start).lip,'missing safe edge');
    component.onUse({source:player});
    check(timers[0]===duration,'cast rejected '+JSON.stringify({start,block,timers,notes}));
    for(let t=0;t<duration+4;t+=2){await wait(2);if(block.z===46&&t>=30&&t<=64)console.warn('[Colosos] NICHO '+t+' '+JSON.stringify(actor.location));}
    const p=actor.location;
    console.warn('[Colosos] HOOK_TRIAL '+JSON.stringify({reach,reel,start,block,p,impulses,timers,notes}));
    check(impulses>0 && timers.at(-1)===0 && !notes.length,'incomplete cast');
    check(Math.abs(p.x-target.x)<1.15 && Math.abs(p.z-target.z)<1.15 && p.y>=block.y+.98,'did not reach top');
  }finally{if(actor.isValid)actor.remove();}
}
async function run(){
  const d=world.getDimension('overworld');
  await world.tickingAreaManager.createTickingArea('hook_test',{dimension:d,from:{x:16,y:200,z:32},to:{x:63,y:200,z:47}});
  await wait(2);
  const fill=(a,b,t)=>d.fillBlocks(new BlockVolume(a,b),t);
  fill({x:16,y:200,z:32},{x:63,y:208,z:47},'air');
  fill({x:16,y:199,z:32},{x:63,y:199,z:47},'stone');
  for(const [offset,reach,reel,distance] of [[0,0,0,25],[3,1,1,32],[6,2,2,40]]){
    const x=20+distance,z=34+offset;
    fill({x,y:200,z:z-1},{x:x+2,y:201,z:z+1},'stone');
    await trial(d,{x:20.5,y:200,z:z+.5},{x,y:201,z},reach,reel);
  }
  // A ray from below hits the underside of a single leaf. The body must go around it.
  const leaf={x:34,y:205,z:44};
  d.getBlock(leaf).setType('minecraft:oak_leaves');
  d.getBlock({...leaf,x:35}).setType('minecraft:oak_log');
  await trial(d,{x:34.5,y:200,z:44.5},leaf,0,2);
  // Two air blocks above the landing allow a standing player through.
  const ledge={x:40,y:201,z:46};
  fill({x:40,y:200,z:45},{x:42,y:201,z:47},'stone');
  fill({x:40,y:204,z:45},{x:42,y:204,z:47},'stone');
  await trial(d,{x:24.5,y:200,z:46.5},ledge,0,0);
  // One air block only: the same ledge must not offer a mantle.
  fill({x:40,y:203,z:45},{x:42,y:203,z:47},'stone');
  const from={x:38.5,y:201.6,z:46.5}, ray=d.getBlockFromRay(from,{x:1,y:0,z:0},{maxDistance:3});
  check(ray && !hookLanding(d,ray,{x:from.x,y:200,z:from.z}).lip,'insufficient headroom');
  console.warn('[Colosos] HOOK_PASS 25/32/40-block cast and climb; 85/70/55 ticks; single leaf approached from below; two-block headroom; low roof refused; native collision, no Beta');
}
system.afterEvents.scriptEventReceive.subscribe(e=>{
  if(e.id==='probe:hook')run().catch(error=>console.warn('[Colosos] FAIL '+error+' '+error.stack));
});
