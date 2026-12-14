import assert from 'node:assert/strict';
import fs from 'node:fs';
import {bedrockPoint, bedrockRotation} from '../catalogo/coloso-reposo/bedrock-space.mjs';
const read = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const geometry = read('../packs/resource_packs/WARLAND_UmbralLoading_RP/models/entity/pasado_coloso.geo.json')['minecraft:geometry'][0];
const animations = read('../packs/resource_packs/WARLAND_UmbralLoading_RP/animations/pasado_coloso.animation.json').animations;
const idle = animations['animation.warland.pasado.idle'].bones;
const film = animations['animation.warland.pasado.performance_v2'].bones;
const bones = new Map(geometry.bones.map(b => [b.name, b]));
const close = (a,b) => assert(Math.abs(a-b)<1e-5, `${a} != ${b}`);

// Reuse the approved film's settled finger/thumb pose, not a new mirrored guess.
for (const name of Object.keys(idle).filter(n => /^right_(finger|thumb)/.test(n))) {
  const last = Object.values(film[name].rotation).at(-1);
  assert.deepEqual(idle[name].rotation, last.post ?? last);
  const [x,y,z] = idle[name].rotation;
  idle[name.replace('right_', 'left_')].rotation.forEach((v,i) => close(v,[x,-y,-z][i]));
}

// Anatomical fixture: from hanging fingers, flexion approaches the palm's
// inner contact point. An unconverted X position makes this assertion fail.
for (let finger=0;finger<4;finger++) {
  const tips=[];
  for (const side of ['right','left']) {
    const prefix=`${side}_finger${finger}`, root=bedrockPoint(bones.get(prefix).pivot);
    const end=[...root]; let angle=0;
    for (const suffix of ['', '_mid','_tip']) {
      const b=bones.get(prefix+suffix), length=b.cubes[0].size[1];
      angle += bedrockRotation(idle[prefix+suffix].rotation)[2] * Math.PI/180;
      end[0] += length*Math.sin(angle); end[1] -= length*Math.cos(angle);
    }
    const contact=bedrockPoint(bones.get('right_hand').locators.r4_palm);
    if (side==='left') contact[0]*=-1;
    assert(Math.abs(end[0]-contact[0]) < Math.abs(root[0]-contact[0]), `${prefix}: tip must approach the palm`);
    assert(end[1]>root[1],`${prefix}: fingertip must fold above the knuckle`);
    tips.push(end);
  }
  close(tips[0][0],-tips[1][0]); close(tips[0][1],tips[1][1]); close(tips[0][2],tips[1][2]);
}
// Thumb's opposition must travel toward the fingers across the palm width.
const [x,y,z]=bedrockRotation(idle.right_thumb.rotation).map(v=>v*Math.PI/180);
const length=bones.get('right_thumb').cubes[0].size[1];
const displacementZ=-length*Math.cos(y)*Math.sin(x);
assert(displacementZ>0,'Thumb must oppose across the palm, not behind it');
console.log('PASS: eight fingers curl inward; mirrored fists and thumb match the approved film.');
