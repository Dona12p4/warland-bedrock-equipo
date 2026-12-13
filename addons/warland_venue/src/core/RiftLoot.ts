import {RIFT_ENCHANTMENTS,type RiftEnchant} from './RiftEnchantments.js';
export const REPAIR_CORE='warland_meteor:astral_repair_core';
export type VenueBook=RiftEnchant;
export const RIFT_LOOT_TABLE={
  repair:{chance:.75,items:[REPAIR_CORE],min:1,max:1},
  rare:{chance:.85,items:['minecraft:echo_shard','minecraft:wither_rose'],min:2,max:3},
  forge:{chance:1,items:['minecraft:amethyst_shard','minecraft:blaze_powder'],min:6,max:10},
  vanilla:{chance:1,enchants:[['protection',4,4],['unbreaking',3,3],['sharpness',4,5],['power',4,5],['looting',3,3]]},
  venue:{chance:.60,books:Object.keys(RIFT_ENCHANTMENTS) as RiftEnchant[]},
} as const;
export type RiftDrop={type:string;quantity:number;vanilla?:{id:string;level:number};book?:VenueBook};

export const EXPLORATION_LOOT={
  provisions:[
    [{weight:70,type:'minecraft:cooked_beef',min:3,max:5},{weight:30,type:'minecraft:golden_apple',min:1,max:1}],
    [{weight:100,type:'minecraft:arrow',min:8,max:16}],
  ],
  materials:[
    [{weight:50,type:'minecraft:amethyst_shard',min:4,max:7},{weight:50,type:'minecraft:blaze_powder',min:4,max:7}],
    [{weight:60,type:'minecraft:gold_ingot',min:2,max:4},{weight:40,type:'minecraft:emerald',min:1,max:3}],
  ],
} as const;
export type ExplorationChest=keyof typeof EXPLORATION_LOOT;

export function rollExplorationLoot(chest:ExplorationChest,random:()=>number=Math.random):RiftDrop[]{
  return EXPLORATION_LOOT[chest].map(entries=>{
    let ticket=random()*entries.reduce((sum,e)=>sum+e.weight,0);
    for(const entry of entries){
      ticket-=entry.weight;
      if(ticket<0)return {type:entry.type,quantity:entry.min+Math.floor(random()*(entry.max-entry.min+1))};
    }
    throw Error('Tirada de exploración fuera de rango.');
  });
}

export function rollRiftLoot(random:()=>number=Math.random):RiftDrop[]{
  const integer=(min:number,max:number)=>min+Math.floor(random()*(max-min+1));
  const pick=<T>(values:readonly T[]):T=>values[integer(0,values.length-1)]!;
  const table=RIFT_LOOT_TABLE,out:RiftDrop[]=[];
  for(const rule of [table.repair,table.rare,table.forge])
    if(random()<rule.chance)out.push({type:pick<string>(rule.items),quantity:integer(rule.min,rule.max)});
  if(random()<table.vanilla.chance){
    const [id,min,max]=pick(table.vanilla.enchants);
    out.push({type:'minecraft:enchanted_book',quantity:1,vanilla:{id,level:integer(min,max)}});
  }
  if(random()<table.venue.chance)out.push({type:'minecraft:enchanted_book',quantity:1,book:pick(table.venue.books)});
  return out;
}

export interface SlotChange{slot:number;reward:number;before:number;after:number}
export function placeLoot(
  rewards:readonly {quantity:number;max:number}[],amounts:readonly number[],
  compatible:(slot:number,reward:number)=>boolean,
):SlotChange[]|undefined{
  const taken=new Set<number>(),plan:SlotChange[]=[];
  for(const [i,r] of rewards.entries()){
    let left=r.quantity;
    for(const empty of [false,true])for(let slot=0;slot<amounts.length&&left>0;slot++){
      const before=amounts[slot]!;
      if(taken.has(slot)||(before===0)!==empty||before>=r.max||(!empty&&!compatible(slot,i)))continue;
      const add=Math.min(r.max-before,left);
      plan.push({slot,reward:i,before,after:before+add});taken.add(slot);left-=add;
    }
    if(left>0)return;
  }
  return plan;
}
