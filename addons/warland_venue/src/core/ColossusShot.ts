import {coastalOffset} from './CoastalCrab.js';
import type {ColossusKind,Point} from './Colossi.js';

// Studio revision 02. Seconds, eye XYZ, target XYZ in Bedrock model pixels.
// Coastal approach stays on the live actor. Flight uses its own close-up.
type Key=readonly [number,number,number,number,number,number,number];
type Plan=`${'entry'|'exit'}_${ColossusKind}`;
const keys:Record<Plan,readonly Key[]>={
  entry_geode_colossus:[
    [0,85,13,-56,15,24,-25],
    [0.6,88,11,-63,14,19,-27],
    [1.1,92,13,-65,13,22,-21],
    [1.56,99,17,-73,14,25,-23],
    [2.05,109,21,-92,7,35,-26],
    [2.7,104,24,-112,12,44,-32],
    [3.3,110,31,-100,3,41,-13],
    [4,119,38,-79,0,40,-8]
  ],
  entry_astral_centipede:[
    [0,-46,13,-102,-11,4,-45],
    [0.65,-54,12,-110,-11,11,-45],
    [1.7,-59,15,-141,-5,24,-62],
    [2.15,-53,19,-154,-5,43,-59],
    [2.55,-69,22,-158,-2,38,-63],
    [3.27,-117,57,-127,0,21,-39],
    [4,-140,82,-71,0,11,-8]
  ],
  entry_coastal_crab:[
    [0,62,13,-60,19,16,-19],
    [0.9,52,16,-72,16,17,-20],
    [1.4,44,17,-75,10,18,-18],
    [2.1,52,21,-76,18,26,-22],
    [2.5,46,13,-81,14,15,-20],
    [3.1,15,17,-90,2,15,-12],
    [4,-28,34,-81,0,13,-8]
  ],
  entry_golden_owl:[
    [0,-94,30,-135,-44,151,78],
    [0.58,-73,24,-148,-32,126,61],
    [1.1,-41,22,-159,-17,91,23],
    [1.65,-11,27,-160,0,55,-2],
    [2.3,21,54,-106,0,76,-8],
    [2.9,21,66,-86,0,83,-12],
    [4,39,42,-158,0,58,-4]
  ],
  entry_gorilla:[
    [0,50,11,-62,10,30,-11],
    [0.65,29,18,-81,7,41,-14],
    [1.05,17,19,-87,3,42,-10],
    [1.83,-9,20,-84,0,42,-9],
    [2.16,-20,20,-83,-1,42,-9],
    [2.6,-36,19,-86,0,43,-6],
    [3.24,-46,23,-90,0,37,-4],
    [4,-56,26,-76,0,30,-4]
  ],
  exit_geode_colossus:[
    [0,-92,38,-104,0,42,-11],
    [0.78,-111,31,-86,0,37,-10],
    [1.18,-119,25,-65,0,31,-8],
    [1.9,-131,35,-33,0,31,-6],
    [2.95,-129,53,12,0,32,-6],
    [4,-122,66,36,0,30,-6]
  ],
  exit_astral_centipede:[
    [0,108,64,-118,0,14,-21],
    [0.82,87,42,-135,0,14,-39],
    [1.55,91,58,-115,0,8,-38],
    [2.5,96,85,-82,0,8,-66],
    [3.4,78,52,-45,0,12,-86],
    [4,66,31,-34,0,6,-86]
  ],
  exit_coastal_crab:[
    [0,32.0,27,-75.97,0.0,14,-2.97],
    [0.75,12.71,18,-81.65,-4.29,14,-1.65],
    [1.6,-34.88,14,-82.35,-11.88,13,1.65],
    [2.8,-73.8,29,-45.8,-19.8,11,13.2],
    [3.4,-87.76,35,-32.52,-23.76,6,18.48],
    [4,-95.75,26,-19.88,-24.75,1,21.12]
  ],
  exit_golden_owl:[
    [0,-29,66,-95,0,79,-12],
    [0.7,-39,51,-115,0,70,-7],
    [1.45,-31,21,-165,0,56,-3],
    [2.14,8,20,-202,9,89,-10],
    [2.85,78,53,-209,25,143,-30],
    [3.58,162,90,-193,45,247,-60],
    [4,192,103,-174,56,303,-74]
  ],
  exit_gorilla:[
    [0,-43,19,-83,0,32,-6],
    [0.75,-34,17,-87,4,30,-16],
    [1.42,-48,20,-99,7,26,-28],
    [2.05,-69,13,-102,7,23,-32],
    [2.4,-77,16,-112,8,39,-34],
    [2.95,-50,59,-144,44,94,-60],
    [3.5,-18,89,-180,74,153,-88],
    [4,19,113,-203,98,175,-110]
  ]
};
const inFlight:readonly Key[]=[
  [0,-66,26,-158,0,60,-4],
  [.58,-51,23,-158,0,62,-6],
  [1.1,-33,22,-163,0,60,-3],
  ...keys.entry_golden_owl.slice(3)
];
export type Framing={location:Point;facingLocation:Point};
export type ShotAxis={dx:number;dz:number;side:number;lift:number};

export function colossusShot(kind:ColossusKind,entry:boolean,elapsed:number,at:Point,axis:ShotAxis,air=false):Framing{
  const rows=air&&entry&&kind==='golden_owl'?inFlight:keys[`${entry?'entry':'exit'}_${kind}`];
  const t=Math.max(0,Math.min(4,elapsed/20));
  let j=1;
  while(j<rows.length-1&&t>rows[j]![0])j++;
  const a=rows[j-1]!,b=rows[j]!,span=b[0]-a[0],u=(t-a[0])/span;
  function tangent(i:number,k:number){
    const prev=rows[i-1],next=rows[i+1];
    if(!prev||!next)return 0;
    const p=rows[i]![k]!;
    if((p-prev[k]!)*(next[k]!-p)<=0)return 0;
    return (next[k]!-prev[k]!)/(next[0]-prev[0]);
  }
  function val(k:number){
    const p=a[k]!,q=b[k]!;
    return p+(q-p)*u*u*(3-2*u)+span*u*(1-u)*((1-u)*tangent(j-1,k)-u*tangent(j,k));
  }
  function point(i:1|4){
    let x=val(i),y=val(i+1),z=val(i+2);
    if(air&&kind==='golden_owl'&&entry){
      // A flying owl keeps its outstretched wings in the frame.
      if(i===1){z=Math.min(z,-151);y=Math.min(y,44);}
      else y=Math.min(y,63);
    }
    // A blocked shoulder can mirror the lens, never the actor or its gesture.
    if(i===1&&axis.side<0)x=2*val(4)-x;
    const world=coastalOffset(at,axis,-z/16,x/16);
    world.y+=y/16+(i===1?axis.lift:0);
    return world;
  }
  return {location:point(1),facingLocation:point(4)};
}
