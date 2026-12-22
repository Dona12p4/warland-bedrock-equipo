import { world, EquipmentSlot } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { cashInventoryIcons } from './cajero-inventory-icons.js';
import { requireAccess, owner, delegated, listOperators, setOperator } from './operators.js';

const art='textures/ui/bitacora/', cash='textures/ui/warland_cajero/';
// Algunos nombres de entidad de Bedrock difieren de las claves del atlas.
const eggAliases={
    tropical_fish:'tropicalfish', zombie_pigman:'zombified_piglin', evocation_illager:'evoker'
};
const aliases={
    water_bucket:'bucket_water',lava_bucket:'bucket_lava',milk_bucket:'bucket_milk',bucket:'bucket_empty',
    cod_bucket:'bucket_cod',salmon_bucket:'bucket_salmon',tropical_fish_bucket:'bucket_tropical',
    golden_carrot:'carrot_golden',melon_slice:'melon',glistering_melon_slice:'melon_speckled',
    lapis_lazuli:'dye_powder_blue',bone_meal:'dye_powder_white',ink_sac:'dye_powder_black',cocoa_beans:'dye_powder_brown',
    fishing_rod:'fishing_rod_uncast',grass_block:'grass',redstone:'redstone_dust',glass_bottle:'potion_bottle_empty',
    oak_door:'door_wood',minecart:'minecart_normal',chest_minecart:'minecart_chest',tnt_minecart:'minecart_tnt',
    pufferfish:'fish_pufferfish_raw',tropical_fish:'fish_clownfish_raw',cooked_cod:'fish_cooked',
    golden_apple:'apple_golden',enchanted_golden_apple:'apple_golden',book:'book_normal',
    writable_book:'book_writable',written_book:'book_written',enchanted_book:'book_enchanted',
    bow:'bow_standby',crossbow:'crossbow_standby',map:'map_empty',filled_map:'map_filled',
    potion:'potion_bottle_drinkable',splash_potion:'potion_bottle_splash',lingering_potion:'potion_bottle_lingering',
    firework_rocket:'fireworks',firework_star:'fireworks_charge',totem_of_undying:'totem',
    beef:'beef_raw',chicken:'chicken_raw',porkchop:'porkchop_raw',cooked_beef:'beef_cooked',
    cooked_porkchop:'porkchop_cooked',cooked_chicken:'chicken_cooked',cod:'fish_raw',salmon:'fish_salmon_raw',
    wooden_sword:'wood_sword',wooden_shovel:'wood_shovel',wooden_pickaxe:'wood_pickaxe',
    wooden_axe:'wood_axe',wooden_hoe:'wood_hoe',golden_sword:'gold_sword',golden_pickaxe:'gold_pickaxe',
    golden_axe:'gold_axe',golden_shovel:'gold_shovel',golden_hoe:'gold_hoe',spawn_egg:'egg'
};
const special={
    'warland:administracion':art+'stick','warland:corazones':'textures/items/apple_golden',
    'warland:misiones':'textures/items/book_normal','warland:menu':'textures/items/book_enchanted',
    'warland:territorios':'textures/items/paper','warland:umbral':'textures/items/ender_eye',
    'warland:claridad_umbral_i':'textures/items/claridad_i','warland:claridad_umbral':'textures/items/claridad_ii',
    'warland:alarma':'textures/blocks/wl_siren_base',
    'hog:confetti_gun':'textures/items/confetti_gun',
    'warland:umbral_glowcap':'textures/blocks/umbral_fungus_cap','warland:umbral_shelf':'textures/blocks/umbral_fungus_cap',
    'warland:umbral_glow_vine':'textures/blocks/umbral_hanging',
    'warland:selector_terreno':art+'delimitador','warland:cajero_control':art+'admin',
    'warland:warcoin':'textures/items/warcoins','warland:warcoins_fisicos':'textures/items/warcoins',
    'minecraft:clock':'textures/items/clock_item','minecraft:compass':'textures/items/compass_item',
    'minecraft:recovery_compass':'textures/items/recovery_compass_item'
};
export function itemIcon(type) {
    // Pack atlas wins over guessed paths, including animated portal previews.
    if (type && !type.startsWith('minecraft:') && cashInventoryIcons[type]) return cashInventoryIcons[type];
    // El bloque y su objeto colocable comparten icono, pero conservan su ID de inventario.
    if (/^warland:item\.peluche_(caballo|conejo|gato|hamster|perro|rata)$/.test(type))
        return itemIcon(type.replace('warland:item.', 'warland:'));
    if (/^warland:(aleacion_(?:brasa|eco|corona)|asta_dorada|remache_asta|corazon_fragua|espina_marea|ala_nacar|lingote_(?:fulgor|nacar)|pico_(?:raiz|brasa|eco|corona)|brasa_en_bruto|geoda_eco|opalo_corona|lingote_brasa|prisma_eco|sello_corona|casco_brasa|yelmo_eco|diadema_corona|(?:coraza|grebas|botas)_(?:brasa|eco|corona)|ambar_ancestral|(?:capucha|coraza|grebas|botas)_raiz)$/.test(type)) return 'textures/items/'+type.slice(8);
    if (/^warland:bloque_(?:brasa|fulgor|nacar)_refinado$/.test(type)) return 'textures/blocks/forja/'+type.slice(8);
    if (type==='warland:nacar_cuarzo') return 'textures/blocks/nacar/cuarzo';
    if (!type) return cash+'empty';
    if (special[type]) return special[type];
    const name=type.split(':')[1];
    if (/^warland:(peluche_\w+|claw_machine|espada_espectral_prueba|peto_del_osario)$/.test(type))
        return 'textures/items/'+name;
    if (/^warland:umbral_[a-z_]+$/.test(type)) return 'textures/blocks/'+name;
    if (type.endsWith('_spawn_egg')) {
        if (cashInventoryIcons[type]) return cashInventoryIcons[type];
        if (!type.startsWith('minecraft:')) return 'textures/items/egg';
        const mob=name.slice(0,-'_spawn_egg'.length);
        return cashInventoryIcons['minecraft:spawn_egg_'+mob]
            ?? (eggAliases[mob] && cashInventoryIcons['minecraft:spawn_egg_'+eggAliases[mob]])
            ?? cashInventoryIcons['minecraft:egg_'+mob]
            ?? 'textures/items/egg';
    }
    const alias=aliases[name]??name.replace(/^(.+)_(boat|door|bucket)$/,'$2_$1').replace(/^(.*)_dye$/,'dye_powder_$1');
    return cashInventoryIcons[type]??cashInventoryIcons['minecraft:'+alias]??cash+'unknown';
}
const gear=['Cabeza','Pecho','Piernas','Pies','Mano secundaria','Cursor'];
const slot=(label,item)=>({label,item,icon:itemIcon(item?.typeId)});
export function inventorySnapshot(viewer,target,ender) {
    requireAccess(viewer);
    if (!target?.isValid) throw Error('El jugador salió del mundo.');
    const bag=target.getComponent(ender?'minecraft:ender_inventory':'minecraft:inventory')?.container;
    if (!bag || bag.size<(ender?27:36)) throw Error('El contenedor aún no está disponible.');
    const slots=[];
    for (let i=0;i<27;i++) slots.push(slot((ender?'Ender ':'Inventario ')+(i+1),bag.getItem(ender?i:i+9)));
    if (!ender) {
        for(let i=0;i<9;i++) slots.push(slot('Barra '+(i+1),bag.getItem(i)));
        const equip=target.getComponent('minecraft:equippable');
        if(!equip) throw Error('No se pudo consultar el equipo.');
        [EquipmentSlot.Head,EquipmentSlot.Chest,EquipmentSlot.Legs,EquipmentSlot.Feet,EquipmentSlot.Offhand]
            .forEach((key,i)=>slots.push(slot(gear[i],equip.getEquipment(key))));
        slots.push(slot(gear[5],target.getComponent('minecraft:cursor_inventory')?.item));
    }
    return slots;
}
function inspectItem(viewer,{label,item,icon}) {
    requireAccess(viewer);
    const durability=item.getComponent('minecraft:durability');
    const enchants=item.getComponent('minecraft:enchantable')?.getEnchantments()??[];
    const lines=[item.typeId,'Cantidad  '+item.amount];
    if (/(shulker_box|bundle)$/.test(item.typeId))
        lines.push('El contenido interno no se consulta.');
    if(durability) lines.push('Durabilidad  '+(durability.maxDurability-durability.damage)+' / '+durability.maxDurability);
    if(item.keepOnDeath) lines.push('Se conserva al morir');
    if(item.lockMode && item.lockMode!=='none') lines.push('Bloqueo  '+item.lockMode);
    for(const ench of enchants) lines.push(ench.type.id+' '+ench.level);
    lines.push(...item.getLore());
    const title=item.nameTag?{text:item.nameTag+'§r'}:item.localizationKey?{translate:item.localizationKey}:{text:label};
    return new ActionFormData().title('WL / '+label).body({rawtext:[title,{text:'\n'+lines.join('\n')}]})
        .button('Volver al inventario',icon).show(viewer);
}
// The server commits the move only after both selections. An open form never
// holds a real item. Re-read the source after every asynchronous interaction.
const bagIndex=i=>i<27?i+9:i-27;
const gearKeys=()=>[EquipmentSlot.Head,EquipmentSlot.Chest,EquipmentSlot.Legs,EquipmentSlot.Feet,EquipmentSlot.Offhand];
const selectable=item=>item&&(!item.lockMode||item.lockMode==='none')&&
    !['warland:administracion','warland:selector_terreno'].includes(item.typeId);
