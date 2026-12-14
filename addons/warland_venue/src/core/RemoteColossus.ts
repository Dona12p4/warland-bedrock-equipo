import type {ColossusKind,Point} from './Colossi.js';
import type {ScheduledSpecies} from './EventSchedule.js';

export const remoteLimits={minimum:256,maximum:2048,probes:30,sites:6,ticks:400,wallMs:30000} as const;
const biomes:Record<ColossusKind,readonly string[]>={
  geode_colossus:['savanna','savanna_plateau','savanna','savanna_mutated'],
  astral_centipede:['desert'],
  coastal_crab:['beach','stone_beach','beach','cold_beach'],
  golden_owl:['jagged_peaks','frozen_peaks','snowy_slopes','stony_peaks','grove','meadow'],
  gorilla:['jungle','bamboo_jungle','jungle','jungle_edge']
};
const all=Object.keys(biomes) as ColossusKind[];
export function remoteDistance(p:Point,players:readonly Point[],buffer=0){
  if(!players.length||![p.x,p.y,p.z].every(Number.isFinite)||Math.max(Math.abs(p.x),Math.abs(p.z))>29999000)return false;
  let nearest=Infinity;
  for(const player of players){
    const d=Math.hypot(player.x-p.x,player.z-p.z);
    if(!Number.isFinite(d)||d<remoteLimits.minimum+buffer)return false;
    nearest=Math.min(d,nearest);
  }
  return nearest<=remoteLimits.maximum-buffer;
}
export type RemoteProbe={at:Point;biome:string;kind:ColossusKind};
export function* remoteProbes(choice:ScheduledSpecies,players:readonly Point[],random=Math.random):Generator<RemoteProbe>{
  if(!players.length)return;
  const rotation=random()*Math.PI*2,start=Math.floor(random()*players.length);
  const order=choice==='biome'?all.slice():[choice];
  for(let i=order.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j]!,order[i]!];
  }
  for(let i=0;i<remoteLimits.probes;i++){
    const round=Math.floor(i/order.length);
    const kind=order[(i+round)%order.length]!,options=biomes[kind];
    const player=players[(i+start)%players.length]!;
    const angle=rotation+i*2.399963229728653;
    const radius=i<10?490+((i*211)%420):880+((i*577)%760);
    const at={x:Math.floor(player.x+Math.cos(angle)*radius),z:Math.floor(player.z+Math.sin(angle)*radius),
      y:kind==='golden_owl'?130:kind==='coastal_crab'?63:72};
    yield {at,kind,biome:'minecraft:'+options[round%options.length]};
  }
}

type Spot={origin:Point};
type Search<T extends Spot>={
  players:()=>Point[];current:()=>boolean;tick:()=>number;wait:()=>Promise<void>;
  locate:(probe:RemoteProbe)=>Point|undefined;
  prepare:(kind:ColossusKind,center:Point,current:()=>boolean)=>Promise<T|undefined>;
  random?:()=>number;
};
export async function findRemoteColossus<T extends Spot>(choice:ScheduledSpecies,port:Search<T>){
  const start=port.tick(),wall=Date.now(),seen=new Set<string>();
  const current=()=>port.tick()-start<remoteLimits.ticks&&Date.now()-wall<remoteLimits.wallMs&&port.current();
  let last='';
  for(const probe of remoteProbes(choice,port.players(),port.random)){
    // The engine derives a hint from the world seed, not the live surface.
    // Yield even on misses, never running two expensive queries in one tick.
    await port.wait();
    if(!current())break;
    const players=port.players();
    if(!players.length)break;
    try{
      const center=port.locate(probe);
      if(!center||!remoteDistance(center,players,48))continue;
      const key=probe.kind+':'+Math.floor(center.x/16)+','+Math.floor(center.z/16);
      if(seen.has(key))continue;
      seen.add(key);
      const spot=await port.prepare(probe.kind,center,current);
      if(spot&&current()&&remoteDistance(spot.origin,port.players()))return spot;
    }catch(error){last=String(error);}
    if(seen.size>=remoteLimits.sites)break;
  }
  if(!port.current())throw Error('[Venue] Búsqueda cancelada.');
  if(!port.players().length)throw Error('[Venue] No quedan jugadores en el Overworld.');
  const detail=last.includes('capacidad')?' Falta capacidad de carga.':'';
  throw Error('[Venue] No encontré un hábitat seguro entre 256 y 2048 bloques. Prueba desde otra región.'+detail);
}
