/** Read-only occupancy shared with the meteor and smith without importing their adapters. */
let busy:()=>boolean=()=>false;
export const colossiBusy=()=>busy();
export function bindColossusActivity(read:()=>boolean):void{busy=read;}
