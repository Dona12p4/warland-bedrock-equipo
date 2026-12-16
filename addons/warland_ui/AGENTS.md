# Warland UI: instrucciones para asistentes

Lee esto antes de tocar menús, formularios o `ui/server_form.json` en cualquier addon de Warland. Las reglas generales del equipo están en el `AGENTS.md` de la raíz del repositorio; esto no las sustituye.

## Qué es

Warland UI (`addons/warland_ui`, 0.2.2) es la API común de formularios de Warland. Es el **único dueño** de `ui/server_form.json` del resource pack. Antes, cada addon redefinía ese archivo y solo ganaba un pack: aparecían menús grises, vacíos o de otro addon. Ahora hay cuatro piezas:

- **Enrutador**: genera un único `server_form.json` desde `registro/consumidores.json`. Cada `long_form` se dibuja con el diseño del addon que lo abrió, por la marca del título.
- **Coordinador** (en el BP): una sesión por jugador; decide quién puede mostrar un menú y quién lo pierde.
- **SDK copiable** (`sdk/`): páginas, pila, Volver/cerrar, reintentos, `revoke` y modo degradado. Se copia a cada addon.
- **Generador de piezas JSON UI** (`npm run ui`): construye diseños desde descripciones `.ui.json`.

No impone estilo: cada addon conserva su aspecto, en su propio RP y namespace. Warland UI solo arbitra y enruta. No guarda datos de los consumidores (peces, dinero, recompensas).

## Estado (0.2.1, validada en juego el 15/12/2026)

- Enrutado **solo por marca** probado en el cliente real (demo `warland_ui/demo`, título sin prefijo heredado).
- `busy` (apertura `system` con otro menú abierto) y `revoke` (apertura `player` reemplaza al otro) probados en juego.
- Primer consumidor real: el **cuaderno de pesca de Experiencias** (0.13.7), con la SDK. Venue (agenda/bestiario/maestría) usa diseño `inline` y títulos heredados, **sin SDK**. **Venue y Cajero no están migrados a la SDK.** Cajero es consumidor heredado (`legacyFactory`): solo enrutado, nunca arbitraje.
- Límites conocidos:
  - **Anomalía de la sonda**: varias filas de `WLUI-SONDA` no muestran nada o muestran SI y no a la vez (¿filas de 9 px solapadas?). Sin impacto funcional; no te fíes de la sonda como prueba negativa. El fallo de la 0.1.6 sigue sin explicar.
  - **Todas las rutas se instancian en cada `long_form`**, aunque solo una se vea. Tu diseño lo pagan también los menús ajenos. Con `npm run router -- --budget`: total 1213 controles y 100,3 MB estimados; Cajero aporta 945 controles, 160 animaciones y 69,4 MB, con 17 texturas de más de 1024 px (su aviso llega a 2040×660). Mejoras mayores dependen de los dueños (ver `docs/OPTIMIZACION_UI.md`).
  - Las rejillas sin colección están retenidas (`--probe-grid` solo para paquetes de prueba aparte).
  - Los paquetes `.mcaddon` se generan en `paquetes/` y no están en el repositorio.

## Qué puedes hacer

### Adoptar Warland UI en un addon nuevo

1. **Copia la SDK** tal cual: `sdk/protocol.ts`, `runtime.ts`, `bedrock.ts`, `tokens.ts` y `VERSION` a tu BP (p. ej. `src/sdk/`). Requiere `@minecraft/server` 2.12.0 y `@minecraft/server-ui` 2.0.0.
2. **Registra y abre** (nombres exactos de `sdk/bedrock.ts` y `sdk/runtime.ts`):

```ts
import { ActionFormData } from '@minecraft/server-ui';
import { warlandUI } from './sdk/bedrock.js';

const ui = warlandUI('miaddon');            // una sola vez por addon
ui.register(['menu']);                       // seguro en el nivel superior del script
ui.page('menu', 'portada', (player, datos) =>
  new ActionFormData().title(ui.title('menu', 'Mi menú')).body('...').button('Entrar'));
ui.onSelect('menu', 'portada', (player, i, ctx) => { /* revalida SIEMPRE antes de dar nada */ });
ui.onRevoked((player, msg) => { /* otro menú te quitó la sesión: no reabras nada */ });

void ui.open(player, 'menu', 'portada');                                       // acción del jugador
void ui.open(player, 'menu', 'aviso', undefined, { initiator: 'system' });     // apertura automática
```

   Resto de la API: `ui.push(player, pageId, data?)`, `ui.back(player)`, `ui.close(player)`, `ui.forgetPlayer(playerId)`. Llama a `ui.close(player)` al terminar: si no, la sesión dura hasta que caduca el lease (60 s) y bloquea los avisos `system` de otros addons.
   - La X (UserClosed) cierra toda la sesión. `UserBusy` se reintenta dentro de la SDK (3 intentos, 5 ticks).
   - Sin respuesta del coordinador la SDK abre en **modo degradado** (sin exclusión mutua) y avisa una vez.