function signature(item) {
    if(!item)return '';
    return JSON.stringify([item.typeId,item.amount,item.nameTag,item.getLore(),item.keepOnDeath,item.lockMode,
        item.getComponent('minecraft:durability')?.damage,
        item.getComponent('minecraft:enchantable')?.getEnchantments().map(e=>[e.type.id,e.level]).sort(),
        item.getDynamicPropertyIds?.().sort().map(key=>[key,item.getDynamicProperty(key)])]);
}
// Revalidate the selected slot on every redraw, including read-only details.
// Keep the initial signature even when the viewer requests a refresh.
function readSelection(target,ender,index,expected) {
    if(!target.isValid)throw Error('El jugador salió del mundo.');
    const equipment=index>=36&&index<41;
    const bag=index>=36?undefined:target.getComponent(ender?'minecraft:ender_inventory':'minecraft:inventory').container;
    const from=ender?index:bagIndex(index),key=equipment?gearKeys()[index-36]:undefined;
    const equip=equipment?target.getComponent('minecraft:equippable'):undefined;
    const current=index===41?target.getComponent('minecraft:cursor_inventory')?.item:
        equipment?equip.getEquipment(key):bag.getItem(from);
    if(!current||signature(current)!==expected)throw Error('El objeto cambió. Vuelve a seleccionarlo.');
    return {current,equipment,bag,from,equip,key};
}
export function transferSlot(viewer,target,ender,index,expected,destination){
    requireAccess(viewer);
    if(!target?.isValid||target.id===viewer.id||!world.getAllPlayers().some(q=>q.id===target.id&&q.isValid))
        throw Error('El jugador ya no está disponible.');
    if(!Number.isInteger(destination)||destination<0||destination>=36||
       !Number.isInteger(index)||index<0||index>=(ender?27:41))throw Error('Casilla inválida.');
    const dest=viewer.getComponent('minecraft:inventory').container, to=bagIndex(destination);
    if(dest.getItem(to))throw Error('Elige una casilla vacía.');
    const {current,equipment,bag,from,equip,key}=readSelection(target,ender,index,expected);
    if(!selectable(current))throw Error('El objeto cambió. Vuelve a seleccionarlo.');
    // No await, command or inventory copy between the final check and move.
    if(!equipment)bag.swapItems(from,to,dest);
    else {
        dest.setItem(to,current);
        try {
            if(!equip.setEquipment(key,undefined))throw Error('No se pudo retirar el equipo.');
        }catch(error){dest.setItem(to,undefined);throw error}
    }
    console.warn('[WARLAND_AUDIT] '+JSON.stringify({at:Date.now(),action:'transfer_inventory',player:viewer.name,
        playerId:viewer.id,target:target.name,targetId:target.id,source:ender?'ender':equipment?'equipment':'bag',
        from:equipment?key:from,to,item:current.typeId,amount:current.amount}));
}
function grid(viewer,title,body,slots,action,icon){
    const form=new ActionFormData().title('WL @ '+title).body(body);
    for(let i=0;i<42;i++){
        const s=slots[i], n=s?.item?.amount;
        form.button(!s?'§r':'§'+(i%9)+'§r'+(n>1?String(n):' '),s?.icon??cash+'empty');
    }
    return form.button('Volver',art+'back').button('Actualizar',art+'quest').button(action,icon).show(viewer);
}
async function placeInBag(viewer,target,ender,index,source){
    const expected=signature(source.item);
    let hint='Elige un hueco libre';
    for(;;){
        requireAccess(viewer);
        if(!target.isValid)throw Error('El jugador salió del mundo.');
        readSelection(target,ender,index,expected);
        const mine=inventorySnapshot(viewer,viewer,false).slice(0,36);
        const r=await grid(viewer,'Mi mochila',hint,mine,'Detalles',source.icon);
        requireAccess(viewer);
        if(r.canceled||r.selection===42)return;
        if(r.selection===44){
            const {current}=readSelection(target,ender,index,expected);
            await inspectItem(viewer,{...source,item:current});
            continue;
        }
        if(r.selection===43)continue;
        if(!mine[r.selection]||mine[r.selection].item){hint='Busca una casilla vacía';continue}
        transferSlot(viewer,target,ender,index,expected,r.selection);
        return;
    }
}
export async function inspectPlayer(viewer,id) {
    let ender=false;
    for(;;) {
        requireAccess(viewer);
        const player=world.getAllPlayers().find(q=>q.id===id && q.isValid);
        const slots=inventorySnapshot(viewer,player,ender);
        const r=await grid(viewer,player.name,ender?'Cofre de Ender':'Inventario',slots,
            ender?'Mochila':'Ender',ender?art+'face':'textures/items/ender_pearl');
        requireAccess(viewer);
        if(r.canceled||r.selection===42)return;
        if(!player.isValid)throw Error('El jugador salió del mundo.');
        if(r.selection===44)ender=!ender;
        else if(slots[r.selection]?.item){
            const source=slots[r.selection];
            if(player.id===viewer.id||r.selection===41||!selectable(source.item)){
                const {current}=readSelection(player,ender,r.selection,signature(source.item));
                await inspectItem(viewer,{...source,item:current});
            }
            else await placeInBag(viewer,player,ender,r.selection,source);
        }
    }
}
export function roster(p,page,confirm) {
    const roles=page==='operators';
    requireAccess(p,roles);
    const players=world.getAllPlayers().filter(q=>q.isValid).sort((a,b)=>a.name.localeCompare(b.name));
    const back={text:'Volver',page:'powers',icon:art+'back'};
    if(!roles)return {title:'Inventarios',symbol:'face',body:'Ver o retirar',rows:[
        ...players.map(q=>({text:q.name,icon:art+'face',run:()=>{
            console.warn('[WARLAND_AUDIT] '+JSON.stringify({at:Date.now(),action:'inspect_inventory',player:p.name,detail:q.name}));
            return inspectPlayer(p,q.id);
        }})),back]};
    const row=({id,name},grant)=>({
        text:(grant?'Dar OP · ':'Quitar OP · ')+name,icon:art+(grant?'crown':'close'),
        run:()=>confirm((grant?'Dar OP de WARLAND a ':'Retirar OP de WARLAND a ')+name+'?'+
            (grant?'\nPodrá administrar el mundo y retirar objetos de inventarios. Solo los dueños gestionan OP.':''),
            ()=>setOperator(p,id,name,grant))
    });
    const current=listOperators(p);
    return {title:'Administrar OP',symbol:'crown',body:'Solo dueños\n'+current.length+' con OP',rows:[
        ...current.map(q=>row(q,false)),
        ...players.filter(q=>!owner(q)&&!delegated(q.id)).map(q=>row(q,true)),
        ...(!current.length && players.every(owner)?[{text:'Sin candidatos',icon:art+'team',page:'powers'}]:[]),back]};
}
