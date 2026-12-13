import type {BlockValue} from './Types.js';
export function liquidKind(type:string):'water'|'lava'|undefined{
 if(type==='minecraft:water'||type==='minecraft:flowing_water')return 'water';
 if(type==='minecraft:lava'||type==='minecraft:flowing_lava')return 'lava';
}
/** Solo flujo del mismo líquido; jamás permite sustituir agua por lava o bloques ajenos. */
export function sameLiquid(a:BlockValue,b:BlockValue):boolean{
 const kind=liquidKind(a.type);return kind!==undefined&&kind===liquidKind(b.type);
}