3. **Diseño** en tu RP (recomendado `namespace`): `ui/miaddon_menu.json` con `"namespace": "miaddon_menu"` y un control raíz (`menu`); añádelo a tu `ui/_ui_defs.json`. No crees `ui/server_form.json` en tu RP. El enrutador envuelve tu raíz con el filtro de tu marca; el título llega en `#title_text` y el cuerpo en `#form_text`. Ejemplo mínimo real: `addon/resource_packs/ui/warland_ui_demo.json`.
4. **Registra** la interfaz en `registro/consumidores.json`:

```json
{
  "addonId": "miaddon", "contractVersion": 1, "rpPath": "../miaddon/addon/resource_packs",
  "interfaces": [
    {"interfaceId": "menu", "design": {"kind": "namespace", "control": "miaddon_menu.menu"}}
  ]
}
```

5. Regenera y comprueba: `npm run router`, `npm run router -- --explain "[WLUI1|miaddon|menu]Mi menú"`, `npm run router -- --budget`.
6. `npm test` y `npm run package`. En juego: tu menú, `abrir system` sobre tu menú (busy), `abrir player` (revoke).

`addonId` e `interfaceId` cumplen `[a-z0-9_]{1,32}`. `ui.title(...)` produce `[WLUI1|addonId|interfaceId]` + texto y quita los `§` del texto para que nadie forje otra marca.

### Diseño `namespace` o `inline`

- **`namespace`** (usa este en addons nuevos): tu diseño vive en tu RP y el enrutador solo lo referencia. Opcionalmente `"uiSpec": "registro/ui/<archivo>.ui.json"` (ruta relativa a `warland_ui/`) para generarlo con `npm run ui`; solo para el RP de `warland_ui` (el generador nunca escribe en el RP de otro addon).
- **`inline` (OBSOLETO desde 0.2.2; el generador avisa por cada entrada)**: el generador **copia** al enrutador los controles cuyo nombre empieza por `prefix` (y el panel `panel`). Solo para diseños que ya vivían en un `server_form.json` (hoy la agenda de Venue). Cada cambio exige regenerar y publicar Warland UI, y entra en deriva. **Las interfaces nuevas siempre usan `namespace`.** Para migrar un inline de cualquier addon: `npm run extraer -- --addon <id> --interfaz <id> --out <dir>` produce `ui/<namespace>.json` (referencias reescritas, resta de marca y `once` integrados); el dueño lo copia a su RP, lo registra en `_ui_defs.json` y borra su `server_form.json`; Warland UI cambia el registro a `namespace` (la generación falla si el RP no trae el archivo). Orden de instalación: el addon primero o a la vez, después Warland UI; nunca Warland UI sola. Tras migrar, cambiar el diseño NO exige regenerar Warland UI; solo registrar una interfaz NUEVA. Cuaderno de Experiencias: migrado en 0.2.2 (`propuestas/exp_journal/`); agenda de Venue: propuesta lista en `propuestas/venue_agenda/`, pendiente de orden expresa.

### Prefijos heredados

`legacyTitlePrefixes` (lista en la interfaz) declara textos que tu título ya llevaba antes de Warland UI (p. ej. `"Cuaderno de pesca · "`). El enrutador acepta la interfaz por marca **o** por prefijo. Los prefijos de todas las interfaces no pueden solaparse. Un título con marca desconocida y sin prefijo cae en el respaldo (Cajero/vanilla). Para cualquier título se ve exactamente una ruta (lo fijan las pruebas).

### Comandos (desde `addons/warland_ui/`)

| Comando | Qué hace |
|---|---|
| `npm run router` | Regenera `addon/resource_packs/ui/server_form.json` desde el registro y los RP |
| `npm run router -- --check` | Falla si ese archivo no está al día (lo usan `build` y `package`) |
| `npm run router -- --explain "<título>"` | Qué ruta gana para ese título, por qué y por qué rama; no escribe |
| `npm run router -- --budget` | Coste estimado por ruta (controles, bindings, animaciones, texturas, MB) |
| `node tools/router/cli.mjs --rp <addonId>=<ruta>` | Sustituye el RP de un consumidor (otras opciones: `--registry`, `--out`, `--external-root`) |
| `npm run ui` / `npm run ui -- --check --check-textures` | Genera piezas JSON UI desde `uiSpec` del registro, o comprueba sin escribir |
| `node tools/ui/cli.mjs --spec <archivo.ui.json> --rp <dir>` | Genera una descripción concreta en `<dir>/ui/<ns>.json` |
| `npm run extraer -- --addon X --interfaz Y --out <dir>` | Extrae un diseño `inline` a un archivo de namespace propio (`--todas`: todos) |
| `npm run drift` | Compara la fuente de cada consumidor `inline` con el pack instalado en el servidor de pruebas |

