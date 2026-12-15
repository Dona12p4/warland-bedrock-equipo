import { registerActionBar } from './bedrock/ActionBar.js';
import { registerCooldownResync } from './bedrock/CooldownResync.js';
import { registerPrimordialTotem, registerPrimordialTotemComponent } from './bedrock/PrimordialTotem.js';
import { traceCreativeAscent } from './bedrock/FlightTrace.js';
import { registerZephyrCloak } from './bedrock/ZephyrCloak.js';
import { registerMoltHook, registerMoltHookComponent } from './bedrock/MoltHook.js';
import { registerJournal } from './bedrock/PlayerJournal.js';
import { hasPendingRiftAnvil } from './bedrock/RiftAnvilTransaction.js';
import { registerRiftAnvilRecovery } from './bedrock/RiftAnvil.js';
import { registerRiftEnchantCombat } from './bedrock/RiftEnchantCombat.js';
import { registerVoidRift, openRift, openScheduledRift, riftBusy, riftForStar } from './bedrock/VoidRift.js';
import { registerKineticLeap } from './bedrock/KineticLeap.js';
import { colossiBusy } from './core/ColossusActivity.js';
import { startColossus, registerColossi, registerColossusHealth } from './bedrock/Colossi.js';
import { registerEventSchedule, eventSearchBusy } from './bedrock/EventSchedule.js';
import { UI } from "./config/Interface.js";
import { ADMIN_FLAGS } from './config/Settings.js';
import { system, world, Player, CustomCommandStatus, CustomCommandParamType } from "@minecraft/server";
import { Venue } from "./bedrock/Venue.js";
import { menu, inventoryMenu } from "./bedrock/Menu.js";
import { registerPresentation } from "./bedrock/Presentation.js";
import { registerCameraOptions } from './bedrock/CameraOptions.js';
import { MSG } from "./config/Messages.js";
import { VENUE_PERMISSION, requireVenueCommand } from "./bedrock/Permissions.js";
import { registerColossusGear, registerColossusGearComponents } from './bedrock/ColossusGear.js';
import { registerHorizonBow } from './bedrock/HorizonBow.js';
import { registerShadowDaggers, registerShadowDaggersComponents } from './bedrock/ShadowDaggers.js';
import { registerEquipment, registerEquipmentComponents } from './bedrock/Equipment.js';
import { registerForge, isForgeProtected, canDescribeArmor } from './bedrock/Forge.js';
import { registerArmorLore } from './bedrock/ColossusArmorLore.js';
import { eventStar } from './core/EventStar.js';
import { registerSmithPreview, isSmithPreview, smithBlocksCombat, smithBusy, smithForStar } from './bedrock/SmithPreview.js';
let venue;
const player = (origin) => {
    if (!(origin.sourceEntity instanceof Player))
        throw Error(MSG.permissions);
    return origin.sourceEntity;
};
system.beforeEvents.startup.subscribe(({ customCommandRegistry: r, itemComponentRegistry }) => {
    registerCameraOptions(r);
    registerJournal(r, itemComponentRegistry, () => venue);
    registerColossusGearComponents(itemComponentRegistry);
    registerMoltHookComponent(itemComponentRegistry);
    registerPrimordialTotemComponent(itemComponentRegistry);
    registerEquipmentComponents(itemComponentRegistry);
    registerShadowDaggersComponents(itemComponentRegistry);
    r.registerEnum('warland:venue_ajuste', [...ADMIN_FLAGS]);
    const command = (name, description, fn, params = []) => {
        r.registerCommand({ name: name === 'menu' ? 'warland:venue' : `warland:venue_${name}`, description, permissionLevel: VENUE_PERMISSION, mandatoryParameters: params }, (origin, ...args) => {
            try {
                requireVenueCommand(origin);
            }
            catch (error) {
                return { status: CustomCommandStatus.Failure, message: error instanceof Error ? error.message : String(error) };
            }
            if (!venue)
                return { status: CustomCommandStatus.Failure, message: UI.loading };
            const requester = origin.sourceEntity;
            system.run(() => {
                // El jugador puede salir entre la aceptación del comando y su ejecución.
                if (requester instanceof Player && !requester.isValid)
                    return;
                try {
                    requireVenueCommand(origin);
                    const result = fn(origin, venue, ...args);
                    if (result instanceof Promise)
                        result.catch(error => report(origin, error));
                }
                catch (error) {
                    report(origin, error);
                }
            });
            return { status: CustomCommandStatus.Success };
        });
    };
    command('menu', 'Abrir administración de Venue', (o, v) => menu(player(o), v));
    command('desarrollo', 'Abrir administración de Venue', (o, v) => menu(player(o), v));
    command('medir_vuelo', 'Medir durante diez segundos mi ascenso en creativo', o => traceCreativeAscent(player(o)));
    command('spawn_void_rift', 'Abrir una Grieta del Vacío cerca de ti', o => openRift(player(o)));
    command('spawn_colossus', 'Invocar al Coloso de Geoda cerca de ti', o => startColossus(player(o), 'geode_colossus', false));
    command('spawn_coastal_crab', 'Invocar al Crustáceo costero cerca de una orilla', o => startColossus(player(o), 'coastal_crab', false));
    command('spawn_gorilla', 'Invocar al Gorila de la selva', o => startColossus(player(o), 'gorilla', false));
    command('spawn_golden_owl', 'Invocar al Búho Áureo cerca de ti', o => startColossus(player(o), 'golden_owl', false));
    command('spawn_centipede', 'Invocar al Ciempiés Astral cerca de ti', o => startColossus(player(o), 'astral_centipede', false));
    command('iniciar', 'Iniciar meteorito en la parcela autorizada', (_o, v) => v.start());
    command('aleatorio', 'Un meteorito de prueba a 128–256 bloques, con carga temporal de escena', (_o, v) => v.startRandom());
    command('cancelar', 'Cancelar y retirar solo recursos propios', (_o, v) => v.cancel());
    command('estado', 'Consultar estado de Venue', (o, v) => { const p = o.sourceEntity; if (p instanceof Player)
        p.sendMessage(v.status());
    else
        console.warn(v.status()); });
    command('ensayo', 'Ensayo nativo de inventario 0A', (o, v) => inventoryMenu(player(o), v));
    command('ajuste', 'Cambiar un interruptor de laboratorio', (_o, v, key, on) => v.setFlag(key, on), [{ name: 'warland:venue_ajuste', type: CustomCommandParamType.Enum }, { name: 'activo', type: CustomCommandParamType.Boolean }]);
    command('parcela', 'Autorizar parcela de laboratorio (se excavará terreno)', (o, v, x, y, z) => v.authorizeCoordinates({ x, y, z }, o.sourceEntity?.id ?? 'server'), ['x', 'y', 'z'].map(name => ({ name, type: CustomCommandParamType.Integer })));
    command('excluir', 'Añadir exclusión de Overworld, sin borrar las existentes', (_o, v, x1, y1, z1, x2, y2, z2) => v.exclude({ x: x1, y: y1, z: z1 }, { x: x2, y: y2, z: z2 }), ['x1', 'y1', 'z1', 'x2', 'y2', 'z2'].map(name => ({ name, type: CustomCommandParamType.Integer })));
    command('recuperar', 'Reintentar retirada conservadora', (_o, v) => v.retry(false));
});
function report(origin, error) {
    const text = error instanceof Error ? error.message : String(error), p = origin.sourceEntity;
    if (p instanceof Player && p.isValid)
        p.sendMessage(text);
    else
        console.error(text);
}
world.afterEvents.worldLoad.subscribe(() => {
    registerActionBar();
    registerColossusHealth();
    venue = new Venue(() => !riftBusy() && !smithBusy() && !eventSearchBusy() && !colossiBusy());
    venue.registerSafety();
    registerColossusGear(venue);
    registerPresentation();
    registerEquipment((p, target) => venue.isCombatProtected(target, p) || target.typeId === 'warland_venue:ancient_crystal' || isForgeProtected(target) || isSmithPreview(target) || smithBlocksCombat(p, target));
    registerForge();
    registerArmorLore(p => !hasPendingRiftAnvil(p) && canDescribeArmor(p));
    registerSmithPreview();
    registerHorizonBow();
    registerShadowDaggers();
    registerEventSchedule(venue, startColossus, openScheduledRift); // Los cuatro eventos de Venue comparten un turno de aparición de la estrella.
    registerColossi(venue, now => eventStar('meteor', venue.fault ? undefined : venue.state?.event, now) ??
        eventStar('rift', riftForStar(), now) ?? eventStar('smith', smithForStar(), now));
    registerVoidRift(() => !venue.fault && !venue.state.event && !venue.isSearching() && !smithBusy() && !eventSearchBusy() && !colossiBusy(), s => venue.state.settings.exclusions.some(a => ['overworld', 'minecraft:overworld'].includes(a.dimension) && s.x + 15 >= a.min.x && s.x - 16 <= a.max.x && s.z + 15 >= a.min.z && s.z - 21 <= a.max.z));
    registerKineticLeap();
    registerZephyrCloak(p => !hasPendingRiftAnvil(p) && canDescribeArmor(p));
    registerMoltHook();
    registerPrimordialTotem();
    registerCooldownResync();
    registerRiftAnvilRecovery();
    registerRiftEnchantCombat();
    system.runInterval(() => venue?.tick(), 1);
    if (!venue.fault)
        console.warn(MSG.ready);
});
