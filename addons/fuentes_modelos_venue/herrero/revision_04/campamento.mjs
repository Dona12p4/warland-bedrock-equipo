/** R4 study, not wired into the runtime generator until texture review. */
import {campBlocks as previous} from '../revision_03/campamento.mjs';
export const npcOffset={x:0,y:0,z:-1};
export function campBlocks(){
 return previous().filter(c=>!['minecraft:crafting_table','minecraft:spruce_slab'].includes(c.type)&&!(c.type==='minecraft:barrel'&&c.z===-2)).map(c=>{
  const n={...c,states:{...c.states}};
  if(['minecraft:blast_furnace','minecraft:soul_campfire','minecraft:polished_blackstone_bricks','minecraft:chiseled_polished_blackstone'].includes(c.type))n.z++;
  if(['minecraft:grindstone','minecraft:anvil'].includes(c.type))n.z--;
  return n;
 }).sort((a,b)=>a.y-b.y||a.z-b.z||a.x-b.x);
}
