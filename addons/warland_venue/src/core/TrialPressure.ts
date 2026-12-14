// Only score candidates that already passed the encounter's reach and cover checks.
// A different recent attacker gets priority within a four-block distance band.
export function threatCost(distanceSquared:number,last:boolean){
  return Math.sqrt(distanceSquared)+(last?4:0);
}
