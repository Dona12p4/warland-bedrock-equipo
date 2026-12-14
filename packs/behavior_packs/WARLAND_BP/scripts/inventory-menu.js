import { roster } from './admin-inspector.js';
import { operator, owner } from './operators.js';
import { world, system, Player, ItemStack, ItemTypes, ItemLockMode, CommandPermissionLevel, CustomCommandStatus } from '@minecraft/server';
import { ActionFormData, ModalFormData, FormCancelationReason } from '@minecraft/server-ui';
import { teamFor } from './core.js';
import { registerAction, performAction } from './actions.js';
import { freeBetaShop } from './beta-policy.js';
import { pastAdminPage,journeyPlayers } from './past-admin-menu.js';
import { registerMenuInput } from './menu-input.js';
import { journal,paginate } from './bitacora.js';
export const MENU_ITEMS = [
    // Invisible prefix identifies only this stack to the selected-item HUD.
    { id: 'warland:administracion', name: '§0§r§6WARLAND', page: 'main' },
];
const legacyMenus = new Set(['warland:menu', 'warland:misiones', 'warland:territorios', 'warland:corazones']);
const accessItems = new Set([...legacyMenus, 'warland:administracion', 'warland:umbral']);
export function createInventoryMenu(ctx) {
    const busy = new Set();
    const admin = (p) => operator(p);
    const beta = () => world.getDynamicProperty('warland:beta') === true;
    function giveItems(p) {
        const inv = p.getComponent('minecraft:inventory')?.container;
        if (!inv)
            return;
        let slot = -1;
        const oldSlots = [];
        for (let i = 0; i < inv.size; i++) {
            const item = inv.getItem(i);
            if (item && accessItems.has(item.typeId)) {
                oldSlots.push(i);
                if (item.typeId === MENU_ITEMS[0].id && slot < 0)
                    slot = i;
            }
        }
        // The first trip owns the journal until the sky camera releases.
        // Only WARLAND's generated shortcuts are removed. Remember their slot
        // and never replace a real item acquired while following the light.
        const stage=p.getDynamicProperty('warland:first_journey_v1');
        const saved='warland:journal_slot_v1';
        if ((world.getDynamicProperty('warland:beta_fresh_start_v1')===true && stage!=='complete') ||
            p.hasTag('warland_lobby_cinematic') && p.getDynamicProperty(saved)!==undefined) {
            if (slot>=0) p.setDynamicProperty(saved,slot);
            for (const i of oldSlots) inv.setItem(i,undefined);
            if (p.getDynamicProperty(saved)===undefined) p.setDynamicProperty(saved,-1);
            return;
        }
        if (slot < 0)
            slot = oldSlots[0] ?? -1;
        const last=p.getDynamicProperty(saved);
        if (slot<0&&Number.isInteger(last)&&last>=0&&last<inv.size&&!inv.getItem(last)) slot=last;
        if (slot < 0)
            for (let i = 0; i < inv.size; i++)
                if (!inv.getItem(i)) {
                    slot = i;
                    break;
                }
        if (slot < 0) {
            ctx.message(p, 'Libera un hueco y usa /warland:menu.');
            return;
        }
        const item = new ItemStack(MENU_ITEMS[0].id, 1);
        item.nameTag = MENU_ITEMS[0].name;
        item.keepOnDeath = true;
        item.lockMode = ItemLockMode.inventory;
        inv.setItem(slot, item);
        if (last!==undefined) p.setDynamicProperty(saved,undefined);
        for (const i of oldSlots)
            if (i !== slot)
                inv.setItem(i, undefined);
    }
    const art='textures/ui/bitacora/';
    function card(title,text,icon='help'){
        return new ActionFormData().title('WL * '+title).body(text).button('Volver',art+icon);
    }
    async function info(p,title,text,icon){await card(title,text,icon).show(p);}
    async function confirm(p,text,fn){
        const response=await new ActionFormData().title('WL * Confirmar').body(text).button('Cancelar',art+'quest').button('Confirmar',art+'quest').show(p);
        if(!response.canceled && response.selection===1)return await fn();
    }
    // Keep the existing names in storage. Only a confirmed edit writes a plain name.
    async function editTeam(p,action,draft=''){
        const title=action==='crear'?'Nuevo equipo':'Renombrar equipo';
        const initial=draft.replace(/§./gu,'');
        for(let attempt=0;attempt<5 && p.isValid;attempt++){
            await new Promise(resolve=>system.runTimeout(resolve,2));
            if(!p.isValid)return;
            const result=await new ModalFormData().title('WL_TEAM|'+title)
                .textField('Nombre del equipo · 3 a 20 caracteres','Ej. Los guardianes',{defaultValue:initial})
                .submitButton('Guardar').show(p);
            if(result.canceled){
                if(result.cancelationReason===FormCancelationReason.UserBusy)continue;
                return;
            }
            const name=result.formValues?.[0];
            if(typeof name==='string')performAction(action,p,name.trim());
            return;
        }
        throw Error('No se pudo abrir el editor. Vuelve a intentarlo.');
    }
    function render(data){
        const home=data.title.startsWith('WARLAND | ');
        const title=home?data.title:(data.recipe?'WL % ':data.guide?'WL ~ ':data.detail?'WL * ':'WL > ')+data.title;
        const form=new ActionFormData().title(title).body(data.displayBody??data.body);
        data.rows.forEach((row,i)=>{
            const text=data.recipe?row.slot:row.token??row.text;
            form.button(text,row.token?undefined:data.footer&&i===0?art+'back':row.icon??(home?undefined:art+(i===0?'back':data.symbol??'admin')));
        });
        return form;
    }
    async function choose(p,title,names,action){
        if(!names.length)return info(p,title,'Sin opciones disponibles.','team');
        let index=0;
        while(p.isValid){
            const data=paginate({title,symbol:'team',body:'Elige un nombre',rows:[...names.map(text=>({text})),{text:'Cancelar',back:true}]},index);
            const r=await render(data).show(p);
            const row=data.rows[r.selection??-1];
            if(r.canceled||!row||row.back)return;
            if(row.empty)continue;
            if(row.offset){index=data.index+row.offset;continue;}
            return typeof action==='function'?action(row.text):performAction(action,p,row.text);
        }
    }
    function pageData(p, page) {
        const r = ctx.recordFor(p), a = ctx.w3.repo.get(r.id), season = ctx.w3.getSeason();
        const run = (name, arg) => () => performAction(name, p, arg);
        const back = { text: 'Volver', page: 'main' };
        const book = journal(ctx,p,r,a,page,admin(p),{
            action:(name,arg)=>performAction(name,p,arg), info:(title,text,icon)=>info(p,title,text,icon),
            confirm:(text,fn)=>confirm(p,text,fn),
            personal:()=>{performAction('crear',p,'Solar'+Date.now().toString(36));performAction('reclamar',p);},
            rename:name=>editTeam(p,'nombre',name),
            invite:()=>choose(p,'Invitar',world.getAllPlayers().filter(q=>q.id!==p.id&&!teamFor(ctx.teams,ctx.recordFor(q).id)).map(q=>q.name),'invitar'),
            create:()=>editTeam(p,'crear'),
            invites:()=>choose(p,'Invitaciones',ctx.teams.filter(t=>(t.invites[r.id]??0)>Date.now()).map(t=>t.name),'aceptar')
        });
        if(book)return book;
        if (page === 'inventories' || page === 'operators') return roster(p,page,(text,fn)=>confirm(p,text,fn));
        if (page === 'past') return pastAdminPage(p);
        if (page === 'past-restart') return journeyPlayers(p,(text,fn)=>confirm(p,text,fn));
        if (page === 'health' && admin(p) && beta())
            return { title: 'Corazones', body: `Vida máxima: ${a.maximumHealth / 2} corazones\n${a.balance} Warcoins\nMandato: ${season.firstMandateAt === null ? 'inactivo' : 'activo'}\nCon Mandato: −1 corazón al morir. Mínimo: ½.`, rows: [
                    ...(beta() ? [{ icon:art+'life', text: freeBetaShop() ? 'Recuperar corazón · Gratis' : 'Comprar 1 corazón · 100 WC', run: () => confirm(p, freeBetaShop() ? 'Recuperar 1 corazón gratis. Límite: 10 corazones.' : 'Recuperar 1 corazón máximo por 100 WC. Límite: 10 corazones.', run('corazon')) }] : []),
                    ...(ctx.w3.insurance.enabled() ? [
                        { icon:'textures/items/totem', text: a.insurance ? 'Seguro activo · 1 muerte' : freeBetaShop() ? 'Seguro · Gratis en beta' : 'Seguro · 40 WC', run: () => a.insurance ? info(p, 'Seguro activo', 'Inventario, armadura y mano secundaria. Una muerte. No conserva experiencia ni evita perder corazones.') :
                                (ctx.w3.insurance.saleAvailable() || freeBetaShop()) ? confirm(p, freeBetaShop() ? 'Seguro gratuito de prueba para una muerte. No protege experiencia ni corazones.' : '40 WC para conservar tus objetos durante una muerte. No protege experiencia ni corazones.', run('seguro')) : info(p, 'Seguro · En prueba', 'Falta comprobar una muerte real antes de cobrar los 40 WC.') },
                        ...(!ctx.w3.insurance.saleAvailable() && !freeBetaShop() && admin(p) ? [{ text: 'Probar seguro · Gratis', icon: 'textures/items/totem', run: () => confirm(p, 'Activar para tu próxima muerte. Sin coste. Usa objetos de prueba; falta validar el resultado en Minecraft.', run('seguroprueba')) }] : []),
                    ] : [{ text: 'Seguro · Pendiente', icon: 'textures/ui/bitacora/locked_help', run: () => info(p, 'Seguro pendiente', '40 WC · Una muerte. En validación.') }]), back
                ] };
        if (page === 'admin') {
            if (!admin(p))
                throw Error('Solo administradores autorizados.');
            return { title: 'Administración', body: '', rows: [
                    { text: 'Línea del tiempo', icon: 'textures/items/clock_item', run: () => { p.runCommand('warland:linea_del_tiempo'); }, close: true },
                    { text: 'El Pasado y llegadas', icon: 'textures/ui/bitacora/sanctuary', page: 'past' },
                    { text: 'El Umbral', icon: 'textures/items/ender_eye', run: () => { p.runCommand('warland:umbral'); }, close: true },
                    ...(beta() ? [{ text: 'Salud y seguro', icon: 'textures/ui/bitacora/life', page: 'health' }] : []),
                    {text:'Inventarios',icon:'textures/items/bundle',page:'inventories'},
                    ...(owner(p)?[{text:'Administrar OP',icon:art+'crown',page:'operators'}]:[]),
                    {text:'Eliminar un equipo', icon: 'textures/ui/bitacora/team',run:()=>choose(p,'Eliminar equipo',ctx.teams.map(t=>t.name),name=>{
                        const t=ctx.teams.find(t=>t.name===name);
                        if(t)return confirm(p,'Disolver '+t.name+'§r y liberar sus terrenos. Las construcciones se conservan.',run('disolver',t.id));
                    })},
                    { text: 'Modo survival', icon: 'textures/items/diamond_sword', run: run('modo', 'survival') }, { text: 'Modo creativo', icon: 'textures/items/nether_star', run: run('modo', 'creativo') },
                    ...(beta() ? [{ text: 'Pruebas de la beta', icon: 'textures/items/experience_bottle', page: 'beta' }] : [
                        { text: 'Iniciar temporada', icon: 'textures/ui/bitacora/guide', run: () => confirm(p, 'Comenzar los 30 días de WARLAND 3.', run('iniciartemporada', 'CONFIRMAR')) },
                        { text: 'Activar Primer Mandato', icon: 'textures/ui/bitacora/life', run: () => confirm(p, 'Cada muerte quitará 1 corazón (mínimo ½). Disponible desde el día 7.', run('primermandato', 'CONFIRMAR')) },
                        { text: 'Exportar estadísticas', icon: 'textures/items/book_written', run: run('exportar') },
                    ]), back
                ] };
        }
        if (page === 'beta') {
            if (!admin(p) || !beta())
                throw Error('Solo administradores de la beta.');
            return { title: 'Pruebas · BETA', body: `Solo este mundo de pruebas.\n${a.maximumHealth / 2} corazones · ${a.balance} WC\nPérdida al morir: ${season.firstMandateAt === null ? 'desactivada' : '−1 corazón (mínimo ½)'}`, rows: [
                    { text: 'El Pasado y llegadas', icon: 'textures/ui/bitacora/sanctuary', page: 'past' },
                    { icon:art+'life', text: season.firstMandateAt === null ? 'Activar pérdida al morir' : 'Desactivar pérdida al morir', run: run('betaprueba', season.firstMandateAt === null ? 'mandato_on' : 'mandato_off') },
                    { text: 'Restaurar 10 corazones', icon: 'textures/items/apple_golden', run: run('betaprueba', 'vida20') },
                    { text: 'Probar ½ corazón', icon: 'textures/ui/bitacora/life', run: run('betaprueba', 'vida1') },
                    { text: 'Probar muerte', icon: 'textures/ui/bitacora/mob_ghostskull', run: () => confirm(p, 'Morirás. Puedes perder objetos y, con Mandato, 1 corazón máximo.', run('betaprueba', 'morir')) },
                    { text: '+500 WC de prueba', icon: 'textures/ui/warland_personal/coin', run: run('betaprueba', 'monedas') },
                    { text: 'Activar semana y día', icon: 'textures/items/clock_item', run: () => { p.runCommand('warland:linea_del_tiempo'); }, close: true },
                    { text: 'Volver a preparación', icon: 'textures/items/clock_item', run: run('betaprueba', 'preparacion') }, back
                ] };
        }
        throw Error('Página no disponible.');
    }
    async function open(p, page = 'main') {
        if (busy.has(p.id))
            return;
        busy.add(p.id);
        try {
            if (!ctx.ready())
                throw Error('WARLAND está iniciando.');
            ctx.w3.ensure(p);
            const pages=new Map(),trail=[];
            let opening = true, position = 0;
            while (true) {
                const data=paginate(pageData(p,page),position), form=render(data);
                let response = await form.show(p);
                // A click/touch can briefly leave the client busy. Retry only the
                // initial opening, for at most half a second; never reopen a
                // form the player deliberately closed.
                for (let retry = 0; opening && response.canceled && response.cancelationReason === FormCancelationReason.UserBusy && retry < 5; retry++) {
                    await new Promise(resolve => system.runTimeout(resolve, 2));
                    if (!p.isValid) return;
                    response = await form.show(p);
                }
                opening = false;
                if (response.canceled) {
                    if (response.cancelationReason === FormCancelationReason.UserBusy)
                        ctx.message(p, 'Cierra el chat o inventario y vuelve a usar el menú.');
                    return;
                }
                if (['admin','inventories','operators','past','past-restart','health','beta'].includes(page) && !admin(p)) return;
                const row = data.rows[response.selection ?? -1];
                if (!row)
                    return;
                if(row.empty)continue;
                if(row.offset){position=data.index+row.offset;continue;}
                if (row.page) {
                    pages.set(page,data.index);
                    let target=row.page;
                    if(row.guideJump){
                        if(trail.length>=48)trail.shift();
                        trail.push(page);
                    }else if(row.guideBack&&trail.length)target=trail.pop();
                    else trail.length=0;
                    page=target;
                    position=pages.get(page)??0;
                    continue;
                }
                try {
                    await row.run?.();
                    if (row.close || (page==='plots' && row.text==='Uso personal' && teamFor(ctx.teams,ctx.recordFor(p).id)))
                        return;
                }
                catch (e) {
                    await info(p, 'WARLAND', e instanceof Error ? e.message : String(e));
                }
                if (p.getComponent('minecraft:health')?.currentValue === 0)
                    return;
            }
        }
        catch (e) {
            ctx.message(p, String(e));
        }
        finally {
            busy.delete(p.id);
        }
    }
    registerMenuInput(open);
    world.afterEvents.playerSpawn.subscribe(({ player }) => system.runTimeout(() => { if (ctx.ready() && player.isValid)
        giveItems(player); }, 12));
    system.beforeEvents.startup.subscribe(({ customCommandRegistry: r }) => {
        registerAction('menu', p => { void open(p); });
        r.registerCommand({ name: 'warland:menu', description: 'Abrir WARLAND: misiones y asegurar zona', permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false }, origin => {
            if (origin.sourceEntity instanceof Player) {
                const p = origin.sourceEntity;
                system.run(() => { giveItems(p); void open(p); });
            }
            return { status: CustomCommandStatus.Success };
        });
    });
    return { giveItems, open };
}
//# sourceMappingURL=inventory-menu.js.map
