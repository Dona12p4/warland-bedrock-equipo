import {campBlocks as previous} from '../revision_04/campamento.mjs';
// Looking at the front from north: left is +X (toward the forge); back is +Z.
export const npcOffset={x:1,y:0,z:0};
export function campBlocks(){return previous().map(c=>c.type==='minecraft:anvil'?{...c,x:c.x+1,z:c.z+1}:c).sort((a,b)=>a.y-b.y||a.z-b.z||a.x-b.x);}
