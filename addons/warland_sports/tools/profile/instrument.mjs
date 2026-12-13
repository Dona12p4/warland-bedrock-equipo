import ts from '../../node_modules/typescript/lib/typescript.js';
import {readFileSync,writeFileSync,readdirSync,mkdirSync,cpSync,existsSync,realpathSync,lstatSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createProfiler} from './helper.mjs';

const APIS=new Set(['getPlayers','getAllPlayers','getEntities','getDynamicProperty','setDynamicProperty','setActionBar']);
const MARK='/* WARLAND_PROFILE_COPY_V1 */';
const PREFIX='globalThis.__warlandProfileV1';
export function instrument(source,filename,{initialEnabled=false}={}) {
  if(source.includes(MARK))throw Error('El archivo ya está instrumentado');
  const ast=ts.createSourceFile(filename,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
  const inserts=[];let sites=0,callbacks=0,skippedOptional=0,skippedSuspension=0;
  function add(at,text,priority){inserts.push({at,text,priority});}
  function suspends(node){
    // The thunk changes lexical async/generator context. Nested function bodies
    // retain their own context, so only suspension in this expression matters.
    if(ts.isFunctionLike(node))return false;
    if(ts.isAwaitExpression(node)||ts.isYieldExpression(node))return true;
    return Boolean(ts.forEachChild(node,suspends));
  }
  function visit(node){
    if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)) {
      const method=node.expression.name.text;
      const line=ast.getLineAndCharacterOfPosition(node.getStart(ast)).line+1;
      if(APIS.has(method)||(method==='parse'&&node.expression.expression.getText(ast)==='JSON')) {
        // Wrapping a middle optional-chain node can break propagation to its parent.
        // These sites are explicitly excluded instead of changing short-circuit semantics.
        if(ts.isOptionalChain(node)||ts.isOptionalChain(node.expression))skippedOptional++;
        else if(suspends(node))skippedSuspension++;
        else {
          const label=JSON.stringify(`${filename}:${line}:${method}`);
          add(node.getStart(ast),`${PREFIX}.call(${label},()=> (`,1);
          add(node.end,'))',-1);sites++;
        }
      }
      if(method==='runInterval'&&node.arguments.length) {
        const arg=node.arguments[0];
        add(arg.getStart(ast),`${PREFIX}.callback(${JSON.stringify(`${filename}:${line}:interval`)},`,2);
        add(arg.end,')',-2);callbacks++;
      }
    }
    ts.forEachChild(node,visit);
  }
  visit(ast);
  let code=source;
  for(const edit of inserts.sort((a,b)=>b.at-a.at||b.priority-a.priority))code=code.slice(0,edit.at)+edit.text+code.slice(edit.at);
  code=`${MARK}\n${PREFIX} ??= (${createProfiler.toString()})({enabled:${initialEnabled}});\n${code}`;
  return {code,sites,callbacks,skippedOptional,skippedSuspension};
}

const CONTROL=`
import {system as __profileSystem} from '@minecraft/server';
import {setDummyTestsEnabled as __profileDummy, dummyTestsEnabled as __profileDummyRead} from './bedrock/TestDummyTools.js';
import {setUltimateByField as __profileC, ultimateByFieldEnabled as __profileCRead} from './ultimate/UltimateMode.js';
__profileSystem.afterEvents.scriptEventReceive.subscribe(event=>{
  if(event.id!=='warlandprofile:control')return;
  try{
    const [command,dumpId='manual']=event.message.trim().split(/\\s+/);
    const profiler=globalThis.__warlandProfileV1;
    if(command==='on'||command==='off')profiler.setEnabled(command==='on');
    else if(command==='reset')profiler.reset();
    else if(command==='flags'){
      const parts=event.message.trim().split(/\\s+/);
      if(!['0','1'].includes(parts[1])||!['0','1'].includes(parts[2]))throw Error('flags requiere dummy/C como 0 o 1');
      __profileDummy(parts[1]==='1');__profileC(parts[2]==='1');
      console.warn('WSPORT_PROFILE '+JSON.stringify({kind:'flags',dummy:__profileDummyRead(),modeC:__profileCRead(),tick:__profileSystem.currentTick}));return;
    }
    else if(command==='dump'){
      const snapshot=profiler.snapshot();
      for(const row of snapshot.rows)console.warn('WSPORT_PROFILE '+JSON.stringify({kind:'row',dumpId,...row}));
      console.warn('WSPORT_PROFILE '+JSON.stringify({kind:'end',dumpId,enabled:snapshot.enabled,droppedLabels:snapshot.droppedLabels,tick:__profileSystem.currentTick,clockResolutionMs:1}));
      return;
    }else return;
    console.warn('WSPORT_PROFILE '+JSON.stringify({kind:command,tick:__profileSystem.currentTick}));
  }catch(error){console.warn('WSPORT_PROFILE '+JSON.stringify({kind:'observer_error',message:String(error)}));}
});
`;

function walk(directory){return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(path.join(directory,entry.name)):[path.join(directory,entry.name)]);}
function realDestination(filename){
  let ancestor=filename;const missing=[];
  while(!existsSync(ancestor)){
    if(lstatSync(ancestor,{throwIfNoEntry:false}))throw Error('La salida contiene un enlace no resoluble');
    missing.unshift(path.basename(ancestor));ancestor=path.dirname(ancestor);
  }
  return path.join(realpathSync(ancestor),...missing);
}
function main(){
  const args=process.argv.slice(2);
  if(!args[1]||args.length>3||args[2]&&!['off','on'].includes(args[2]))throw Error('Uso: node instrument.mjs BASE COPIA_NUEVA [off|on]');
  const source=realpathSync(path.resolve(args[0])),output=realDestination(path.resolve(args[1]));
  if(output===source||output.startsWith(source+path.sep)||existsSync(output))throw Error('La salida debe ser nueva y quedar fuera de la base');
  mkdirSync(output,{recursive:true});
  for(const name of ['behavior_packs','resource_packs','tests','src','models_src'])cpSync(path.join(source,name),path.join(output,name),{recursive:true});
  for(const name of ['package.json','package-lock.json','tsconfig.json'])cpSync(path.join(source,name),path.join(output,name));
  const scripts=path.join(output,'behavior_packs/scripts'),report={source,output,initialMode:args[2]??'off',files:[]};
  for(const filename of walk(scripts).filter(n=>n.endsWith('.js'))) {
    const relative=path.relative(scripts,filename).split(path.sep).join('/');
    const result=instrument(readFileSync(filename,'utf8'),relative,{initialEnabled:args[2]==='on'});
    writeFileSync(filename,result.code+(relative==='main.js'?CONTROL:''));
    report.files.push({file:relative,sites:result.sites,callbacks:result.callbacks,skippedOptional:result.skippedOptional,skippedSuspension:result.skippedSuspension});
  }
  writeFileSync(path.join(output,'instrumentation.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({output,files:report.files.length,sites:report.files.reduce((n,f)=>n+f.sites,0),callbacks:report.files.reduce((n,f)=>n+f.callbacks,0),skippedOptional:report.files.reduce((n,f)=>n+f.skippedOptional,0),skippedSuspension:report.files.reduce((n,f)=>n+f.skippedSuspension,0)}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main();
