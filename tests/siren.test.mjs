import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';

const file='packs/behavior_packs/WARLAND_Lobby_BP/scripts/siren.js';
function fixture(props=new Map()){
    const hooks={},active=[],after={},jobs=[],events=[],players=[],blocks=new Map();
    const system={currentTick:0,runTimeout(f,n){jobs.push([this.currentTick+n,f])},
        runInterval(f,n){hooks.interval=n;hooks.sweep=f},
        beforeEvents:{startup:{subscribe:f=>f({blockComponentRegistry:{registerCustomComponent:(k,v)=>hooks[k]=v}})}}};
    const dim={id:'minecraft:overworld',loaded:true,isChunkLoaded(){return this.loaded},
        getBlock(at){return blocks.get(at.x)??{typeId:'minecraft:air'}},
        playSound(event){events.push(event)}};
    const world={afterEvents:new Proxy({},{get:(_,name)=>({subscribe:f=>after[name]=f})}),
        getAllPlayers:()=>players,getDimension:id=>{assert.equal(id,dim.id);return dim},
        getDynamicPropertyIds:()=>[...props.keys()],getDynamicProperty:id=>props.get(id),
        setDynamicProperty:(id,v)=>v===undefined?props.delete(id):props.set(id,v)};
    vm.runInNewContext(fs.readFileSync(file,'utf8').replace(/^import .*$/gm,'').replaceAll('export ',''),{system,world});
    after.worldLoad();
    const add=(id,x=2.5)=>{const p={id,isValid:true,dimension:dim,location:{x,y:70.75,z:4.5},
        playSound(sound,options){
            const v={id,sound,options,level:options.volume,stop(){this.stopped=true},
                fade(d,volume){this.level=volume;this.fading=d}};
            active.push(v);return v;
        }};players.push(p);return p};
    function create(x=2){
        let powered=false;
        const block={x,y:70,z:4,dimension:dim,typeId:'warland:alarma',
            permutation:{getState(){return powered},withState(k,v){return v}},
            setPermutation(v){powered=v},getRedstonePower(){return powered?15:0}};
        blocks.set(x,block);
        const c=hooks['warland:sirena'];
        return {block,power(level){c.onRedstoneUpdate({block,powerLevel:level})},
            tick(){hooks['warland:sirena_activa'].onTick({block})},destroy(){c.onBreak({block});blocks.delete(x)}};
    }
    function advance(ticks,...alarms){
        for(let i=0;i<ticks;i++){
            const t=++system.currentTick;
            if(t%4===0)for(const a of alarms)a.tick();
            if(t%hooks.interval===0)hooks.sweep();
            for(const [at,fn] of jobs)if(at===t)fn();
        }
    }
    return {players,add,active,after,create,advance,props,events,dim};
}

test('one hour of redstone, late listeners and a gradual motor-only stop',()=>{
    const f=fixture(),a=f.create();a.power(15);f.advance(60,a);
    assert.equal(f.active.length,0);
    f.add('one');f.advance(12,a);a.power(4);f.advance(72000,a);
    assert.equal(f.active.length,1);assert(!f.active[0].stopped);
    f.add('two');f.advance(12,a);assert.equal(f.active.length,2);
    f.players.shift();f.advance(12,a);assert(f.active[0].stopped);assert(!f.active[1].stopped);
    a.power(0);const v=f.active[1];
    assert.equal(v.fading,.26);assert.equal(v.level,0);
    f.advance(5);assert(!v.stopped);f.advance(1);assert(v.stopped);
    assert.deepEqual(f.events,['warland.sirena.arranque']);
    assert(f.active.every(v=>v.sound==='warland.sirena.motor'&&v.options.loopCount===-1));
    assert.equal(f.props.size,0);
});
test('a power cycle cannot cancel a different alarm or a new voice at the same position',()=>{
    const f=fixture(),a=f.create(),b=f.create(5);
    f.add('one');a.power(1);b.power(14);f.advance(5,a,b);
    a.power(0);a.power(12);f.advance(12,a,b);
    assert.deepEqual(f.active.map(x=>!!x.stopped),[true,false,false]);
    b.destroy();f.advance(6,a);assert(f.active[1].stopped);assert(!f.active[2].stopped);
    a.block.getRedstonePower=()=>0;f.advance(12,a);assert(f.active[2].stopped);
    assert.equal(f.props.size,0);
});
test('leaving, changing dimension and respawning discard the old handle',()=>{
    const f=fixture(),a=f.create(),p=f.add('abc');a.power(8);f.advance(5,a);
    for(const e of ['playerSpawn','playerDimensionChange','playerLeave']){
        f.after[e]({player:p,playerId:p.id});assert(f.active.at(-1).stopped);
        f.advance(16,a);assert(!f.active.at(-1).stopped);
    }
    assert.equal(f.active.length,4);
});
test('12 chunks in either direction, smooth gain in one instance, same dimension only',()=>{
    const f=fixture(),a=f.create(-2),p=f.add('near',-1.5),q=f.add('other',-1.5);
    q.dimension={id:'minecraft:nether'};
    a.power(15);f.advance(5,a);assert.equal(f.active.length,1);
    const v=f.active[0];assert.equal(v.level,1);
    for(const d of [16,80,160,191]){
        const prev=v.level;p.location.x=d-1.5;f.advance(5,a);
        assert(v.level>0&&v.level<prev);
    }
    p.location.x=-192.5;f.advance(5,a);assert(!v.stopped);assert.equal(f.active.length,1);
    p.location.x=-193.5;f.advance(12,a);assert(v.stopped);
    p.location.x=-1.5;f.advance(5,a);assert.equal(f.active[1].level,1);
});
test('unloaded active relay is remembered across reload and pruned on seeing air',()=>{
    const f=fixture(),a=f.create();a.power(2);f.dim.loaded=false;
    f.advance(45);f.add('far',162.5);f.advance(10);assert.equal(f.active.length,1);
    const g=fixture(f.props);g.dim.loaded=false;g.add('joined',162.5);g.advance(50);
    assert.equal(g.active.length,1);assert(!g.active[0].stopped);assert.equal(g.events.length,0);
    g.dim.loaded=true;g.advance(12);
    assert(g.active[0].stopped);assert.equal(g.props.size,0);
});
