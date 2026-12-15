import {goalsPage} from './global-goals.js';
import { roster } from './admin-inspector.js';
import { operator, owner } from './operators.js';
import { world, system, Player, ItemStack, ItemTypes, ItemLockMode, CommandPermissionLevel, CustomCommandStatus } from '@minecraft/server';
import { ActionFormData, ModalFormData, FormCancelationReason } from '@minecraft/server-ui';
import { teamFor } from './core.js';
import { registerAction, performAction } from './actions.js';
import { heartQuote, heartCount, W3 } from './warland3/domain.js';
import { freeBetaShop } from './beta-policy.js';
import {continueFirstJourney} from './first-journey.js';
import { previewNotice } from './journey-notice.js';
import { pastAdminPage,journeyPlayers } from './past-admin-menu.js';
import { registerMenuInput } from './menu-input.js';
import { journal,paginate } from './bitacora.js';
export const MENU_ITEMS = [
    // Invisible prefix identifies only this stack to the selected-item HUD.
    { id: 'warland:administracion', name: '§0§r§6WARLAND', page: 'profile' },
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
        if ((world.getDynamicProperty('warland:beta_fresh_start_v1')===true && stage!=='complete' && p.getDynamicProperty('warland:journey_paused_v1')!==true) ||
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
    function buyHeartRow(p,a){
        const q=heartQuote(a,freeBetaShop());
        if(!q.points)return {icon:art+'life',text:'Vida completa',run:()=>info(p,'Vida completa','Ya tienes los diez corazones.')};
        const price=q.cost?q.cost+' WC':'Gratis en beta';
        const quote={hp:q.hp,cost:q.cost,balance:a.balance};
        return {icon:art+'life',text:'Recuperar '+q.amount+' · '+price,
            run:()=>confirm(p,'Recuperar '+q.amount+' de vida máxima. '+price+'.',()=>performAction('corazon',p,quote))};
    }
    function buyInsuranceRow(p,a){
        const free=freeBetaShop(),icon='textures/items/totem';
        if(a.insurance)return {icon,text:'Seguro activo · 1 muerte',run:()=>info(p,'Seguro activo','Inventario, armadura y mano secundaria. Una muerte. No conserva experiencia ni evita perder corazones.')};
        const blocked=ctx.w3.insurance.unavailable();
        if(blocked)return {icon,text:'Seguro · '+blocked.title,run:()=>info(p,'Seguro',blocked.reason)};
        const price=free?'Gratis en beta':W3.insurancePrice+' WC';
        return {icon,text:'Seguro · '+price,run:()=>confirm(p,price+'. Conserva tus objetos durante una muerte. No protege experiencia ni corazones.',()=>{
            if(free!==freeBetaShop())throw Error('El precio cambió. Revisa la compra.');
            return performAction('seguro',p);
        })};
    }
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
        const title=home?data.title:(data.recipe?'WL % ':data.guide?(data.visual?.cells?.length?'WL ^ ':'WL ~ '):data.detail?'WL * ':'WL > ')+data.title;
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
    const restricted=new Set(['admin','dimensions','events','powers','inventories','operators','past','past-restart','health']);
    function pageData(p, page) {
        if(restricted.has(page)&&!admin(p))throw Error('Solo administradores autorizados.');
        if(page==='guide'||page.startsWith('library/'))return journal(ctx,p,null,null,page,admin(p));
        const r = ctx.recordFor(p), a = ctx.w3.repo.get(r.id), season = ctx.w3.getSeason();
        const run = (name, arg) => () => performAction(name, p, arg);
        const back = {text:'Volver',page:page==='admin'?'profile':'admin'};
        if(page==='goals'||page==='wildlife')return goalsPage(ctx,p,r,a,page,info);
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
        if (page === 'health' && admin(p))
            return { title: 'Corazones', body: `Vida máxima: ${heartCount(a.maximumHealth)}\n${a.balance} Warcoins\nMandato: ${season.firstMandateAt === null ? 'inactivo' : 'activo'}\nCon Mandato: −1 corazón al morir. Mínimo: ½.`, rows: [
                    ...(beta() ? [buyHeartRow(p,a)] : []),
                    buyInsuranceRow(p,a),
                    ...(ctx.w3.insurance.enabled() && !a.insurance && !world.gameRules.keepInventory && !ctx.w3.insurance.saleAvailable() && !freeBetaShop() && admin(p) ? [{ text: 'Probar seguro · Gratis', icon: 'textures/items/totem', run: () => confirm(p, 'Activar para tu próxima muerte. Sin coste. Usa objetos de prueba; falta validar el resultado en Minecraft.', run('seguroprueba')) }] : []),
                    ...(beta()?[
                     {text:season.firstMandateAt===null?'Activar pérdida al morir':'Desactivar pérdida al morir',icon:art+'life',run:()=>confirm(p,season.firstMandateAt===null?'Activar el Mandato de prueba y situar el calendario real en el día 7.':'Desactivar la pérdida de corazones.',run('betaprueba',season.firstMandateAt===null?'mandato_on':'mandato_off'))},
                     {text:'Restaurar 10 corazones',icon:'textures/items/apple_golden',run:run('betaprueba','vida20')},
                     {text:'Probar ½ corazón',icon:art+'life',run:run('betaprueba','vida1')},
                     {text:'Probar muerte',icon:art+'mob_ghostskull',run:()=>confirm(p,'Morirás. Puedes perder objetos y, con Mandato, 1 corazón máximo.',run('betaprueba','morir'))}
                    ]:[{text:'Activar Primer Mandato',icon:art+'life',run:()=>confirm(p,'Cada muerte quitará un corazón. Disponible desde el día 7.',run('primermandato','CONFIRMAR'))}]),back
                ] };
        const section=(title,rows,body='')=>({title,body,rows:[...rows,back]});
        const item=(text,icon,page)=>({text,icon:art+icon,page});
        const command=(text,icon,name)=>({text,icon,run:()=>p.runCommand('warland:'+name),close:true});
        if(page==='admin')return section('Administración',[
            command('Línea del tiempo','textures/items/clock_item','linea_del_tiempo'),
            item('Dimensiones','sanctuary','dimensions'),
            item('Eventos','gift','events'),
            item('Salud y seguro','life','health'),
            item('Poderes de admin','crown','powers'),
            {text:'Ver aviso inicial',icon:art+'guide',close:true,run:()=>previewNotice(p)}
        ]);
        if(page==='dimensions')return section('Dimensiones',[
            item('El Pasado y llegadas','sanctuary','past'),
            {text:'El Umbral',icon:art+'viaje_umbral',run:run('umbral_menu'),close:true},
            {text:'Biomas',icon:art+'plot',run:run('biomas'),close:true}
        ]);
        if(page==='events')return section('Eventos',[
            command('Agenda del mundo',art+'guide','agenda'),
            command('Activar eventos',art+'quest','venue'),
            {text:'Lluvia de meteoritos',icon:'textures/items/warland_meteor_fragment',run:run('lluvia_astral'),close:true}
        ]);
        if(page==='powers')return section('Poderes de admin',[
            item('Inventarios','face','inventories'),
            ...(owner(p)?[item('Administrar OP','crown','operators')]:[]),
            {text:'Eliminar un equipo',icon:art+'team',run:()=>choose(p,'Eliminar equipo',ctx.teams.map(t=>t.name),name=>{
                const t=ctx.teams.find(t=>t.name===name);
                if(t)return confirm(p,'Disolver '+t.name+'§r y liberar sus terrenos. Las construcciones se conservan.',run('disolver',t.id));
            })},
            {text:'Supervivencia',icon:'textures/items/diamond_sword',run:run('modo','survival')},
            {text:'Creativo',icon:'textures/items/nether_star',run:run('modo','creativo')},
            ...(beta()?[{text:'+500 WC de prueba',icon:'textures/ui/warland_personal/coin',run:run('betaprueba','monedas')}]:[
                {text:'Exportar estadísticas',icon:'textures/items/book_written',run:run('exportar')}
            ])
        ]);
        throw Error('Página no disponible.');
    }
    async function open(p, page = 'profile') {
        if (busy.has(p.id))
            return;
        busy.add(p.id);
        try {
            if (!ctx.ready())
                throw Error('WARLAND está iniciando.');
            const stage=p.getDynamicProperty('warland:first_journey_v1');
            const paused=p.getDynamicProperty('warland:journey_paused_v1')===true;
            if(world.getDynamicProperty('warland:beta_fresh_start_v1')===true&&stage!=='complete'&&!admin(p)){
                if(!paused){ctx.message(p,'Termina la introducción para abrir la Bitácora.');return}
                const resume=new ActionFormData().title('El Pasado').button(stage==='guide'?'Continuar el recorrido':'Continuar la introducción','textures/ui/bitacora/guide');
                let r=await resume.show(p);
                for(let retry=0;p.isValid&&r.canceled&&r.cancelationReason===FormCancelationReason.UserBusy&&retry<5;retry++){
                    await new Promise(done=>system.runTimeout(done,2));
                    if(!p.isValid)return;
                    r=await resume.show(p);
                }
                if(p.isValid&&!r.canceled&&r.selection===0&&p.getDynamicProperty('warland:journey_paused_v1')===true&&
                   p.getDynamicProperty('warland:first_journey_v1')===stage)continueFirstJourney(p);
                return;
            }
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
                if(restricted.has(page)&&!admin(p))return;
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
        registerAction('menu', (p,tab) => { void open(p,tab==='dimensions'&&admin(p)?'dimensions':tab==='main'?'main':'profile'); });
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