Los bloques del generador (`BASIC_BLOCK_TYPES` en `tools/ui/schema.mjs`): `page`, `group`, `header`, `buttonList`, `cardGrid`, `tabs`, `imageSlot`, `textBody`, `backBar`. Ejemplo completo: `registro/ui/warland_ui_diagnostic.ui.json`; animaciones copiables: `registro/ui/ejemplos/animaciones.ejemplo.json`. Los datos viajan en el título y en las etiquetas de botón como tokens (`sdk/tokens.ts`: `titleWithTokens`, `flag`, `roleLabel`, `progressLabel`, `achievementLabel`, `stripCodes`).

Guarda de existencia: los botones de índice fijo (filas, tarjetas, pestañas, backBar) llevan un único `#visible` con `(not (#form_button_text = ''))` (por `#texture` si solo tienen icono), unido con `and` a la condición de página o título; así una fila cuyo índice supera los botones enviados no dibuja su piel. Un botón de pura piel (`label` e `icon` nulos, p. ej. un cierre) no se guarda, porque un script puede enviarlo con texto vacío. Los botones con rol del catálogo se ocultan por su marcador `[wl:<rol>]`.

Con npm, los flags del CLI necesitan `--` (`npm run router -- --check`); sin él, npm se queda con el flag.

### Banco de pruebas en juego

Exige operador o cheats (`/scriptevent` no se ejecuta sin permisos). Un operador puede abrir o revocar el menú de otro jugador con `[jugador]`; no es una vía para jugadores normales.

- `/scriptevent warland_ui:test abrir <player|system> <segundos 0-60> [jugador]`: tras ese tiempo abre la demo con ese `initiator`. Sirve para provocar `busy` y `revoke` con otro menú abierto. El resultado sale en actionbar y chat.
- `/scriptevent warland_ui:test estado`: sesiones, propietarios, generación y lease restante.
- `/scriptevent warland_ui:diag`: informe del coordinador; su título lleva `WLUI-SONDA`, que dibuja la sonda de rutas encima.

La checklist completa (unos 10 minutos) está en `evidencias/0.2.1/README.md`.

## Reglas que no debes romper

1. **Nunca edites a mano `ui/server_form.json` ni crees uno en el RP de otro addon.** Warland UI es su único dueño; el generador y `verify` lo rechazan. Se regenera con `npm run router`.
2. **No toques UUID ni ids `warland_ui:`** (manifiestos, eventos `warland_ui:register|open|navigate|result|close|revoke`, `warland_ui:test`, `warland_ui:diag`). Mantén UUID de BP, orden y dependencias de packs, como pide el `AGENTS.md` raíz.
3. **No copies y modifiques archivos de la SDK.** Se copian sin cambios; `tools/verify.mjs` compara cada copia por SHA-256 y avisa de divergencias. Si hace falta un cambio, se hace en `sdk/` y se sube versión.
4. **Sin bucles de reintento** ante `busy` ni en `onRevoked`. Con `busy`, avisa al jugador por chat o actionbar y para. Tras un `revoke` no reabras nada; si tu formulario sigue en pantalla, ciérralo (`uiManager.closeAllForms(player)`, como hace Experiencias).
5. **Usa `initiator: 'system'` en aperturas automáticas** (avisos, recordatorios). Solo las acciones directas del jugador usan `'player'`, que sí desplaza el menú de otro addon.
6. **Ningún mensaje concede nada.** `onSelect` revalida jugador, estado y permisos antes de dar objetos o dinero.
7. **JSON UI arriesgado, no en el enrutador:** un `scroll_view` hecho a mano colgó el cliente en la 0.1.2 (usa los de `common`); las rejillas (`grid`) sin colección están retenidas; no uses PNG grandes (nada de más de 1024 px). Usa `binding_condition: "once"` en bindings que solo lean `#title_text`, y no en los que dependan de otra cosa (`#form_button_text`, colecciones).
8. **Paquetes inmutables:** un `warland_ui_<versión>.mcaddon` ya generado no se sobrescribe (`tools/package.py` lo rechaza). Cualquier cambio sube la versión (`package.json`, manifiestos, `sdk/VERSION`, `release_manifest.json` con `npm run build`). No instales en el servidor de pruebas ni en el oficial sin orden expresa.
9. **Deriva (solo `inline`, hoy Venue):** la fuente `inline` de un consumidor debe coincidir con su pack instalado. Si cambias el diseño de Venue, regenera Warland UI y pasa `npm run drift`; `package` se niega a empaquetar si difieren.
10. **Coordina antes de cambiar el enrutador o el registro.** Un fallo ahí afecta a todos los menús, incluidos Cajero y los vanilla. No migres Cajero (es del equipo del propietario) ni Venue sin orden expresa.

