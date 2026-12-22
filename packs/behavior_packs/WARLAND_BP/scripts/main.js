import {notifyPlayer} from './chat-notice.js';
import { operator, applyOperator } from './operators.js';
import './past.js';
import './beta-end-portals.js';
import {registerPersonalHud} from './personal-hud.js';
import {registerGoals} from './global-goals.js';
import {configureRewards} from './rewards.js';
import {configureMarket} from './market-sales.js';
import {createCajeroBank} from './cajero-bank.js';
import './mob-hit-guard.js';
import {observeCombat} from './combat-report.js';
import {registerForgePowers} from './forge-powers.js';
import {registerJavaCombat} from './java-combat.js';
import {canAccess,teamFor,zoneAt} from './core.js';
import {registerWildGate} from './wild-portal.js';
import {inSanctuary} from './sanctuary.js';
import './heart-death.js';
import './spawn-polish-bootstrap.js';
import './beta-feedback-bootstrap.js';
import './insurance-preview.js';
import {registerApagavelasSafety} from './apagavelas-safety-bridge.js';
import {registerThermalSafety} from './thermal-safety-bridge.js';
import { world, system, Player, GameMode } from "@minecraft/server";
import { initializeWarcoinSidebar, updateWarcoinSidebar, pendingWarcoinChange, forgetWarcoinSidebar, pruneWarcoinSidebar } from './warcoins-sidebar.js';
import { CONFIG, newPlayer, count, creditTime } from "./core.js";
import { registerCommands } from "./commands.js";
import { registerSecurity } from "./security.js";
import { createWarland3 } from "./warland3/runtime.js";
import { registerRoots } from './root-runtime.js';
import { registerForge } from './root-forge.js';
import { createInventoryMenu } from './inventory-menu.js';
import { registerTeamChat } from './team-chat.js';
import { registerLobbyProtection } from './lobby-protection.js';
import { registerPlayerPresentation } from './player-presentation.js';
import { registerTotemAnnouncements } from './totem-announcement.js';
import { registerPolishItems } from './polish-items.js';
const records = new Map();
const teams = [];
const sessions = new Map();
let ready = false;
registerWildGate((x,z)=>!ready||!!zoneAt(teams,'minecraft:overworld',x,z,CONFIG.bufferBlocks));
let activatedAt = 0;
let nextId = 0;
const teamChatAvailable = registerTeamChat(teams, () => ready);
registerLobbyProtection();
const presentation=registerPlayerPresentation(teams, () => ready);
registerTotemAnnouncements();
registerPolishItems();
const isAdmin = (p) => operator(p);
const persistPlayer = (p) => world.setDynamicProperty(`warland:p_${p.id}`, JSON.stringify(p));
const persistTeam = t => {
    world.setDynamicProperty(`warland:t_${t.id}`, JSON.stringify(t));
    presentation.schedule();
};
const warn = (message) => console.warn(`[WARLAND] ${message}`);
function audit(action, player, detail) { console.warn(`[WARLAND_AUDIT] ${JSON.stringify({ at: Date.now(), action, player, detail })}`); }
function message(p, text, priority) { try {
    if (priority === 'important') return notifyPlayer(p, text);
    p.sendMessage(`§6WARLAND §r${text}`);
}
catch { } }
const warland3 = createWarland3({ ready: () => ready, recordFor, records, teams, persistPlayer, message, audit });
export const rootDay = () => ready ? warland3.getPlayDay() : 0;
registerRoots(teams,rootDay);
registerForge(teams,rootDay);
registerPersonalHud(p=>{if(!ready)return;const id=p.getDynamicProperty('warland:player_id');return typeof id==='string'?warland3.repo.get(id):undefined;});
registerGoals();
configureRewards({ready:()=>ready,w3:warland3,persistPlayer});
configureMarket({ready:()=>ready,w3:warland3,persistPlayer,message});
const cajeroBank=createCajeroBank({ready:()=>ready,recordFor,persistPlayer,message,w3:warland3});
const inventoryMenu = createInventoryMenu({ ready: () => ready, recordFor, records, teams, w3: warland3, message, teamChatAvailable });
export function syncJourneyJournal(p){
    if (ready && p.isValid) inventoryMenu.giveItems(p);
}
function recordFor(p) {
    let id = p.getDynamicProperty("warland:player_id");
    if (!id) {
        // Do not rely on the counter alone after restoring an older world.
        const present=new Set(world.getAllPlayers().map(player=>player.getDynamicProperty("warland:player_id")));
        do {
            if (!Number.isSafeInteger(nextId) || nextId<0 || nextId>=Number.MAX_SAFE_INTEGER)
                throw Error('Revisa el contador de jugadores.');
            id = String(++nextId);
        } while(records.has(id) || present.has(id) || world.getDynamicProperty("warland3:account_"+id)!==undefined);
        world.setDynamicProperty("warland:next_id", nextId);
        p.setDynamicProperty("warland:player_id", id);
    } else if (/^[1-9][0-9]*$/.test(id) && Number.isSafeInteger(+id) && +id>nextId) {
        nextId=+id;
        world.setDynamicProperty("warland:next_id",nextId);
    }
    let record = records.get(id);
    if (!record) {
        record = newPlayer(id, p.name, Date.now());
        records.set(id, record);
    }
    record.name = p.name;
    return record;
}
function account(p, now = Date.now()) {
    const session = sessions.get(p.id);
    if (!session)
        return;
    // Un PC suspendido no genera saldo. Los intervalos normales conservan milisegundos.
    const start = Math.max(session.last, now - 10000), survival = p.getGameMode() === GameMode.Survival;
    creditTime(session.record, start, now, survival, false);
    const earned = warland3.sync(p, Math.max(0, now - start), now);
    session.last = now;
    if (earned)
        message(p, `§e+${earned} WC por tiempo · Saldo: ${session.record.coins}.`);
    persistPlayer(session.record);
}
function join(p) {
    if (sessions.has(p.id))
        return;
    applyOperator(p);
    const r = recordFor(p);
    count(r, "joins", 1, Date.now());
    r.lastSeen = Date.now();
    warland3.ensure(p);
    updateWarcoinSidebar(r);
    warland3.health.restore(p, true);
    inventoryMenu.giveItems(p);
    p.onScreenDisplay.setActionBar('');
    sessions.set(p.id, { record: r, last: Date.now() });
    if (isAdmin(p)) {
        if (!r.adminInitialized) {
            if(world.getDynamicProperty('warland:beta_fresh_start_v1')!==true)p.setGameMode(GameMode.Creative);
            r.adminInitialized = true;
            if(world.getDynamicProperty('warland:beta_fresh_start_v1')!==true)message(p, "Primera entrada: creativo. Después se guarda tu modo.");
        }
    }
    persistPlayer(r);
    audit("join", p.name, isAdmin(p) ? "admin" : "player");
}
function exportData() {
    warland3.exportEconomy();
    console.warn(`[WARLAND_EXPORT] ${JSON.stringify({ kind: "meta", schema: 1, at: Date.now(), activatedAt, config: CONFIG, teams })}`);
    for (const p of records.values())
        console.warn(`[WARLAND_EXPORT] ${JSON.stringify({ kind: "player", schema: 1, at: Date.now(), player: p })}`);
    console.warn(`[WARLAND_EXPORT] ${JSON.stringify({ kind: "end", schema: 1, at: Date.now(), count: records.size })}`);
}
function rules() {
    world.gameRules.doFireTick = false;
    world.gameRules.mobGriefing = false;
    world.gameRules.tntExplodes = true;
    world.gameRules.respawnBlocksExplode = true;
    world.gameRules.showCoordinates = true;
}
world.afterEvents.worldLoad.subscribe(() => {
    try {
        for (const key of world.getDynamicPropertyIds()) {
            if (key.startsWith("warland:p_")) {
                const r = JSON.parse(world.getDynamicProperty(key));
                records.set(r.id, r);
            }
            if (key.startsWith("warland:t_")) {
                const t = JSON.parse(world.getDynamicProperty(key));
                if (t.members.length)
                    teams.push(t);
            }
        }
        nextId = Number(world.getDynamicProperty("warland:next_id") ?? 0);
        for (const id of records.keys())
            if (/^[1-9][0-9]*$/.test(id) && Number.isSafeInteger(+id)) nextId=Math.max(nextId,+id);
        activatedAt = Number(world.getDynamicProperty("warland:activated_at") ?? Date.now());
        world.setDynamicProperty("warland:activated_at", activatedAt);
        rules();
        warland3.initialize();
        initializeWarcoinSidebar([...records.values()].map(r => ({ ...r, coins: warland3.repo.get(r.id).balance })));
        ready = true;
        for (const p of world.getAllPlayers())
            join(p);
        exportData();
        warn("Core 0.4.2 cargado; menú de inventario, misiones, economía, corazones persistentes y territorios activos.");
    }
    catch (e) {
        warn(`ERROR DE INICIALIZACIÓN: ${String(e)}`);
    }
});
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => { if (initialSpawn)
    system.run(() => { if (ready && player.isValid)
        join(player); }); });
