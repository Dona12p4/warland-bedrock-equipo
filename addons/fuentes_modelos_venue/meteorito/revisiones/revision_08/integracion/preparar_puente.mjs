// Solo genera una copia de estudio. Nunca escribe en addon/.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const out=import.meta.dirname;
const source=path.resolve(out,'../../../../../addon/behavior_packs/scripts/events/meteor/AdaptiveCraterPlan.js');
const original=fs.readFileSync(source,'utf8');
const sha=text=>createHash('sha256').update(text).digest('hex');
const expected='68c8d44ffe3252f3b98b157eeb4f673b7d3d1f03a21abfe2c871ab1b4b4a42ec';
if(sha(original)!==expected)throw Error('Cambió el planner base. Revisar la caracterización antes de regenerar el puente.');
const edits=[
 ['export function adaptiveCraterPlan(slot, samples, environmentHint, rounded = false, fullBody = false) {',
  'export function adaptiveCraterPlan(slot, samples, environmentHint, rounded = false, fullBody = false, bodyFactory) {'],
 ['const body = rounded ? roundedBodyPlan(slot, virtual, environmentHint, craterSurveyCells(), fullBody) : surfaceBodyPlan(slot, virtual, environmentHint, craterSurveyCells());',
  'const body = bodyFactory ? bodyFactory(slot, virtual, environmentHint) : rounded ? roundedBodyPlan(slot, virtual, environmentHint, craterSurveyCells(), fullBody) : surfaceBodyPlan(slot, virtual, environmentHint, craterSurveyCells());'],
];
let text=original;
for(const [before,after] of edits){
 if(text.split(before).length!==2)throw Error('Sustitución no única: '+before);
 text=text.replace(before,after);
}
const imports=[];
text=text.replace(/from '([^']+)'/g,(_match,specifier)=>{
 const target=path.resolve(path.dirname(source),specifier);
 const relative=path.relative(out,target);imports.push({before:specifier,after:relative});
 return `from '${relative}'`;
});
text='// GENERADO por preparar_puente.mjs; no mantener cambios manuales.\n// Solo estudio R8, no está importado por el addon.\n'+text;
fs.writeFileSync(path.join(out,'FracturedCraterBridge.mjs'),text);
fs.writeFileSync(path.join(out,'puente_procedencia.json'),JSON.stringify({base:path.relative(out,source),baseSha256:sha(original),bridgeSha256:sha(text),edits,imports},null,2)+'\n');
console.log('Puente de estudio reproducido; base '+expected);