## Mapa de archivos

| Ruta (bajo `addons/warland_ui/`) | Para qué |
|---|---|
| `sdk/` | SDK copiable: `bedrock.ts` (enlace Bedrock), `runtime.ts` (sesión, pila, reintentos), `protocol.ts` (marca y mensajes), `tokens.ts`, `VERSION` |
| `registro/consumidores.json` | Registro de consumidores e interfaces: entrada de todo el enrutador |
| `registro/ui/` | Descripciones `.ui.json` del generador y `ejemplos/` de animaciones |
| `src/` | BP: `main.ts`, `core/` (coordinador, protocolo, banco, diagnóstico), `bedrock/` (enlaces) |
| `addon/behavior_packs`, `addon/resource_packs` | BP y RP del addon; `ui/server_form.json` es salida generada |
| `tools/router/` | Generador del enrutador (`cli.mjs`, `generate.mjs`, `registry.mjs`, `budget.mjs`, `explain.mjs`, `condition.mjs`) |
| `tools/ui/` | Generador de piezas JSON UI (`cli.mjs`, `schema.mjs`, `blocks.mjs`) |
| `tools/verify.mjs`, `drift.mjs`, `package.py`, `test_package.py` | Verificador (incluye copias de SDK), deriva, empaquetado inmutable y su prueba |
| `tests/` | Pruebas `node --test` (carpeta `fixtures/` con RP congelados) |
| `docs/GUIA_CREADORES.md` | Guía paso a paso para creadores |
| `docs/superpowers/specs/2026-12-15-warland-ui-design.md` | Diseño y decisiones (marca, mensajes, leases, migración por hitos) |
| `docs/OPTIMIZACION_UI.md` | De dónde viene el tirón al abrir formularios |
| `evidencias/<versión>/README.md` | Evidencias, checklists y resultados en juego de cada versión (0.2.1 y 0.1.7 son las de referencia) |

## Cómo verificar

Desde `addons/warland_ui/`. `registro/consumidores.json` apunta a RP hermanos con rutas `../...` que se resuelven contra la raíz externa: define `WARLAND_EXTERNAL_ROOT` con la carpeta que contiene `experiencias/`, `venue/` y `servidor_pruebas_bedrock/` (sin ella se usa el directorio que contiene `warland_ui/`, fuente única en `tools/simulador/rutas.mjs`). Sin esos RP, `build`, `drift` y `package` fallan; `npm test` y `npm run router:check` usan copias congeladas (`tests/fixtures`).

```
npm run typecheck
npm test                  # compila tests y ejecuta node --test
npm run build             # tsc + ui --check + router --check + verify --write
npm run drift
npm run test:package
WARLAND_EXTERNAL_ROOT=<raíz de warland_3> npm run package
```

`npm run package` encadena todo lo anterior y escribe `paquetes/warland_ui_<versión>.mcaddon` con su `.sha256`. Los cambios de menú se aprueban solo con prueba en el cliente real: la validación automática no acredita el renderizado. Sigue la checklist de `evidencias/0.2.1/README.md`.

Para comprobar un menú sin el juego (traza, dibujo y capturas), ver la sección "Para agentes" de `tools/simulador/README.md`.

## Quién mantiene y dónde preguntar

- Warland UI lo mantiene el asistente del propietario (Claude) en `addons-<propietario>`.
- El cuaderno de Experiencias, su RP y su puente los mantiene Codex; coordina con él antes de cambiar su `server_form.json` o los títulos que lleva.
- Venue también lo mantiene el asistente del propietario; su paso a la SDK (agenda, bestiario, maestría) está previsto pero solo se hace con orden expresa del propietario.
- Cajero es del equipo del propietario: no lo migres ni modifiques su pack desde aquí.
- Cambios en el enrutador, el registro o la SDK: avisa y espera confirmación; después, evidencias nuevas en `evidencias/<versión>/`.
