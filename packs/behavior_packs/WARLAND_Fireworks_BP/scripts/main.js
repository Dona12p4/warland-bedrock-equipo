import {world, system, Player, GameMode, CommandPermissionLevel, CustomCommandStatus, MolangVariableMap} from '@minecraft/server';
import {anniversary, partyCenters, finalNight, SHOTS, GAP} from './schedule.js';

const ITEM = 'hog:confetti_gun';
const ROCKET = 'hog:new_years_firework';
const YEAR_KEY = 'warland:fireworks_year_v1';
const OVERWORLD = 'minecraft:overworld';
const shows = new Set();
let permitted = () => false;
export function registerFestivalAccess(check) { permitted = check; }

function confetti({source, itemStack}) {
    if (!(source instanceof Player) || itemStack?.typeId !== ITEM) return;
    const slot = source.selectedSlotIndex;
    const inv = source.getComponent('minecraft:inventory')?.container;
    if (!inv || inv.getItem(slot)?.typeId !== ITEM) return;
    const from = source.getHeadLocation(), dir = source.getViewDirection();
    const at = {x:from.x + dir.x, y:from.y + dir.y, z:from.z + dir.z};
    const vars = new MolangVariableMap();
    vars.setVector3('variable.dir', dir);
    source.dimension.spawnParticle('hog:confetti_emitter_gun', at, vars);
    source.dimension.playSound('random.party', from, {volume:0.75});
    if (source.getGameMode() === GameMode.Creative) return;
    const held = inv.getItem(slot);
    if (held?.typeId !== ITEM) return;
    if (held.amount === 1) inv.setItem(slot, undefined);
    else {
        held.amount -= 1;
        inv.setItem(slot, held);
    }
}

// Decorative only. A native timer also cleans up rockets unloaded during the show.
function launch(dim, center, finale) {
    const a = Math.random() * Math.PI * 2;
    const r = finale ? 0 : 9 + 16 * Math.random();
    const x = Math.floor(center.x + Math.cos(a) * r), z = Math.floor(center.z + Math.sin(a) * r);
    let top;
    try { top = dim.getTopmostBlock({x,z}); } catch { return false; }
    if (!top || top.y + 42 >= dim.heightRange.max) return false;
    const point = {x:x + 0.5,y:top.y + 1.5,z:z + 0.5};
    const rocket = dim.spawnEntity(ROCKET,point);
    rocket.applyImpulse({x:0,y:finale ? 0.55 : 1,z:0});
    dim.playSound('firework.launch',point);
    system.runTimeout(() => {
        if (!rocket.isValid) return;
        try {
            const at = rocket.location;
            dim.spawnParticle(finale ? 'hog:confetti_emitter' : 'hog:firework_emitter',at);
            dim.playSound(finale ? 'firework.large_blast' : 'firework.blast',at,{volume:2});
            dim.playSound('firework.twinkle',at,{volume:1.5});
        } finally {
            if (rocket.isValid) rocket.triggerEvent('hog:despawn');
        }
    },40);
    return true;
}

function start(dim, center) {
    if ([...shows].some(s => Math.hypot(s.x-center.x,s.z-center.z)<64)) return false;
    const origin = {x:center.x,y:center.y,z:center.z};
    shows.add(origin);
    let shot = 0;
    function fire() {
        try {
            // Check five times per ten seconds and cancel empty sites.
            if (shot%10===0 && !dim.getPlayers({location:origin,maxDistance:96}).length) {
                shows.delete(origin);
                return;
            }
            launch(dim,origin,shot===SHOTS-1);
            if (++shot<SHOTS) system.runTimeout(fire,GAP);
            else system.runTimeout(()=>shows.delete(origin),45);
        } catch (error) {
            shows.delete(origin);
            console.warn('[WARLAND_FIREWORKS] '+String(error));
        }
    }
    fire();
    return shows.has(origin);
}

system.beforeEvents.startup.subscribe(({itemComponentRegistry,customCommandRegistry})=>{
    itemComponentRegistry.registerCustomComponent(ITEM,{onUse:confetti});
    customCommandRegistry.registerCommand({
        name:'warland:fiesta',description:'Inicia los fuegos artificiales en tu ubicación',
        permissionLevel:CommandPermissionLevel.GameDirectors,cheatsRequired:false
    }, origin=>{
        const p=origin.sourceEntity;
        if (!(p instanceof Player) || !permitted(p)) return {status:CustomCommandStatus.Failure,message:'Solo administradores de WARLAND.'};
        if (p.dimension.id!==OVERWORLD) return {status:CustomCommandStatus.Failure,message:'Usa el comando en el mundo normal.'};
        system.run(()=>{
            if (!p.isValid || !permitted(p) || p.dimension.id!==OVERWORLD) return;
            if (!start(p.dimension,p.location)) p.sendMessage('Ya hay una fiesta cerca.');
        });
        return {status:CustomCommandStatus.Success};
    });
});

world.beforeEvents.playerInteractWithBlock.subscribe(e=>{
    if (e.block.typeId!=='minecraft:bed' || e.block.dimension.id!==OVERWORLD) return;
    if (!finalNight(world.getDay(),world.getTimeOfDay())) return;
    e.cancel=true;
    const p=e.player;
    if (e.isFirstEvent) system.run(()=>{if (p.isValid) p.sendMessage('La fiesta empieza a medianoche.');});
});

// Bedrock world days, independent of the manual WARLAND story calendar.
system.runInterval(()=>{
    const year=anniversary(world.getDay(),world.getTimeOfDay());
    if (!year || world.getDynamicProperty(YEAR_KEY)===year) return;
    const dim=world.getDimension('overworld'), players=dim.getPlayers();
    if (!players.length) return;
    world.setDynamicProperty(YEAR_KEY,year);
    for (const p of players) p.sendMessage('§6¡Feliz año '+year+' de Minecraft!');
    for (const center of partyCenters(players.map(p=>p.location))) start(dim,center);
},20);
