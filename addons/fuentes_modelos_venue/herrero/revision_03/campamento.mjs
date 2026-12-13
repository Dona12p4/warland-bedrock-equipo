/** Seven by seven, native blocks only. Offsets are world blocks; north is the entrance. */
export function campBlocks(){
 const a=[],put=(x,y,z,type,states={})=>a.push({x,y,z,type:'minecraft:'+type,states});
 // Three-wide textile tent, stepped wool roof with real fence supports.
 for(const z of [0,1,2,3]){
  put(-3,1,z,z===2?'cyan_wool':'white_wool');put(-2,2,z,z===2?'light_gray_wool':'white_wool');put(-1,1,z,z===2?'purple_wool':'white_wool');
 }
 for(const x of [-3,-1])for(const z of [0,3])put(x,0,z,'spruce_fence');
 put(-2,0,3,'spruce_planks');put(-2,1,3,'white_wool');
 // Real native workstations, not decorative copies or invisible proxies.
 put(0,0,-1,'anvil',{'minecraft:cardinal_direction':'east'});
 put(2,0,-2,'grindstone',{attachment:'standing',direction:0});
 put(-3,0,-2,'barrel',{facing_direction:1,open_bit:false});
 put(-2,0,-2,'crafting_table');put(-1,0,-2,'spruce_slab',{'minecraft:vertical_half':'top'});
 put(-3,0,-3,'barrel',{facing_direction:1,open_bit:false});
 put(2,0,1,'blast_furnace',{facing_direction:2});
 put(2,1,1,'soul_campfire',{direction:0,extinguished:false});
 for(const x of [1,2,3])for(const y of [0,1])put(x,y,2,'polished_blackstone_bricks');
 put(2,2,2,'chiseled_polished_blackstone');
 // Ground-up placement; reverse removal keeps anvils and stations supported.
 return a.sort((p,q)=>p.y-q.y||p.z-q.z||p.x-q.x);
}
