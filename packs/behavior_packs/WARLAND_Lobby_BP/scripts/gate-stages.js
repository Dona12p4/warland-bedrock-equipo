// Local arch coordinates give the four façades the same erosion pattern.
// The opening, outline and clearance never change.
const aged={
 stone_bricks:['cracked_stone_bricks','deepslate_bricks','cracked_deepslate_bricks','blackstone'],
 chiseled_stone_bricks:['stone_bricks','chiseled_deepslate','polished_blackstone_bricks','chiseled_polished_blackstone'],
 smooth_quartz:['calcite','smooth_basalt','polished_blackstone','obsidian'],
 sea_lantern:['pearlescent_froglight','shroomlight','crying_obsidian','obsidian']
};
export function frameStages(base,u,v,y){
 if(!Object.hasOwn(aged,base))return;
 const n=(Math.abs(u)*31+(y-79)*13+v*17)%29;
 const first=2+n%6;
 const stages=[base,...aged[base]].map(id=>'minecraft:'+id);
 return {stages,days:[first,8+n%7,15+n%7,22+n%8]};
}
export function frameAt(frame,day){
 return frame.stages[frame.days.filter(d=>day>=d).length];
}
export const gateTitles=['§6Tienda','§dDeportes','§aMundo · Viaje aleatorio','§bObservatorio · Casino'];
