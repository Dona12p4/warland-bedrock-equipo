import {createReadStream} from 'node:fs';
import {createInterface} from 'node:readline';
const P='minecraft:player';
const player=t=>t===P;
const names=new Map(Object.entries({
    player:'Jugador',overworld:'Mundo normal',the_end:'End',nether:'Nether',zombie:'Zombi',skeleton:'Esqueleto',spider:'Araña',
    iron_chestplate:'Peto de hierro',iron_sword:'Espada de hierro',diamond_sword:'Espada de diamante',netherite_sword:'Espada de netherita',
    bow:'Arco',crossbow:'Ballesta',arrow:'Flecha',trident:'Tridente'
}));
const name=id=>String(id||'').replace(/minecraft:(\w+)/g,(_,key)=>names.get(key)||key).replaceAll('warland:','WL:').replaceAll('_',' ');
const labels={entityAttack:'Cuerpo a cuerpo',projectile:'Proyectil',entityExplosion:'Explosión',magic:'Magia',fall:'Caída',fire:'Fuego',fireTick:'Quemadura'};
const modes=m=>({survival:'Supervivencia',creative:'Creativo',adventure:'Aventura',spectator:'Espectador'})[String(m).toLowerCase()]||m||'Sin modo';
const gear=g=>(g||'').split('|').filter(Boolean).map(name).join(' / ')||'Sin armadura';
const mean=(n,d)=>d?n/d:null;
const quality=n=>n<10?'Pocos datos':'Comparar';
const numbers=x=>Number.isFinite(x);
const pvp=e=>player(e.src)&&player(e.dst);
const context=e=>[e.version,name(e.dim),[player(e.src)&&modes(e.mode),player(e.dst)&&modes(e.targetMode)].filter(Boolean).join(' / ')];
const skill=e=>e.sweep?'Barrido':(labels[e.cause]||e.cause);
function tool(e){
    if(e.weapon)return name(e.weapon);
    if(e.projectile)return name(e.projectile)+' (origen sin confirmar)';
    if(e.cause==='entityAttack')return player(e.src)?'Mano vacía':'Ataque directo';
    return labels[e.cause]||e.cause;
}
function bin(map,fields){
    const k=JSON.stringify(fields);
    if(!map.has(k))map.set(k,{fields,hits:0,hp:0,kills:0,crit:0,clocks:0,full:0,battles:new Set(),people:new Set(),
        lost:0,received:0,receivedHits:0,killed:0,ttk:0,finished:0,finishHits:0,one:0,peak:0});
    return map.get(k);
}
function strike(r,e,id,user){
    if(numbers(e.loss)){r.lost+=e.loss;r.measured=(r.measured||0)+1}
    r.battles.add(id);r.people.add(user);r.hits++;r.hp+=e.damage;r.peak=Math.max(r.peak,e.damage);
    if(e.kill)r.kills++;
    if(e.critical)r.crit++;
    if(numbers(e.charge)){r.clocks++;if(e.charge>.9)r.full++}
}
export async function readHits(file){
    const rows=[],seen=new Set();
    try{
        for await(const line of createInterface({input:createReadStream(file,{encoding:'utf8'}),crlfDelay:Infinity})){
            if(!line.includes('"combat"'))continue;
            let r;try{r=JSON.parse(line)}catch{continue}
            if(r.schema!==3||r.category!=='combat'||!r.run||!Number.isInteger(r.seq)||!numbers(r.at)||!numbers(r.tick)||!(r.damage>0)||!numbers(r.damage))continue;
            const id=r.run+':'+r.seq;if(seen.has(id))continue;
            seen.add(id);rows.push(r);
        }
    }catch(e){if(e.code!=='ENOENT')throw e}
    return rows.sort((a,b)=>a.at-b.at||a.seq-b.seq);
}
export function analyze(rows){
    const weapons=new Map(),armor=new Map(),creatures=new Map(),duels=new Map();
    let number=0;
    const details=[],matched=[];
    for(const e of rows){
        const A=player(e.src),V=player(e.dst);
        if(!A&&!V)continue;
        const ids=[e.actor,e.victim].sort();
        const key=JSON.stringify([e.run,e.version,e.dim,...ids]);
        let d=duels.get(key);
        if(!d||d.over||e.tick<d.last||e.tick-d.last>300){
            d={id:++number,first:e.tick,firstAt:e.at,last:e.tick,over:false,hits:0};
            duels.set(key,d);
        }
        d.last=e.tick;d.over=e.kill;
        matched.push({...e,duel:d.id});
        const elapsed=Math.max(0,(e.tick-d.first)/20);
        const kind=pvp(e)?(e.actor===e.victim?'Propio':'PvP'):e.src?'PvE':'Entorno';
        const ctx=context(e),set=gear(e.armor),weapon=tool(e),buffs=name(e.offense)||'Sin efectos',debuffs=name(e.defense)||'Sin efectos';
        if(A&&kind!=='Propio'&&!e.sweep&&(e.weapon||e.projectile||e.cause==='entityAttack')){
            const r=bin(weapons,[...ctx,kind,weapon,name(e.dst),set,skill(e),buffs,debuffs]);
            strike(r,e,d.id,e.actor);
            d.start??=e.tick;d.hits++;d.mixed ||= !!d.weapon&&d.weapon!==r;d.weapon=r;
            if(e.kill&&!d.mixed){r.finished++;r.ttk+=(e.tick-d.start)/20;r.finishHits+=d.hits;if(d.hits===1 && e.max>0 && e.before>=e.max)r.one++}
        }else if(A)d.mixed=true;
        if(V){
            const r=bin(armor,[...ctx,set,kind,name(e.src)||'Entorno',weapon,skill(e),debuffs,buffs]);
            strike(r,e,d.id,e.victim);
            if(numbers(e.max)&&e.max>0&&numbers(e.loss)){r.healthRatio=(r.healthRatio||0)+e.loss/e.max;r.received++}
        }
        if(kind==='PvE'&&A!==V){
            const r=bin(creatures,[...ctx,name(A?e.dst:e.src)]);
            r.battles.add(d.id);r.people.add(A?e.actor:e.victim);
            if(A){
                r.received+=e.damage;r.receivedHits++;
                if(e.kill)r.killed++;
            }else strike(r,e,d.id,e.victim);
            if(e.kill){r.ttk+=elapsed;r.finished++}
        }
        details.push([new Date(e.at-18000000),d.id,...ctx,e.day,kind,name(e.src)||'Entorno',name(e.dst),weapon,set,skill(e),
            e.damage,e.before,e.hp,e.max,e.kill?'Sí':'No',e.critical==null?'':e.critical?'Sí':'No',e.charge,e.distance,
            name(e.projectile),name(e.offense),name(e.defense),e.shield?'Sí':'',elapsed,A?e.actor:'',V?e.victim:'',e.loss??null]);
    }
    const groups=m=>[...m.values()].sort((a,b)=>b.battles.size-a.battles.size);
    return {
        weapons:groups(weapons).map(r=>[...r.fields,r.battles.size,r.people.size,r.hits,r.hp,mean(r.hp,r.hits),r.peak,r.kills,mean(r.finishHits,r.finished),mean(r.ttk,r.finished),r.finished,r.one,mean(r.crit,r.clocks),mean(r.full,r.clocks),mean(r.lost,r.measured),r.measured||0,quality(r.battles.size)]),
        armor:groups(armor).map(r=>[...r.fields,r.battles.size,r.people.size,r.hits,r.hp,mean(r.hp,r.hits),r.peak,mean(r.healthRatio,r.received),r.kills,mean(r.lost,r.measured),r.measured||0,quality(r.battles.size)]),
        creatures:groups(creatures).map(r=>[...r.fields,r.battles.size,r.people.size,r.hits,r.hp,mean(r.hp,r.hits),r.peak,r.kills,r.receivedHits,r.received,r.killed,mean(r.ttk,r.finished),mean(r.kills,r.finished),r.finished,mean(r.lost,r.measured),r.measured||0,quality(r.battles.size)]),
        pairs:comparisons(matched),details:details.slice(-2500).reverse()
    };
}

