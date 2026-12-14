import {system,world} from '@minecraft/server';

const STATE='warland:activa';
const PREFIX='warland:siren_on_';
const RADIUS=192, R2=RADIUS*RADIUS;
const address=b=>PREFIX+b.dimension.id.replace(':','_')+'_'+[b.x,b.y,b.z].join('_');
const center=b=>({x:b.x+.5,y:b.y+.75,z:b.z+.5});
const cell=(dim,x,z)=>dim+'|'+Math.floor(x/RADIUS)+'|'+Math.floor(z/RADIUS);
const motors=new Map(), grid=new Map(), audible=new Set();

// The motor is a private non-spatial loop. Attenuate it here instead of
// letting the short-range block sound cull a client hundreds of blocks away.
export function sirenGain(distance){
    const t=Math.min(1,Math.max(0,(distance-8)/(RADIUS-8)));
    return Math.min(1,(1-t)*(1+.28*t));
}
function stopVoice(voice,fade=true){
    const close=()=>{try{voice.handle.stop()}catch{/* listener left */}};
    if(fade)try{
        voice.handle.fade(.26,0);
        system.runTimeout(close,6);
        return;
    }catch{}
    close();
}
function remove(id){
    const m=motors.get(id);
    if(!m)return;
    motors.delete(id);
    const bucket=grid.get(m.cell);
    bucket.delete(m);
    if(!bucket.size)grid.delete(m.cell);
    audible.delete(m);
    for(const v of m.voices.values())stopVoice(v);
    m.voices.clear();
    world.setDynamicProperty(id,undefined);
}
function remember(b,restored=false){
    const id=address(b);
    const existing=motors.get(id);
    if(existing){existing.last=system.currentTick;return existing}
    const {dimension,x,y,z}=b;
    const slot=cell(dimension.id,x,z);
    const m={id,dimension,at:{x,y,z},location:center(b),cell:slot,voices:new Map(),
        last:restored?-Infinity:system.currentTick};
    motors.set(id,m);
    if(!grid.has(slot))grid.set(slot,new Set());
    grid.get(slot).add(m);
    // Save only live relays. No ticking areas and no persistent player data.
    if(!restored)world.setDynamicProperty(id,JSON.stringify([dimension.id,x,y,z]));
    return m;
}
function stillPowered(m){
    if(system.currentTick-m.last<=12)return true;
    // Redstone freezes outside simulation. Carry its last known state until
    // the chunk can report a change, without loading it just for the sound.
    try{
        if(m.dimension.isChunkLoaded&&!m.dimension.isChunkLoaded(m.at))return true;
        const b=m.dimension.getBlock(m.at);
        if(!b)return true;
        return b.typeId==='warland:alarma'&&b.permutation.getState(STATE)===true;
    }catch{return true}
}
function updateVoice(m,p,gain){
    const voice=m.voices.get(p.id);
    if(voice){
        voice.seen=system.currentTick;
        if(Math.abs(voice.gain-gain)<.004)return;
        try{
            voice.handle.fade(.24,gain);
            voice.gain=gain;
            return;
        }catch{stopVoice(voice,false);m.voices.delete(p.id)}
    }
    try{
        const handle=p.playSound('warland.sirena.motor',{loopCount:-1,pitch:1,volume:gain});
        m.voices.set(p.id,{handle,gain,seen:system.currentTick});
        audible.add(m);
    }catch{/* retry on the next pass after a dimension transition */}
}
function refresh(){
    if(!motors.size)return;
    const checked=new Set();
    for(const p of world.getAllPlayers()){
        if(!p.isValid)continue;
        const at=p.location,dim=p.dimension.id;
        for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){
            const bucket=grid.get(cell(dim,at.x+x*RADIUS,at.z+z*RADIUS));
            if(!bucket)continue;
            for(const m of bucket){
                const loc=m.location;
                const d2=(at.x-loc.x)**2+(at.y-loc.y)**2+(at.z-loc.z)**2;
                if(d2>=R2)continue;
                if(!checked.has(m)){
                    if(!stillPowered(m)){remove(m.id);continue}
                    checked.add(m);
                }
                updateVoice(m,p,sirenGain(Math.sqrt(d2)));
            }
        }
    }
    for(const m of audible){
        for(const [id,v] of m.voices)if(v.seen!==system.currentTick){
            m.voices.delete(id);stopVoice(v);
        }
        if(!m.voices.size)audible.delete(m);
    }
}
function forget(player){
    for(const m of audible){
        const v=m.voices.get(player);
        if(v){m.voices.delete(player);stopVoice(v,false)}
        if(!m.voices.size)audible.delete(m);
    }
}
world.afterEvents.worldLoad.subscribe(()=>{
    for(const id of world.getDynamicPropertyIds()){
        if(!id.startsWith(PREFIX))continue;
        try{
            const [dim,x,y,z]=JSON.parse(world.getDynamicProperty(id));
            const b={dimension:world.getDimension(dim),x,y,z};
            if([x,y,z].every(Number.isInteger)&&address(b)===id)remember(b,true);
        }catch{/* ignore malformed or unavailable dimensions */}
    }
});
world.afterEvents.playerLeave.subscribe(e=>forget(e.playerId));
world.afterEvents.playerDimensionChange.subscribe(e=>forget(e.player.id));
world.afterEvents.playerSpawn.subscribe(e=>forget(e.player.id));
system.runInterval(refresh,5);

export function updateSiren(block,power){
    const powered=power>0;
    const changed=block.permutation.getState(STATE)!==powered;
    if(changed)block.setPermutation(block.permutation.withState(STATE,powered));
    if(!powered){remove(address(block));return}
    remember(block);
    if(changed)block.dimension.playSound('warland.sirena.arranque',center(block),{volume:1,pitch:1});
}
system.beforeEvents.startup.subscribe(({blockComponentRegistry})=>{
    blockComponentRegistry.registerCustomComponent('warland:sirena',{
        onRedstoneUpdate({block,powerLevel}){updateSiren(block,powerLevel)},
        onBreak({block}){remove(address(block))}
    });
    blockComponentRegistry.registerCustomComponent('warland:sirena_activa',{
        onTick({block}){
            if(!block.permutation.getState(STATE))return;
            if(block.getRedstonePower()===0)updateSiren(block,0);
            else remember(block);
        }
    });
});

export function sirenVoice(block,player){
    const voice=motors.get(address(block))?.voices.get(player.id);
    return voice?{id:voice.handle.id,event:voice.handle.soundEventId,gain:voice.gain}:undefined;
}
