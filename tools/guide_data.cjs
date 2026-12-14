// Export the very same rows and chapters used on the playing client's form.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),src=path.join(root,'packs/behavior_packs/WARLAND_BP/scripts');
const scope=vm.createContext({});
for(const f of ['forge-metals','guide-events','bitacora-guide','guide-recipes','guide-visual','guide-links','bitacora']){
 const js=fs.readFileSync(path.join(src,f+'.js'),'utf8').replace(/^import .+\r?\n/gm,'').replace(/\bexport /g,'');
 vm.runInContext(js,scope,{filename:f+'.js'});
}
// Use the same unlocked reference graph for the standalone reading edition.
const data=vm.runInContext(`({groups,extras:guideIndex().extras.map(r=>({...r,...guideIndex().read(r.id)})),rows:entries.map(([id,title,body,icon,grid])=>({
 id,title,body,icon,...guideIndex().read(id),grid:!!grid,chapter:category(id),date:CALENDAR[id],basic:available(1).some(([key])=>key===id)
}))})`,scope);
data.diagrams=vm.runInContext(`(()=>{
 const {byId}=guideIndex(), result={},pending=[...byId.keys()],seen=new Set();
 while(pending.length){
  const k=pending.pop();
  if(seen.has(k))continue;
  seen.add(k);
  const d=guideDiagram(k,byId,()=>true,true);
  if(!d)continue;
  result[k]=d;
  for(const c of d.cells)if(c.view==='build')pending.push(c.id);
 }
 return result;
})()`,scope);
if(require.main===module)fs.writeFileSync(process.argv[2],JSON.stringify(data,null,2));
module.exports=data;