world.beforeEvents.playerLeave.subscribe(({ player }) => {
    const session = sessions.get(player.id);
    if (!session)
        return;
    const now = Date.now();
    const survival = player.getGameMode() === GameMode.Survival;
    const start = Math.max(session.last, now - 10000);
    creditTime(session.record, start, now, survival, false);
    const externalDelta = pendingWarcoinChange(session.record);
    sessions.delete(player.id);
    // La identidad, la ubicación y el modo ya no son accesibles tras abandonar.
    system.run(() => { warland3.importScoreboard(session.record, externalDelta); warland3.finishSession(session.record, now, Math.max(0, now - start)); persistPlayer(session.record); forgetWarcoinSidebar(session.record.id); exportData(); });
});
system.runInterval(() => {
    if (!ready)
        return;
    pruneWarcoinSidebar();
    for (const p of world.getAllPlayers()) {
        try {
            if (!sessions.has(p.id))
                join(p);
            // El Pasado uses Adventure for its guided visit. The lobby already
            // protects its blocks separately. Never demote creative or spectators.
            if (p.getGameMode()===GameMode.Adventure &&
                (p.dimension.id==='minecraft:the_end'||inSanctuary(p.dimension.id,p.location)) &&
                !p.hasTag('warland_heart_spectator') && !p.hasTag('warland_lobby_cinematic') &&
                !p.hasTag('warland_past_film') && !p.getDynamicProperty('warland:heart_death_v1'))
                p.setGameMode(GameMode.Survival);
            account(p);
            const r = sessions.get(p.id).record;
            updateWarcoinSidebar(r);
        }
        catch (e) {
            warn(`Error de jugador: ${String(e)}`);
        }
    }
}, 20);
system.runInterval(() => { if (ready) {
    rules();
    exportData();
} }, 1200);
registerSecurity({ teams, ready: () => ready, isAdmin });
const combatOptions={ready:()=>ready,sameTeam:(a,b)=>{const t=teamFor(teams,a.getDynamicProperty('warland:player_id'));return !!t&&t.members.includes(b.getDynamicProperty('warland:player_id'));},canAttack:(a,b)=>!inSanctuary(b.dimension.id,b.location)&&canAccess(teams,a.getDynamicProperty('warland:player_id'),b.dimension.id,b.location.x,b.location.z,0)};
export const forgePowers=registerForgePowers(combatOptions);
const observedJava=registerJavaCombat({...combatOptions,onHit:forgePowers.landed});
observeCombat({ready:()=>ready,day:rootDay,java:observedJava});
world.afterEvents.playerBreakBlock.subscribe(e => {
    if (ready && e.player.getGameMode() === GameMode.Survival) {
        const r = recordFor(e.player);
        count(r, "broken", 1, Date.now());
        persistPlayer(r);
    }
});
world.afterEvents.playerPlaceBlock.subscribe(e => {
    if (ready && e.player.getGameMode() === GameMode.Survival) {
        const r = recordFor(e.player);
        count(r, "placed", 1, Date.now());
        persistPlayer(r);
    }
});
world.afterEvents.entityDie.subscribe(e => {
    if (!ready)
        return;
    if (e.deadEntity instanceof Player) {
        const r = recordFor(e.deadEntity);
        count(r, "deaths", 1, Date.now());
        persistPlayer(r);
    }
    const killer = e.damageSource.damagingEntity;
    if (killer instanceof Player && killer.id !== e.deadEntity.id && killer.getGameMode() === GameMode.Survival) {
        const r = recordFor(killer);
        count(r, e.deadEntity instanceof Player ? "kills" : "mobs", 1, Date.now());
        persistPlayer(r);
    }
});
registerCommands({ teams, records, recordFor, persistTeam, message, audit, ready: () => ready, exportData: () => { for (const p of world.getAllPlayers())
        account(p); exportData(); } });
system.runInterval(() => { if (ready)
    for (const p of world.getAllPlayers())
        try {
            warland3.ensure(p);
        }
        catch (e) {
            warn(String(e));
        } }, 1);
//# sourceMappingURL=main.js.map
registerThermalSafety(teams,()=>ready,6);
registerApagavelasSafety(teams,()=>ready);
