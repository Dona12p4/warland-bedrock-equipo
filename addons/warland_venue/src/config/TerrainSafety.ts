/** Datos que una permutación no puede reconstruir y unidades con efectos entre bloques.
 * Se conservan en el sitio: no convierten todo el terreno en una ubicación prohibida. */
import {aquaticPlant} from '../core/AquaticPlants.js';
const DATA_COMPONENTS=new Set(['minecraft:sign','minecraft:piston','minecraft:record_player','minecraft:fluid_container']);
const TECHNICAL=new Set(['bedrock','barrier','border_block','structure_void','structure_block','jigsaw',
 'command_block','chain_command_block','repeating_command_block','moving_block','mob_spawner','trial_spawner','vault',
 'end_portal','end_portal_frame','nether_portal','portal','end_gateway','respawn_anchor']);
/** La enredadera conserva sólo caras adheridas; no habilita otros datos ni plantas.
 * Solo se usa como vecino durante la retirada destructiva ya confirmada. */
export function detachableVine(type:string,states:Record<string,string|number|boolean>,components:readonly string[],waterlogged:boolean):boolean{
 return type==='minecraft:vine'&&!waterlogged&&Object.keys(states).length===1&&
  Number.isInteger(states.vine_direction_bits)&&Number(states.vine_direction_bits)>=0&&Number(states.vine_direction_bits)<=15&&
  components.every(c=>c.startsWith('minecraft:')&&c!=='minecraft:inventory'&&!DATA_COMPONENTS.has(c));
}
export function preserveTerrainData(type:string,states:Record<string,string|number|boolean>,components:readonly string[]=[],waterlogged=false):boolean{
 if(type==='warland_meteor:rock'||type==='warland_meteor:core')return false;
 const id=type.startsWith('minecraft:')?type.slice(10):undefined;
 if(id===undefined)return true;
 if(waterlogged||TECHNICAL.has(id)||components.some(c=>DATA_COMPONENTS.has(c)||!c.startsWith('minecraft:')))return true;
 if('upper_block_bit' in states||'head_piece_bit' in states)return true;
 return /(?:^|_)(?:sign|hanging_sign|banner|bed|door|trapdoor|button|pressure_plate|rail|torch|carpet|candle|coral|fan|fence|wall|slab|stairs|anvil|concrete_powder)$/.test(id)
  || /^(?:double_plant|tall_grass|large_fern|sunflower|lilac|rose_bush|peony|pitcher_plant|scaffolding|ladder|vine|glow_lichen|redstone_wire|repeater|powered_repeater|unpowered_repeater|comparator|powered_comparator|unpowered_comparator|piston|sticky_piston|piston_arm_collision|sticky_piston_arm_collision|tripwire|tripwire_hook|cactus|sugar_cane|reeds|bamboo|kelp|kelp_plant|seagrass|tall_seagrass)$/.test(id);
}

export type TerrainSafetyReason='technical'|'block_data'|'foreign_data'|'waterlogged';
export type TerrainSafetyClass=TerrainSafetyReason|'ordinary';
type SafetyValue={type:string;states:Record<string,string|number|boolean>;preserve?:boolean;terrainSafety?:TerrainSafetyClass};
/** Política nueva: material ordinario recuperable por permutación no equivale a
 * datos propios de un bloque. La clasificación requiere componentes reales antes
 * de certificar una excepción a preserve legado. Nunca lee un inventario. */
export function classifyTerrainSafety(type:string,_states:Record<string,string|number|boolean>,components:readonly string[]=[],waterlogged=false):TerrainSafetyClass {
 if(type==='warland_meteor:rock'||type==='warland_meteor:core')return 'ordinary';
 const id=type.startsWith('minecraft:')?type.slice(10):undefined;
 if(id===undefined||components.some(c=>!c.startsWith('minecraft:')))return 'foreign_data';
 if(TECHNICAL.has(id))return 'technical';
 if(components.some(c=>DATA_COMPONENTS.has(c))||/(?:^|_)(?:sign|hanging_sign|banner)$/.test(id)||
  ['piston','sticky_piston','piston_arm_collision','sticky_piston_arm_collision'].includes(id))return 'block_data';
 if(waterlogged&&!aquaticPlant(type))return 'waterlogged';
 return 'ordinary';
}
/** Datos viejos sin certificado no reciben una excepción inferida por su nombre.
 * WorldPort clasifica componentes al leer; los eventos anteriores mantienen preserve. */
export function terrainPreservationReason(value:SafetyValue,fluidHandoff=false):TerrainSafetyReason|undefined {
 if(!fluidHandoff)return value.preserve?'block_data':undefined;
 if(value.terrainSafety)return value.terrainSafety==='ordinary'?undefined:value.terrainSafety;
 const reason=classifyTerrainSafety(value.type,value.states);
 return reason==='ordinary'?(value.preserve?'block_data':undefined):reason;
}
