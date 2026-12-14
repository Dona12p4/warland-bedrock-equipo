import { world, CommandPermissionLevel, GameMode } from '@minecraft/server';
import { ADMIN_NAMES } from './core.js';

// Bound to Bedrock's persistent player ID. Never trust a nameTag, team or scoreboard.
const prefix = 'warland:operator_', applied = 'warland:command_grant_v1';
const director = CommandPermissionLevel.GameDirectors, modeKey='warland:op_prior_mode_v1';
export const owner = p => !!p && ADMIN_NAMES.includes(p.name.toLowerCase());
export const delegated = id => typeof world.getDynamicProperty(prefix+id) === 'string';
export const operator = p => !!p && (owner(p) || delegated(p.id));
export function requireAccess(p, ownersOnly=false) {
    if (!p?.isValid || !(ownersOnly ? owner(p) : operator(p)))
        throw Error(ownersOnly ? 'Solo los dos dueños pueden gestionar OP.' : 'Solo administradores autorizados.');
}
export function listOperators(p) {
    requireAccess(p,true);
    return world.getDynamicPropertyIds().filter(k=>k.startsWith(prefix))
        .map(k=>({id:k.slice(prefix.length),name:world.getDynamicProperty(k)}))
        .filter(row=>typeof row.name==='string');
}
const online = id => world.getAllPlayers().find(q=>q.isValid && q.id===id);
export function applyOperator(p) {
    if (owner(p)) {
        if (p.commandPermissionLevel < CommandPermissionLevel.Admin)
            p.commandPermissionLevel=CommandPermissionLevel.Admin;
        return;
    }
    if (delegated(p.id)) {
        // Never promote a delegated player to Admin (/op). Preserve unrelated grants.
        if (p.commandPermissionLevel < director) {
            if (p.getDynamicProperty(applied)!==true) p.setDynamicProperty(modeKey,p.getGameMode());
            p.setDynamicProperty(applied,true);
            p.commandPermissionLevel=director;
        }
        if (world.getDynamicProperty(prefix+p.id)!==p.name)
            world.setDynamicProperty(prefix+p.id,p.name);
    } else if (p.getDynamicProperty(applied)===true) {
        if (p.commandPermissionLevel===director) p.commandPermissionLevel=CommandPermissionLevel.Any;
        const prior=p.getDynamicProperty(modeKey);
        if (p.commandPermissionLevel===CommandPermissionLevel.Any && p.getGameMode()===GameMode.Creative &&
            [GameMode.Survival,GameMode.Adventure].includes(prior)) p.setGameMode(prior);
        p.setDynamicProperty(modeKey,undefined);
        p.setDynamicProperty(applied,undefined);
    }
}
export function setOperator(p,id,expectedName,grant) {
    requireAccess(p,true);
    const target=online(id), key=prefix+id, previous=world.getDynamicProperty(key);
    if (owner(target) || ADMIN_NAMES.includes(expectedName.toLowerCase())) throw Error('Los dueños son permanentes.');
    if ((grant && (!target || previous!==undefined)) || (!grant && previous!==expectedName) ||
        (target && target.name!==expectedName)) throw Error('La lista cambió. Vuelve a elegir al jugador.');
    if (grant && target.commandPermissionLevel>=CommandPermissionLevel.Admin)
        throw Error('Ya tiene OP nativo. Retíralo primero para usar solo permisos de WARLAND.');
    try {
        world.setDynamicProperty(key,grant?expectedName:undefined);
        if (target) applyOperator(target);
    } catch(e) {
        world.setDynamicProperty(key,previous);
        if (target?.isValid) applyOperator(target);
        throw e;
    }
    console.warn('[WARLAND_AUDIT] '+JSON.stringify({at:Date.now(),action:grant?'grant_op':'revoke_op',player:p.name,detail:expectedName}));
    try { target?.sendMessage(grant?'§6Ahora administras WARLAND.':'§7Tu acceso de administrador de WARLAND terminó.'); } catch {}
}
