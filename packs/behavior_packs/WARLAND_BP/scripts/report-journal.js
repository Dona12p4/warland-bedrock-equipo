import {world,system} from '@minecraft/server';

// Recent records survive local play even with the content log disabled.
// Each page is bounded by both row count and encoded length. No player scans.
const cache=new Map();
const limits={combat:512,security:128};
const prefix='warland:report_v1_';
const session=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
let run,seq=0,reported=false;
export function issue(error){
    if(reported)return;
    reported=true;
    console.warn('[WARLAND_REPORT_ERROR] '+String(error));
}
export function currentRun(){return run??=session()}
export function journal(kind,row){
    const group=prefix+kind+'_';
    const max=limits[kind];
    if(!max)throw new Error('Invalid journal');
    let state=cache.get(kind);
    if(!state){
        const page=Number(world.getDynamicProperty(group+'cursor')??0);
        const entries=JSON.parse(world.getDynamicProperty(group+page%max)??'[]');
        state={page,entries};
        cache.set(kind,state);
    }
    const next=[...state.entries,row];
    const payload=JSON.stringify(next);
    // Worst case three UTF-8 bytes per UTF-16 unit.
    if(next.length<=16&&payload.length<10000){
        world.setDynamicProperty(group+state.page%max,payload);
        state.entries=next;
    }else{
        const single=JSON.stringify([row]);
        if(single.length>=10000)throw new Error('Oversized journal entry');
        const page=state.page+1;
        world.setDynamicProperty(group+page%max,single);
        world.setDynamicProperty(group+'cursor',page);
        state.page=page;
        state.entries=[row];
    }
}
export function recordCombat(hit){
    const entry={schema:3,category:'combat',run:currentRun(),seq:++seq,...hit};
    try{journal('combat',entry)}catch(error){issue(error)}
    console.warn('[WARLAND_AUDIT] '+JSON.stringify(entry));
}
export function recordSecurity(event){
    // The original console stream stays synchronous, including in restricted events.
    const entry={...event,run:currentRun(),seq:++seq};
    const json=JSON.stringify(entry);
    console.warn('[WARLAND_AUDIT] '+json);
    system.run(()=>{try{journal('security',JSON.parse(json))}catch(error){issue(error)}});
}