// Strict comparisons across different loadouts. Each reference uses only
// different items, the same enemy, game mode, effects and charge band.
export function comparisons(events){
    const buckets=new Map();
    const put=(kind,item,enemy,ctx,conditions,r)=>{
        const key=JSON.stringify([kind,enemy,...ctx,...conditions]);
        if(!buckets.has(key))buckets.set(key,new Map());
        const options=buckets.get(key);
        if(!options.has(item))options.set(item,{kind,item,enemy,ctx,conditions,attacks:0,sum:0,duels:new Set()});
        const g=options.get(item);g.attacks++;g.sum+=r.damage;g.duels.add(r.duel);
    };
    for(const r of events){
        const power=r.charge==null?'Sin dato':r.charge>.9?'Alta':r.charge>.5?'Media':'Baja';
        const ctx=context(r);
        const condition=[skill(r),power,r.critical?'Crítico':'Normal',name(r.offense)||'—',name(r.defense)||'—'];
        if(player(r.src)&&r.weapon&&!r.sweep&&r.actor!==r.victim)
            put('Arma',tool(r),name(r.dst),ctx,[gear(r.armor),...condition],r);
        if(player(r.dst)&&r.actor!==r.victim&&r.src)
            put('Armadura',gear(r.armor),name(r.src),ctx,[tool(r),...condition],r);
        if(!player(r.src)&&r.src&&player(r.dst))
            put('Criatura',name(r.src),'Jugador',ctx,[gear(r.armor),...condition],r);
    }
    const pairs=[];
    for(const options of buckets.values()){
        for(const g of options.values()){
            const others=[...options.values()].filter(v=>v!==g&&(g.kind!=='Armadura'||v.item==='Sin armadura'));
            if(!others.length)continue;
            const base=new Set(others.flatMap(o=>[...o.duels])).size;
            const h=others.reduce((s,o)=>s+o.attacks,0),total=others.reduce((s,o)=>s+o.sum,0);
            const count=g.duels.size,enough=count>=10&&base>=10;
            const delta=total>0?g.sum/g.attacks/(total/h)-1:null;
            const label=!enough?'Pocos datos':delta==null?'Sin referencia':g.kind==='Armadura'?'Daño recibido':delta>=.25?'Revisar daño alto':delta<=-.25?'Revisar daño bajo':'Sin alerta';
            pairs.push([g.kind,g.item,g.enemy,others.length===1?others[0].item:'Otros ('+others.length+')',count,base,g.sum/g.attacks,total/h,delta,label,...g.ctx,...g.conditions]);
        }
    }
    return pairs.sort((a,b)=>(a[9]==='Pocos datos')-(b[9]==='Pocos datos')||Math.abs(b[8])-Math.abs(a[8]));
}
