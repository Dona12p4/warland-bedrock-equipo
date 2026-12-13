/** Solo observación en copias; ninguna escritura en mundo/jugadores/entidades. */
export function createProfiler(options = {}) {
  let enabled = options.enabled === true;
  let droppedLabels = 0;
  const maximum = options.maxLabels ?? 512;
  const rows = new Map();
  const clock = options.clock ?? (() => Date.now());
  function stamp() { try { return clock(); } catch { return undefined; } }
  function record(label, started, result, failed) {
    try {
      options.beforeRecord?.();
      let row = rows.get(label);
      if (!row) {
        if (rows.size >= maximum) { droppedLabels++; return; }
        row = {label,calls:0,errors:0,durationMs:0,maxMs:0,arrays:0,returnedItems:0,undefinedReturns:0};
        rows.set(label,row);
      }
      row.calls++; if(failed)row.errors++;
      const ended=stamp();
      if(Number.isFinite(started)&&Number.isFinite(ended)) {
        const duration=Math.max(0,ended-started);row.durationMs+=duration;row.maxMs=Math.max(row.maxMs,duration);
      }
      if(!failed&&result===undefined)row.undefinedReturns++;
      // Bedrock query methods return native arrays. Do not inspect their entities.
      if(!failed&&Array.isArray(result)){row.arrays++;row.returnedItems+=result.length;}
    }catch { /* Diagnostic failures cannot replace a result or game exception. */ }
  }
  const api={
    setEnabled(value){enabled=value===true;},
    reset(){rows.clear();droppedLabels=0;},
    snapshot(){return {enabled,droppedLabels,clockResolutionMs:1,rows:[...rows.values()].map(row=>({...row}))};},
    call(label,action){
      if(!enabled)return action();
      const started=stamp();let result,failed=true;
      try { result=action();failed=false;return result; }
      finally { record(label,started,result,failed); }
    },
    callback(label,action){
      return function(...args){const receiver=this;return api.call(label,()=>Reflect.apply(action,receiver,args));};
    }
  };
  return api;
}
