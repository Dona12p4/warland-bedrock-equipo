// Consume the approved procedural model. No client files or external artwork.
const fs=require('fs'),path=require('path'),{chromium}=require('playwright'),esbuild=require('esbuild')
const source=path.resolve(process.argv[2],'fuente')
const sky=fs.readFileSync(path.join(source,'cielo.js'),'utf8')
const entry=`
import {world,elements,pigment,lamps} from './motor.js'
import {base} from './plaza.js'
import {hall,stalls} from './puestos.js'
import {portal,perimeter} from './cielo.js'
base();hall();stalls();portal();perimeter()
import {group,box as B,orient} from './motor.js'
const sides=[-1,1]
${sky.slice(sky.indexOf('function island('),sky.indexOf('export function skylands'))}
if(elements.length!==6670)throw Error('Unexpected drawing')
group('10  Horizonte')
airship(-38,27,-46)
for(const [x,y,z,r] of [[-31,5,-30,2.1],[37,21,-42,1.76],[39,6,-22,2.3],[-24,19,-44,1.25],[-38,-3,17,2.9],[35,-2,31,2.5],[-7,6,51,2.8],[-27,16,41,1.35],[4,-4,-54,3.25]])island(x,y,z,r)
window.design={elements,lamps,pigment}
`
const js=esbuild.buildSync({stdin:{contents:entry,resolveDir:source},nodePaths:process.env.NODE_PATH.split(path.delimiter),bundle:true,write:false,format:'iife'}).outputFiles[0].text
;(async()=>{
 const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true})
 try{
  const p=await b.newPage()
  await p.addScriptTag({content:js})
  const d=await p.evaluate(()=>window.design)
  if(d.elements.length<6800)throw Error('Unexpected design')
  d.elements=d.elements.map(([g,...args])=>[Number(g.slice(0,2)),...args.map(n=>typeof n==='number'?Number(n.toFixed(5)):n)])
  d.lamps=d.lamps.map(a=>a.slice(0,3).map(n=>+n.toFixed(3)))
  fs.writeFileSync('tools/mercado-cubos.json',JSON.stringify(d))
 } finally{await b.close()}
})()
