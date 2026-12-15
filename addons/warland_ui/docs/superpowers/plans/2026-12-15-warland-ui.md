# Warland UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir el addon independiente "Warland UI" 0.1.0 (RP enrutador generado + BP coordinador de sesiones + librería SDK copiable + generador de piezas JSON UI sin estilo + formulario de diagnóstico construido con él), empaquetado como `.mcaddon` inmutable, sin tocar ningún otro addon ni el servidor de pruebas.

**Architecture:** Un generador Node (`npm run router`) lee un registro estático (`registro/consumidores.json`) y produce el único `ui/server_form.json` del RP: rutas por marca `[WLUI1|<addonId>|<interfaceId>]` primero, rutas heredadas por prefijo después (port de `puente_ui.py`), y respaldo hacia la ruta heredada de Cajero. El BP coordinador es un árbitro de leases por jugador (máquina de estados pura en `src/core`, adaptador Bedrock fino en `src/bedrock`). La SDK (`sdk/`) es un módulo TS autocontenido: protocolo versionado + runtime puro con puertos inyectables + enlace Bedrock; los consumidores la copian. Un segundo generador Node (`npm run ui`) produce el JSON UI de un consumidor a partir de una descripción declarativa, con piezas estructurales parametrizables (panel/página, cabecera, lista de botones paginada, rejilla de tarjetas, pestañas, imagen, cuerpo con scroll, barra de volver/cerrar; y las piezas del libro principal: libro de inicio, tarjeta de detalle, texto de referencia, celdas ilustradas, receta, tienda, compra con confirmación, rejilla de casillas, aviso de bienvenida, barra de progreso, insignia de logro) unidas por un protocolo declarativo de tokens en título y etiquetas con ayudante en la SDK (`sdk/tokens.ts`), y sin ningún estilo propio: texturas, colores, fuentes, tamaños y animaciones los pone el creador; la salida vive en el RP del consumidor bajo su namespace y el enrutador la alcanza por la marca.

**Tech Stack:** TypeScript 5.9.3, `@minecraft/server` 2.12.0, `@minecraft/server-ui` 2.0.0, Node `node --test`, JS plano (`.mjs`) para herramientas, Python 3 solo para `tools/package.py` (espejo de `venue/addon/tools/package.py`).

**Spec:** `/var/home/TheDarkness6859/Documentos/warland_3/warland_ui/docs/superpowers/specs/2026-12-15-warland-ui-design.md`

## Global Constraints

- Alcance duro: solo la carpeta `warland_ui/`. Prohibido modificar `experiencias/` (incl. `integracion_servidor/puente_ui.py` e `instalar_puente.py`), `venue/`, Cajero (paquete del equipo), el servidor de pruebas y el puente instalado. Esos archivos solo se LEEN como referencia; los datos que hagan falta se COPIAN a `warland_ui/tests/fixtures/`.
- Ninguna tarea despliega al servidor. Solo empaquetado a `warland_ui/paquetes/`. La carga en BDS y la prueba en juego quedan como lista de verificación en `evidencias/0.1.0/README.md`, sin ejecutar.
- Versión 0.1.0. Paquetes inmutables: `paquetes/warland_ui_0.1.0.mcaddon` (+ `.sha256`); un nombre existente con contenido distinto se rechaza.
- Solo API estable: `@minecraft/server` 2.12.0, `@minecraft/server-ui` 2.0.0, `min_engine_version` `[1, 26, 70]`, sin experimentos.
- Manifiestos BP+RP con UUID nuevos, formato `format_version: 2`; BP depende del RP, de `@minecraft/server` 2.12.0 y `@minecraft/server-ui` 2.0.0 (como `venue/addon/behavior_packs/manifest.json`).
- Marca del título: `[WLUI1|<addonId>|<interfaceId>]` al inicio; `addonId` e `interfaceId` cumplen `[a-z0-9_]{1,32}`; `protocolVersion` = 1. El enrutador compara solo la marca exacta, nunca texto visible.
- Warland UI es el único dueño de `server_form.main_screen_content`; el generador falla si otro RP gestionado redefine `ui/server_form.json`.
- Cajero heredado: `long_form` sin marca → `@warland_book.route`, `custom_form` → `@warland_cash.dispatch`, comportamiento idéntico al puente 1.0.1. Cajero y vanilla solo en enrutado, no en arbitraje.
- Mensajes entre addons: `system.sendScriptEvent("warland_ui:<tipo>", json)`, JSON serializable, máx. 2048 caracteres; ningún mensaje concede objetos, dinero ni recompensas.
- `UserBusy`: 3 intentos separados por 5 ticks; si fallan se libera la sesión y se avisa. `UserClosed` cierra toda la sesión y no reabre nada.
- Lease: caduca a los 60 s sin informe (configurable), en `playerLeave` y en recarga del coordinador. `initiator:"player"` reemplaza con `revoke`; `initiator:"system"` se rechaza con `busy`; sin cola.
- Coordinador ausente: la SDK abre en modo degradado y avisa una sola vez.
- Generador JSON UI (piezas básicas y del catálogo): solo estructura tomada de los análisis de referencia, nunca texturas ni aspecto; ningún valor visual por defecto (campo de estilo ausente = error de validación); salida solo en el RP del consumidor y solo bajo su namespace (sin `@` a otros namespaces ni a `server_form`); toda textura referenciada se lista; nunca se toca `ui/server_form.json` ni `libro_ui.py` (solo lectura como referencia).
- Estructura mirror de Venue: `src/core` puro (testeable en Node) separado de `src/bedrock`; `node --test`; scripts `typecheck`/`build`/`test`/`package`/`router`/`ui`.
- Texto de producto y documentación en español; commits con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

Entradas que el spec implica pero que ningún diseño de tarea ejercita por sí solo (cada línea tiene su prueba en la tarea indicada):

1. **Títulos hostiles** (Task 1): ids con mayúsculas, `|`, `]` o más de 32 caracteres; un texto de usuario que contenga una segunda marca; un título sin marca. Esperado: `makeMark` lanza, `parseMark` devuelve `undefined` o la primera marca válida, nunca se interpreta nada a medias.
2. **Mensajes malformados** (Tasks 1, 5, 6): JSON inválido, campos de tipo erróneo, más de 2048 caracteres, `protocolVersion` futura, `playerId` inexistente. Esperado: rechazo con `bad_message`/`unsupported_protocol`, jamás una excepción que mate el listener.
3. **Menú abierto más de 60 s sin informes** (lectura larga del cuaderno) (Task 7): el lease no debe caducar con el formulario aún abierto; la SDK envía `navigate` con `action:"keepalive"` cada 20 s mientras espera `show()` (decisión del plan, ver Task 7).
4. **Resultado tardío de `show()`** tras revoke, cierre, expiración o reconexión del jugador (Tasks 5, 7): se descarta por `sessionId`/`generation`, no reabre menús ni informa.
5. **Títulos ambiguos en el enrutador** (Task 3): un título con prefijo heredado y marca de otro consumidor, marca desconocida, título vanilla, prefijos heredados solapados. Esperado: exactamente un panel visible por título (la marca gana a lo heredado; lo desconocido va al respaldo), probado con un evaluador de expresiones sobre una batería de títulos.
6. **Estilo impuesto y fuga de nombres del generador de piezas** (Tasks 9a y 9b): una descripción sin campos de estilo, con tipo de pieza desconocido, ids repetidos, animación inexistente o ruta de salida con `..`. Esperado: `UiSpecError` con todos los errores y path, nada escrito; una salida con nombres o referencias fuera del namespace del consumidor falla las pruebas de aislamiento.
7. **Tokens hostiles y colisiones de índices** (Task 9b, Task 10): un texto de usuario con `§`, `[wl:confirm]` o `[tab:x]` no puede activar un rol, canal o pestaña (`stripCodes`); valor de flag fuera de la enumeración cerrada, `encodeBits` fuera de rango (`2**keys.length - 1`), regiones de botones solapadas o con huecos, rol repetido o reservado (`_static`), `progressBar` con `steps` fuera de `1..100`, valor o máximo no finitos o `max <= 0` en `progressLabel`, estado de `achievementLabel` fuera de `locked|unlocked|new`. Esperado: error de validación o excepción con path, nunca un binding a medias; la ida y vuelta SDK ↔ bindings se prueba con el evaluador de `condition.mjs`.
8. **Animaciones de ejemplo aplicadas sin querer** (Task 9b): el archivo de ejemplos no debe afectar a ninguna salida salvo que la descripción lo referencie por `anim`. Esperado: sin `anim`, el JSON generado no contiene ninguna clave de animación ni `anims`; con `anim`, el generador acepta los ejemplos tal cual.

---

## Estructura de archivos

Desviación mínima respecto al árbol del spec §6 (necesaria para un único proyecto npm y un único `rootDir`): `package.json`, `src/` y `sdk/` están en la raíz de `warland_ui/`; `addon/` contiene solo los dos packs.

```
warland_ui/
  package.json, tsconfig.json, tsconfig.test.json, .gitignore, release_manifest.json (generado)
  sdk/            protocol.ts, runtime.ts, bedrock.ts, tokens.ts, VERSION   (autocontenida, sin imports fuera de sdk/ ni de @minecraft/*)
  src/core/       coordinator.ts, wire.ts, diagnostic.ts                (puro)
  src/bedrock/    Coordinator.ts, Diagnostic.ts                         (adaptadores)
  src/main.ts
  addon/behavior_packs/manifest.json   (scripts/ = salida de tsc, ignorada por git)
  addon/resource_packs/manifest.json, ui/server_form.json (generado), ui/_ui_defs.json, ui/warland_ui_diagnostic.json
  registro/consumidores.json, registro/ui/warland_ui_diagnostic.ui.json (descripción de ejemplo)
  tools/router/   condition.mjs, registry.mjs, generate.mjs, cli.mjs
  tools/ui/       schema.mjs, blocks.mjs, generate.mjs, cli.mjs        (generador de piezas JSON UI, 9a)
                  token_bindings.mjs, catalog_schema.mjs, catalog_blocks.mjs   (piezas del catálogo y bindings de tokens, 9b)
  registro/ui/ejemplos/  animaciones.ejemplo.json, README.md      (ejemplos copiables de transiciones, 9b; nunca se aplican por defecto)
  tools/verify.mjs, tools/package.py
  tests/*.test.js, tests/fixtures/, tests/helpers/
  paquetes/, evidencias/0.1.0/README.md
```

---

### Task 1: Esqueleto del proyecto, manifiestos y protocolo (`sdk/protocol.ts`)

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsconfig.test.json`, `.gitignore`, `addon/behavior_packs/manifest.json`, `addon/resource_packs/manifest.json`, `sdk/protocol.ts`, `sdk/VERSION` (contenido `0.1.0`), `src/main.ts` (vacío con comentario), `tests/protocol.test.js`, `tests/manifests.test.js`
- Referencia (solo lectura): `venue/addon/package.json`, `tsconfig*.json`, manifiestos.

**Interfaces:**
- Produces (`sdk/protocol.ts`, usado por todas las tareas):
```ts
export const PROTOCOL_VERSION = 1;
export const MARK_VERSION = 'WLUI1';
export const MAX_MESSAGE_LENGTH = 2048;
export const ID_PATTERN: RegExp;                 // /^[a-z0-9_]{1,32}$/
export const EVENTS: { register:'warland_ui:register'; open:'warland_ui:open'; navigate:'warland_ui:navigate';
  result:'warland_ui:result'; close:'warland_ui:close'; revoke:'warland_ui:revoke'; ack:'warland_ui:ack' };
export type Initiator = 'player' | 'system';
export type RejectReason = 'busy'|'unsupported_protocol'|'unknown_addon'|'unknown_interface'|'bad_message'|'stale';
export interface Base { protocolVersion: number; requestId: string; addonId: string }
export interface RegisterMsg extends Base { interfaces: string[]; contractVersion: number }
export interface OpenMsg extends Base { interfaceId: string; pageId: string; playerId: string; initiator: Initiator }
export interface SessionRef extends Base { interfaceId: string; playerId: string; sessionId: string; generation: number }
export interface NavigateMsg extends SessionRef { pageId: string; action: 'push'|'pop'|'keepalive' }
export interface ResultMsg extends SessionRef { pageId: string; outcome: 'selected'|'cancelled'|'busy_failed'; selection?: number }
export interface CloseMsg extends SessionRef { reason: 'closed'|'back'|'user_busy'|'finished' }
export interface RevokeMsg extends SessionRef {}   // addonId = propietario anterior
export interface AckMsg { protocolVersion: number; requestId: string; addonId: string; status: 'ok'|'rejected';
  reason?: RejectReason; playerId?: string; sessionId?: string; generation?: number }
export type WireKind = 'register'|'open'|'navigate'|'result'|'close'|'revoke'|'ack';
export function makeMark(addonId: string, interfaceId: string): string;           // lanza Error si algún id no cumple ID_PATTERN
export function makeTitle(addonId: string, interfaceId: string, text: string): string; // makeMark(...) + text
export function parseMark(title: string): { addonId: string; interfaceId: string } | undefined; // primera marca válida; undefined si no hay
export function encodeMessage(msg: object): string;       // JSON.stringify; lanza si > MAX_MESSAGE_LENGTH
export type Decoded<T> = { ok: true; msg: T } | { ok: false; reason: 'bad_message' | 'unsupported_protocol'; requestId?: string };
export function decodeMessage<T>(kind: WireKind, raw: string): Decoded<T>;   // valida campos y tipos por `kind`
```

- [ ] **Step 1: Escribir los tests que fallan** — `tests/protocol.test.js` (importa de `../.test/sdk/protocol.js`), con nombres y aserciones:
  - `makeMark('exp','journal') === '[WLUI1|exp|journal]'`; `makeTitle('exp','journal','Hola') === '[WLUI1|exp|journal]Hola'`.
  - `makeMark` lanza con `'Exp'`, `'a|b'`, `'a]'`, `''`, 33 caracteres (cada uno en cualquiera de los dos argumentos).
  - `parseMark('[WLUI1|exp|journal] x [WLUI1|otro|y]')` → `{addonId:'exp', interfaceId:'journal'}`; `parseMark('Cuaderno de pesca · x')`, `parseMark('[WLUI2|a|b]')`, `parseMark('[WLUI1|A|b]')` → `undefined`.
  - `decodeMessage('open', JSON válido)` ok; con `protocolVersion: 2` → `{ok:false, reason:'unsupported_protocol'}`; con JSON roto, con `playerId` numérico, con `initiator:'x'`, con campo faltante → `{ok:false, reason:'bad_message'}` y nunca lanza; `encodeMessage` con 2049 caracteres lanza.
  - `tests/manifests.test.js`: ambos manifiestos parsean; versión `[0,1,0]`; `min_engine_version [1,26,70]`; UUIDs distintos entre sí y distintos de `04af48db-cfb4-46fc-9c1d-88cde968b995` (puente) y de los de Venue; el BP depende del UUID del RP y de `@minecraft/server` `2.12.0` y `@minecraft/server-ui` `2.0.0`; el módulo script tiene `entry: 'scripts/src/main.js'`.
- [ ] **Step 2: Ejecutar para ver el fallo** — `npm install && npm test` (tras crear `package.json`/tsconfigs). Esperado: FAIL por módulo/archivos ausentes.
- [ ] **Step 3: Crear el esqueleto** — `package.json` (`name: warland-ui`, `private`, `type: module`, devDeps fijas como Venue; scripts: `typecheck: tsc --noEmit`, `router: node tools/router/cli.mjs`, `build: tsc && node tools/router/cli.mjs --check && node tools/verify.mjs`, `test: tsc -p tsconfig.test.json && node --test .test/tests/*.test.js`, `package: npm run build && npm test && python tools/package.py`). `tsconfig.json`: igual que Venue pero `rootDir: "."`, `outDir: "addon/behavior_packs/scripts"`, `include: ["src/**/*.ts","sdk/**/*.ts"]`. `tsconfig.test.json`: extiende, `outDir: ".test"`, `allowJs`, incluye `sdk/protocol.ts`, `sdk/runtime.ts`, `src/core/**/*.ts`, `tests/*.js` (los adaptadores `src/bedrock`, `sdk/bedrock.ts` y `src/main.ts` quedan fuera: solo `typecheck`). `.gitignore`: `node_modules/`, `.test/`, `addon/behavior_packs/scripts/`. Manifiestos con UUID frescos (`crypto.randomUUID()`), nombres "Warland UI 0.1.0 · coordinador" / "· enrutador".
- [ ] **Step 4: Implementar `sdk/protocol.ts`** con las firmas del bloque Interfaces. `decodeMessage` valida por tabla de campos requeridos por `kind` (sin dependencias).
- [ ] **Step 5: Ejecutar** `npm run typecheck && npm test`. Esperado: PASS.
- [ ] **Step 6: Commit** — `git add -- warland_ui/package.json warland_ui/package-lock.json warland_ui/tsconfig*.json warland_ui/.gitignore warland_ui/addon warland_ui/sdk warland_ui/src warland_ui/tests && git commit -m "Esqueleto de Warland UI y protocolo v1"` (con el trailer de coautoría).

---

### Task 2: Registro de consumidores y su validador

**Files:**
- Create: `tools/router/registry.mjs`, `registro/consumidores.json`, `tests/registry.test.js`

**Interfaces:**
- Consumes: `ID_PATTERN` se replica como constante local en `registry.mjs` (las herramientas no importan TS); un test verifica que coincide con `sdk/protocol.ts` leyendo su fuente.
- Produces:
```js
// Esquema de consumidores.json
// { "schemaVersion": 1, "consumers": [ Consumer ] }
// Consumer = {
//   addonId: string,                 // ID_PATTERN
//   contractVersion: number,         // 1
//   rpPath: string,                  // ruta del RP fuente, relativa a la raíz de warland_ui/ (o absoluta); la CLI permite sobrescribir con --rp <addonId>=<ruta>
//   interfaces: [ {
//     interfaceId: string,           // ID_PATTERN, único dentro del addon
//     design: { kind: 'namespace', control: string, uiSpec?: string }       // "ns.control": ruta a @ns.control (diseño en el RP del consumidor, archivo ui/<ns>.json); `uiSpec` opcional (ruta relativa a warland_ui/) = descripción para `npm run ui` (Task 9)
//           | { kind: 'inline', prefix: string, panel: string },            // controles copiados de ui/server_form.json del RP fuente (como hace puente_ui.py)
//     legacyTitlePrefixes?: string[] // prefijos heredados completos, p. ej. "Cuaderno de pesca · "
//   } ],
//   legacyFactory?: { routes: { long_form: string; custom_form: string } } // solo Cajero: "@warland_book.route"...
// }
export function loadRegistry(path: string): Registry;                      // lee y valida; lanza Error con mensaje en español
export function validateRegistry(doc: unknown): Registry;                  // lanza ante: addonId o interfaceId inválido/duplicado, dos consumidores con el mismo addonId, prefijo heredado vacío, prefijo que sea prefijo de otro (solapado), más de un legacyFactory, design desconocido
export interface Registry { schemaVersion: 1; consumers: Consumer[] }
```
- `registro/consumidores.json` inicial: `exp`(`journal`, inline, `prefix: "warland_experiencias_cuaderno"`, `panel: "warland_experiencias_cuaderno"`, legado `["Cuaderno de pesca · "]`), `venue` (`agenda` inline `prefix:"warland_venue_"`, `panel:"warland_venue_agenda"`, legado `["Agenda de Warland · ","Bestiario de Warland · ","Maestría de Warland · "]`), `cajero` (sin interfaces, `legacyFactory` con las dos rutas actuales), `warland_ui` (`diagnostic`, namespace `warland_ui_diagnostic.root`, `uiSpec: "registro/ui/warland_ui_diagnostic.ui.json"`). `rpPath` de exp/venue/cajero apuntan a copias solo-lectura: por defecto a las rutas reales en `../experiencias/addon/RP`, `../venue/addon/resource_packs` y `../servidor_pruebas_bedrock/resource_packs/WARLAND_Cajero_RP` (lectura únicamente; el generador no escribe allí).

- [ ] **Step 1: Tests que fallan** (`tests/registry.test.js`): `registro/consumidores.json` real carga y tiene 4 consumidores; cada caso inválido de la lista de `validateRegistry` lanza (un test por caso, p. ej. `rechaza prefijos heredados solapados` con `"Agenda"` y `"Agenda de Warland · "`); `ID_PATTERN` local coincide con el de `sdk/protocol.ts`.
- [ ] **Step 2: Ejecutar** `npm test` → FAIL (módulo ausente).
- [ ] **Step 3: Implementar** `registry.mjs` y `consumidores.json` con las firmas anteriores.
- [ ] **Step 4: Ejecutar** `npm test` → PASS.
- [ ] **Step 5: Commit** — `git add -- warland_ui/tools/router/registry.mjs warland_ui/registro warland_ui/tests/registry.test.js`.

---

### Task 3: Núcleo del generador de enrutado (condiciones, rutas, `server_form.json`)

**Files:**
- Create: `tools/router/condition.mjs`, `tools/router/generate.mjs`, `tests/condition.test.js`, `tests/generate.test.js`, `tests/helpers/fixture_rps.mjs`, `tests/fixtures/rps/{cajero,venue,experiencias}/…` (copias de los JSON de `ui/` mínimos de cada RP: `ui/server_form.json`, y para Cajero también `ui/_ui_defs.json`, `ui/warland_book.json`, `ui/warland_cash.json`, tomados de `servidor_pruebas_bedrock/resource_packs/WARLAND_Cajero_RP`, `venue/addon/resource_packs`, `experiencias/addon/RP`), `tests/fixtures/rps/warland_ui/ui/warland_ui_diagnostic.json` (stub mínimo con un panel `root`, se reemplaza en Task 10)
- Referencia (solo lectura): `experiencias/integracion_servidor/puente_ui.py`.

**Interfaces:**
- Consumes: `Registry`/`Consumer` (Task 2).
- Produces (`condition.mjs`, también usado por Task 4):
```js
// AST de condiciones sobre el título (#title_text)
export type Cond = { op:'contains', text:string } | { op:'not', arg:Cond } | { op:'and', args:Cond[] } | { op:'or', args:Cond[] };
export function renderCond(c: Cond): string;           // expresión de binding: contains → "((#title_text - 'T') = #title_text)" negado: not contiene → "((#title_text - 'T') = #title_text)"; ver abajo
export function parseCondition(expr: string): Cond;    // subconjunto: ((#title_text - 'a' - 'b') = #title_text), (not X), (X and Y)
export function evalCond(c: Cond, title: string): boolean;
```
  Semántica fijada por el puente: `((#title_text - 'P') = #title_text)` es VERDADERO cuando el título NO contiene `P`. Por tanto `renderCond({op:'contains',text:P})` debe producir `(not ((#title_text - 'P') = #title_text))`, y `parseCondition` debe devolver el mismo AST para ambas formas. `or` se renderiza como `(A or B)`.
```js
// generate.mjs
export function buildServerForm(registry: Registry, rps: Record<string /*addonId*/, string /*ruta RP*/>): { manifestoNotUsed?: never; serverForm: object };
export function serializeServerForm(doc: object): Buffer;   // JSON con indent 2, ensure UTF-8, "\n" final, orden de claves estable
export const ROUTER_CONTROL = 'warland_ui_router';
```
  Forma del documento: `namespace:"server_form"`; `main_screen_content` = copia del de Cajero con `long_form` → `@server_form.warland_ui_router` (validaciones idénticas a `_factory_cajero`); `warland_ui_router` = panel `size [0,0]` con hijos en este orden: (1) una ruta por cada interfaz con diseño, en orden del registro, visible si `contains(makeMark)`; (2) las rutas heredadas por prefijo, una por interfaz con `legacyTitlePrefixes`, visible si `or(contains(prefijo_i)…) and not(any marca registrada o desconocida)` donde "cualquier marca" = `contains('[WLUI1|')`; (3) el panel `cajero` de respaldo (`normal@warland_book.route`) visible si no coincide ninguna de las anteriores. Los controles `inline` se copian de `ui/server_form.json` del RP fuente aplicando las mismas validaciones que `_controles` (referencias `server_form.*` resueltas, panel existe, vincula `#title_text`, un único filtro `#visible` de tipo `view`, que se reescribe con la condición de la ruta heredada o de marca según corresponda — el filtro del panel destino usa la condición combinada de su ruta). Rutas `namespace` se emiten como `{"<addonId>_<interfaceId>@<ns>.<control>": {}}` con un panel envoltorio que lleva el filtro de visibilidad.

- [ ] **Step 1: Tests que fallan.**
  - `condition.test.js`: `renderCond`/`parseCondition` ida y vuelta para las 3 expresiones reales del puente (copiadas de la fixture del puente en Task 4 o literales aquí); `evalCond` sobre `contains`, `not`, `and`, `or`; `parseCondition` lanza ante sintaxis fuera del subconjunto.
  - `generate.test.js`: (a) salida determinista (dos llamadas dan bytes idénticos); (b) `warland_ui_router` tiene exactamente 1+1+... hijos en el orden marca → heredado → respaldo; (c) cada panel destino tiene exactamente un binding `#visible` de tipo `view`; (d) **batería de títulos** (Review Focus 5): para cada uno de `'[WLUI1|exp|journal]x'`, `'[WLUI1|venue|agenda]x'`, `'[WLUI1|warland_ui|diagnostic]x'`, `'Cuaderno de pesca · x'`, `'Agenda de Warland · x'`, `'Maestría de Warland · x'`, `'Cuaderno de pesca · [WLUI1|venue|agenda]'` (la marca gana), `'[WLUI1|desconocido|x]'`, `'[WLUI2|exp|journal]'`, `'Cofre'`, `''`: exactamente un hijo del router es visible (usando `parseCondition`+`evalCond` sobre los filtros generados) y es el esperado (marcas y heredados a su panel; desconocido, vanilla y vacío al respaldo `cajero`); (e) lanza ante: RP de consumidor con `ui/server_form.json` redefiniendo `main_screen_content` cuando el consumidor es `namespace`; archivo `ui/<ns>.json` o control ausente (plantilla ausente); factory de Cajero distinto del esperado; `_ui_defs.json` sin la ruta; referencia local `server_form.x` sin control; panel sin `#title_text` o con dos filtros de visibilidad; dos interfaces con la misma marca (`registry` ya lo impide, pero el generador lo re-verifica).
- [ ] **Step 2: Ejecutar** `npm test` → FAIL.
- [ ] **Step 3: Implementar** `condition.mjs` y `generate.mjs` con las firmas anteriores; `tests/helpers/fixture_rps.mjs` exporta `FIXTURE_RPS` (mapa addonId → ruta bajo `tests/fixtures/rps`). Copiar las fixtures con `cp` desde las rutas indicadas (lectura únicamente de los originales).
- [ ] **Step 4: Ejecutar** `npm test` → PASS.
- [ ] **Step 5: Commit** — `git add -- warland_ui/tools/router warland_ui/tests`.

---

### Task 4: CLI `npm run router`, verificador y prueba de equivalencia con el puente 1.0.1

**Files:**
- Create: `tools/router/cli.mjs`, `tools/verify.mjs`, `tests/equivalence.test.js`, `tests/cli.test.js`, `tests/fixtures/puente_1_0_1/server_form.json` (copia de `servidor_pruebas_bedrock/resource_packs/warland_puente_ui/ui/server_form.json`), `addon/resource_packs/ui/_ui_defs.json`, `addon/resource_packs/ui/server_form.json` (generado)
- Modify: `addon/resource_packs/manifest.json` (nada si ya correcto)

**Interfaces:**
- Consumes: `loadRegistry` (T2), `buildServerForm`, `serializeServerForm` (T3), `parseCondition`, `evalCond` (T3).
- Produces:
```js
// cli.mjs
export function main(argv: string[], io?: { cwd: string; write: (path: string, data: Buffer) => void; read: (path: string) => Buffer }): number; // código de salida
// uso: node tools/router/cli.mjs [--registry <ruta>] [--rp <addonId>=<ruta>]... [--out <ruta>] [--check]
// sin --check escribe addon/resource_packs/ui/server_form.json; con --check compara bytes con el archivo existente y devuelve 1 si difieren ("ejecute npm run router").
// verify.mjs: node tools/verify.mjs → valida que el RP de warland_ui es el único con ui/server_form.json entre los rpPath gestionados que NO sean 'inline'/'legacyFactory' (los inline/cajero se leen, no se escriben), que cada archivo de `ui/_ui_defs.json` existe, que los manifiestos coinciden en versión con package.json, y escribe/valida release_manifest.json {version, files:{ruta:sha256}} para BP y RP (excluye ficheros de pruebas).
```
- `addon/resource_packs/ui/_ui_defs.json` lista `ui/server_form.json` y `ui/warland_ui_diagnostic.json`.

- [ ] **Step 1: Tests que fallan.**
  - `equivalence.test.js` (hito 1, spec §9): carga la fixture del puente 1.0.1 y la salida de `buildServerForm` con `FIXTURE_RPS`. Para cada hijo de `warland_puente_formularios` (cuaderno, venue, cajero) extrae `(condición parseada, control destino)`; para la salida nueva extrae las rutas heredadas y el respaldo. Aserciones: (1) mismo conjunto de controles destino heredados y en el mismo orden relativo cuaderno < venue < cajero; (2) para una batería de títulos heredados (`'Cuaderno de pesca · a'`, `'Agenda de Warland · a'`, `'Bestiario de Warland · a'`, `'Maestría de Warland · a'`, `'Cofre'`, `''`) el destino visible es el mismo en ambos documentos (evaluando con `evalCond`); (3) `main_screen_content` es idéntico (deep equal) entre ambos salvo el nombre del control del router; (4) todos los controles `warland_experiencias_cuaderno*` y `warland_venue_*` de la fixture del puente existen en la salida nueva con mismo contenido salvo el filtro `#visible`.
  - `cli.test.js`: con registro y RPs de fixtures y directorio temporal, `main` escribe el archivo; ejecutar dos veces es idempotente; `--check` devuelve 0 con archivo al día y 1 con archivo modificado o ausente; consumidor duplicado → código 1 y mensaje en stderr.
- [ ] **Step 2: Ejecutar** `npm test` → FAIL.
- [ ] **Step 3: Implementar** `cli.mjs` y `verify.mjs`; ejecutar `npm run router` para generar `addon/resource_packs/ui/server_form.json`.
- [ ] **Step 4: Ejecutar** `npm test && node tools/router/cli.mjs --check` → PASS, salida 0.
- [ ] **Step 5: Commit** — `git add -- warland_ui/tools warland_ui/tests warland_ui/addon/resource_packs`.

---

### Task 5: Máquina de estados del coordinador (núcleo puro)

**Files:**
- Create: `src/core/coordinator.ts`, `tests/coordinator.test.js`

**Interfaces:**
- Consumes: tipos y `decodeMessage`, `EVENTS`, `PROTOCOL_VERSION` de `sdk/protocol.ts` (importado como `../../sdk/protocol.js`).
- Produces:
```ts
export interface CoordinatorDeps { now(): number; bootId: string; leaseMs?: number /* 60000 */; knownPlayer?(playerId: string): boolean }
export type Effect = { event: typeof EVENTS.ack; payload: AckMsg } | { event: typeof EVENTS.revoke; payload: RevokeMsg };
export interface SessionSnapshot { playerId: string; owner: string; interfaceId: string; sessionId: string; generation: number; stack: string[]; leaseUntil: number }
export interface Coordinator {
  handle(event: string /* uno de EVENTS.* entrante */, raw: string): Effect[];   // nunca lanza
  playerLeft(playerId: string): void;
  expire(): string[];                                   // playerIds liberados por caducidad
  snapshot(): { sessions: SessionSnapshot[]; registered: { addonId: string; interfaces: string[]; contractVersion: number }[] };
}
export function createCoordinator(deps: CoordinatorDeps): Coordinator;
```
- Reglas fijadas (spec 6.2/6.3): `register` válido → ack ok (re-registro del mismo `addonId` reemplaza interfaces); `open` de addon no registrado → ack `rejected/unknown_addon`; interfaz no declarada → `unknown_interface`; `protocolVersion` > 1 → `unsupported_protocol`; sin sesión → concede (`generation` = contador monotónico +1, `sessionId` = `${bootId}-${generation}`, pila `[pageId]`); con sesión de otro propietario: `player` → concede nueva + efecto `revoke` al propietario anterior (con su `sessionId`/`generation` viejos); `system` → `rejected/busy` sin cambios; con sesión del mismo propietario → concede nueva sesión (reemplazo propio sin `revoke`); `requestId` duplicado por `(addonId)` → mismo ack almacenado, sin efectos nuevos (caché acotada a 256 entradas por addon); `navigate` push/pop/keepalive, `result`, `close` con `sessionId`+`generation` distinto del activo → ignorados (cuentan como `stale`, sin efectos); `navigate pop` con pila de un elemento o `close` → libre; todo informe válido y `keepalive` renuevan `leaseUntil = now()+leaseMs`; `expire()` libera sesiones con `leaseUntil <= now()`; `playerLeft` libera; `playerId` desconocido según `knownPlayer` → `bad_message`.

- [ ] **Step 1: Tests que fallan** (reloj falso). Un test por regla: apertura concedida con ack `ok` con `sessionId`/`generation`; push/pop; pop con pila `[p0]` cierra; `close` libera y un `open` posterior es concedido; `player` reemplaza y emite `revoke` al anterior con generación vieja; `system` rechaza `busy`; duplicado de `requestId` devuelve ack idéntico y no emite un segundo `revoke`; `generation` vieja en `result`/`navigate`/`close` se ignora (estado intacto); lease: `expire()` a los 59 999 ms no libera, a 60 000 libera; `keepalive` lo prolonga; `playerLeft` libera; `bad_message` ante JSON inválido, campos erróneos, `playerId` desconocido; `unsupported_protocol` con versión 2; recarga = nueva instancia con otro `bootId`: un `result` con el `sessionId` de la instancia anterior se ignora; `handle` jamás lanza ante entrada arbitraria (tabla de 8 cadenas hostiles).
- [ ] **Step 2: Ejecutar** `npm test` → FAIL.
- [ ] **Step 3: Implementar** `createCoordinator` en `src/core/coordinator.ts` (estado en `Map<playerId, Session>`; sin dependencias de `@minecraft/*`).
- [ ] **Step 4: Ejecutar** `npm test` → PASS.
- [ ] **Step 5: Commit** — `git add -- warland_ui/src/core/coordinator.ts warland_ui/tests/coordinator.test.js`.

---

### Task 6: Cableado del coordinador y adaptador Bedrock (BP)

**Files:**
- Create: `src/core/wire.ts`, `src/bedrock/Coordinator.ts`, `tests/wire.test.js`
- Modify: `src/main.ts`

**Interfaces:**
- Consumes: `createCoordinator`, `Effect` (T5); `EVENTS`.
- Produces:
```ts
// src/core/wire.ts (puro)
export interface Host {
  sendEvent(id: string, message: string): void;          // system.sendScriptEvent
  onEvent(handler: (id: string, message: string, trusted: boolean) => void): void;  // scriptEventReceive; trusted = origen sendScriptEvent de script (no comando de jugador)
  onPlayerLeave(handler: (playerId: string) => void): void;
  everyTicks(ticks: number, fn: () => void): void;      // system.runInterval
  isOnline(playerId: string): boolean;
  now(): number;
}
export function wireCoordinator(host: Host, opts?: { leaseMs?: number; bootId?: string; sweepTicks?: number /* 20 */ }): Coordinator;
```
  Comportamiento: eventos entrantes solo de `EVENTS.{register,open,navigate,result,close}` y solo si `trusted`; los `Effect` se emiten con `host.sendEvent(event, encodeMessage(payload))`; `playerLeave` → `playerLeft`; barrido cada `sweepTicks` llama `expire()`; cualquier excepción interna se atrapa y no rompe el listener (se cuenta en un contador visible en `snapshot` del diagnóstico: `wire.errors`). Los eventos `ack`/`revoke` entrantes (de eco propio) se ignoran.
- `src/bedrock/Coordinator.ts`: implementa `Host` con `system.afterEvents.scriptEventReceive` (`trusted = ev.sourceType === ScriptEventSource.Server`), `world.afterEvents.playerLeave`, `system.runInterval`, `world.getAllPlayers()`; `src/main.ts` llama a `wireCoordinator(createBedrockHost())` y expone el coordinador a `src/bedrock/Diagnostic.ts` (Task 10). Solo se verifica con `npm run typecheck` (sin Node-test sobre `@minecraft/*`).

- [ ] **Step 1: Tests que fallan** (`wire.test.js`, `Host` falso): un `open` válido produce `sendEvent('warland_ui:ack', …)` con el JSON esperado; un evento con `trusted:false` se ignora; JSON inválido no lanza y no emite nada; `playerLeave` libera la sesión (un `open` posterior de `system` se concede); el barrido con reloj falso libera tras 60 s; un `Effect` revoke se envía al propietario anterior; un `handler` interno que lanza (coordinador falso inyectado vía opción `coordinatorFactory?`) incrementa `errors` sin propagar.
- [ ] **Step 2: Ejecutar** `npm test` → FAIL.
- [ ] **Step 3: Implementar** `wire.ts` y el adaptador; `main.ts` mínimo.
- [ ] **Step 4: Ejecutar** `npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `git add -- warland_ui/src warland_ui/tests/wire.test.js`.

---

### Task 7: Runtime de la SDK (pila, reintentos `UserBusy`, modo degradado)

**Files:**
- Create: `sdk/runtime.ts`, `tests/sdk_runtime.test.js`

**Interfaces:**
- Consumes: `sdk/protocol.ts` (mismo directorio, import relativo `./protocol.js`; la SDK no importa nada fuera de `sdk/`).
- Produces:
```ts
export interface FormLike { title(t: string): unknown }           // lo que el consumidor construye (p. ej. ActionFormData)
export type ShowResult = { canceled: boolean; cancelationReason?: 'UserClosed' | 'UserBusy'; selection?: number };
export interface Ports<P, F extends FormLike> {
  sendEvent(id: string, message: string): void;
  onEvent(handler: (id: string, message: string) => void): void;
  after(ticks: number, fn: () => void): void;                      // system.runTimeout
  every(ticks: number, fn: () => void): () => void;               // system.runInterval, devuelve cancelador
  show(player: P, form: F): Promise<ShowResult>;
  playerId(player: P): string;
  isValid(player: P): boolean;
  newRequestId(): string;
  warn(message: string): void;
}
export const TIMEOUTS = { registerTicks: 20, openTicks: 10, busyRetries: 3, busyDelayTicks: 5, keepaliveTicks: 400 /* 20 s */ };
export type OpenOutcome = { ok: true; sessionId: string | undefined; degraded: boolean } | { ok: false; reason: RejectReason | 'user_busy' | 'invalid_player' };
export interface WarlandUIApi<P, F extends FormLike> {
  register(interfaces: string[], contractVersion?: number): void;               // envía register; si no hay ack en TIMEOUTS.registerTicks → degradado + warn una vez
  title(interfaceId: string, text: string): string;                              // makeTitle(addonId, interfaceId, text)
  page(interfaceId: string, pageId: string, build: (player: P, data: unknown) => F): void;
  onSelect(interfaceId: string, pageId: string, handler: (player: P, selection: number, ctx: PageCtx) => void): void;
  open(player: P, interfaceId: string, pageId: string, data?: unknown, opts?: { initiator?: Initiator }): Promise<OpenOutcome>;  // initiator por defecto 'player'
  push(player: P, pageId: string, data?: unknown): Promise<OpenOutcome>;
  back(player: P): void;           // desapila; con pila [p0] cierra la sesión
  close(player: P, reason?: 'finished'): void;
  onRevoked(handler: (player: P | undefined, msg: RevokeMsg) => void): void;
}
export interface PageCtx { interfaceId: string; pageId: string; data: unknown; sessionId: string | undefined }
export function createWarlandUI<P, F extends FormLike>(addonId: string, ports: Ports<P, F>): WarlandUIApi<P, F>;
```
- Reglas: `open` envía `warland_ui:open` y espera `ack` por `requestId` (`TIMEOUTS.openTicks`); rechazo → `{ok:false, reason}` sin mostrar nada; concedido → registra la sesión local (`sessionId`, `generation`, pila) y muestra la página; sin respuesta o sin registro confirmado → modo degradado: muestra igualmente, `warn` una sola vez, sin `navigate/result/close`. Resultado de `show()`: `selected` → informa `result`, llama al `onSelect` (el handler revalida; la SDK nunca actúa por sí misma); `UserClosed` → informa `close(reason:'closed')`, descarta la pila y NO muestra nada más; `UserBusy` → hasta 3 reintentos separados por 5 ticks, al fallar `close(reason:'user_busy')`, `warn`, `OpenOutcome {ok:false, reason:'user_busy'}`; jugador no válido → no muestra. Si al resolver `show()` la sesión local ya no es la activa (revoke/close/nueva `generation`) el resultado se descarta sin informar ni reabrir. `revoke` entrante marca la sesión local muerta y llama `onRevoked`. Mientras un `show()` está pendiente se envía `navigate{action:'keepalive'}` cada `TIMEOUTS.keepaliveTicks` (decisión de este plan: el spec renueva el lease solo con informes, y sin keepalive un formulario abierto más de 60 s perdería su sesión; compatible con el coordinador de Task 5). `push` desapila/apila informando `navigate`.

- [ ] **Step 1: Tests que fallan** (`Ports` falsos con cola de ticks): ack concedido → `show` llamado una vez con el formulario cuyo título lleva la marca; `selected` invoca `onSelect` una vez e informa `result`; `UserClosed` informa `close` y no vuelve a llamar `show`; `UserBusy` ×2 y éxito al tercero → 3 llamadas a `show` con 5 ticks entre ellas; `UserBusy` ×3 → `close(user_busy)`, `{ok:false,'user_busy'}` y un único `warn`; `back` con pila `[a,b]` muestra `a` e informa `navigate pop`; `back` con pila `[a]` informa `close(back)`; rechazo `busy` → no hay `show`; sin ack → modo degradado, `show` llamado, `warn` una vez aunque se abra 3 veces, ningún `navigate/result/close` enviado; resultado tardío tras `revoke` no llama `onSelect` ni informa (Review Focus 4); `keepalive` enviado a los 400 ticks con `show` aún pendiente y no tras resolverse (Review Focus 3); `requestId` distinto por petición; mensaje `ack` con `requestId` ajeno se ignora; `playerId` no válido (`isValid` false) no muestra.
- [ ] **Step 2: Ejecutar** `npm test` → FAIL.
- [ ] **Step 3: Implementar** `createWarlandUI` en `sdk/runtime.ts` (puro; sin `@minecraft/*`).
- [ ] **Step 4: Ejecutar** `npm test` → PASS.
- [ ] **Step 5: Commit** — `git add -- warland_ui/sdk/runtime.ts warland_ui/tests/sdk_runtime.test.js`.

---

### Task 8: Enlace Bedrock de la SDK y aislamiento de la copia

**Files:**
- Create: `sdk/bedrock.ts`, `tests/sdk_copy.test.js`

**Interfaces:**
- Consumes: `createWarlandUI`, `Ports`, `WarlandUIApi` (T7).
- Produces:
```ts
import { ActionFormData } from '@minecraft/server-ui';
import { Player } from '@minecraft/server';
export function warlandUI(addonId: string): WarlandUIApi<Player, ActionFormData>;
// Implementa Ports con system.sendScriptEvent, system.afterEvents.scriptEventReceive (solo ids que empiezan por 'warland_ui:'),
// system.runTimeout/runInterval, form.show(player) (mapeando cancelationReason a 'UserClosed'|'UserBusy'),
// player.id, player.isValid, crypto-less requestId `${addonId}-${tickCounter}-${n}`, console.warn.
```
  Uso de ejemplo del spec §7: `const ui = warlandUI('miaddon'); ui.register(['menu']); ui.page('menu','portada',(p,d)=>new ActionFormData().title(ui.title('menu','Mi menú')).button('Entrar')); ui.onSelect('menu','portada',(p,i)=>{ /* revalidar */ }); ui.open(player,'menu','portada');`
- Aislamiento: `sdk/` solo importa de `./*` y `@minecraft/*`; `sdk/VERSION` = `0.1.0`.

- [ ] **Step 1: Tests que fallan** (`sdk_copy.test.js`): (a) todos los `import` de `sdk/*.ts` son relativos dentro de `sdk/` o `@minecraft/server`/`@minecraft/server-ui`; (b) simula "copiar a un addon consumidor": copia `sdk/` a un directorio temporal y comprueba que los hashes SHA-256 de `protocol.ts`, `runtime.ts`, `bedrock.ts`, `tokens.ts`, `VERSION` coinciden con los de la fuente, y que una copia alterada falla la comparación (función auxiliar `compareSdkCopy(srcDir, copyDir): string[]` en `tools/verify.mjs`, exportada, devuelve archivos divergentes; riesgo "copias divergentes" del spec §12); (c) `sdk/VERSION` coincide con la versión de `package.json`.
- [ ] **Step 2: Ejecutar** `npm test` → FAIL.
- [ ] **Step 3: Implementar** `sdk/bedrock.ts` y `compareSdkCopy` en `tools/verify.mjs`; `npm run typecheck` pasa.
- [ ] **Step 4: Ejecutar** `npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `git add -- warland_ui/sdk warland_ui/tools/verify.mjs warland_ui/tests/sdk_copy.test.js`.

---

### Task 9a: Generador de piezas JSON UI — núcleo y nueve piezas básicas (`npm run ui`)

Respuesta al requisito del usuario: "herramientas para crear formularios relativamente complejos, como el de Experiencias, pero que cada UI pueda ser diferente (personalidad del creador)". El generador ofrece **piezas estructurales sin estilo**: toda textura, color, fuente, tamaño, desplazamiento y animación la pone el creador en su descripción; el generador no trae ningún valor visual por defecto (un campo de estilo ausente es un error de validación, no un valor implícito). Esta tarea entrega el núcleo (validación, generación, CLI, registro) y las nueve piezas básicas; las piezas del catálogo del libro principal y el protocolo de tokens van en la Task 9b.

**Files:**
- Create: `tools/ui/schema.mjs`, `tools/ui/blocks.mjs`, `tools/ui/generate.mjs`, `tools/ui/cli.mjs`, `tests/ui_schema.test.js`, `tests/ui_generate.test.js`, `tests/ui_cli.test.js`, `tests/fixtures/ui/completo.ui.json` (descripción que usa las nueve piezas), `tests/fixtures/ui/completo.esperado.json` (instantánea), `tests/fixtures/ui/otro_ns.ui.json` (segunda descripción mínima, otro namespace)
- Modify: `tools/router/registry.mjs` y `tests/registry.test.js` (campo opcional `uiSpec` en `design.kind:'namespace'`), `package.json` (script `ui: node tools/ui/cli.mjs`; `build` ejecuta `node tools/ui/cli.mjs --check` antes de `node tools/router/cli.mjs --check`)
- Referencia (solo lectura, NO modificar): `experiencias/addon/tools/libro_ui.py`. De ahí se toman las **necesidades estructurales** de un formulario complejo real, no su estilo: visibilidad por fragmentos del título (`title_visibility`/`title_has`), capas de imágenes con posición absoluta, filas de botones ligadas a `form_buttons` con etiqueta recortada (`clean`) e icono (`#form_button_texture`), filas fijas por `collection_index`, paneles de desplazamiento con barra, cadenas de animaciones por fases (`animation_chain`, giro de página) y capas condicionadas por marcadores.

**Interfaces:**
- Consumes: `ID_PATTERN` (replicado, como en T2), `makeMark` por lectura de la convención `[WLUI1|<addonId>|<interfaceId>]` (T1); `Consumer.interfaces[].design` (T2).
- Produces:
```js
// schema.mjs
export const SCHEMA_VERSION = 1;
export const BLOCK_TYPES = ['page','group','header','buttonList','cardGrid','tabs','imageSlot','textBody','backBar'];   // punto de extensión: la Task 9b añade tipos aquí
export class UiSpecError extends Error { errors: { path: string; message: string }[] }   // mensajes en español, TODOS los errores agregados (no solo el primero)
export function validateSpec(doc: unknown): Spec;   // lanza UiSpecError
// Spec = { schemaVersion:1, namespace:string /*[a-z0-9_]{1,48}*/, addonId:string, interfaceId:string,
//          animations?: { [name:string]: Anim },         // Anim = campos JSON UI de animación tal cual (anim_type, duration, from, to, easing, next?: nombre local)
//          tree: Block }                                   // el control "root" del namespace
// Block común: { type, id?: string, size: [w,h], offset?: [x,y], anchor?: string, layer?: number,
//                anim?: string | string[]  /* refs a spec.animations */, visibleWhenTitleHas?: string, visibleWhenTitleLacks?: string }
// Piezas (todos los campos de estilo son obligatorios salvo los marcados con ?):
//  page      { background: { texture: string, nineSlice?: [l,t,r,b] } | { color: [r,g,b,a?] }, children: Block[] }
//  group     { children: Block[] }                                    // contenedor sin fondo
//  header    { font: { color, scale, align }, strip?: string[] }      // etiqueta con #title_text menos la marca propia y los tokens `strip`
//  buttonList{ firstIndex, pageSize, pageTokenTemplate?: string /* p. ej. "[pag:{n}]" */, rowHeight,
//              row: { textures: { default, hover, pressed }, label: { color, scale, inset, strip?: string[] } | null, icon: { size, offset } | null },
//              scroll?: { width, barTexture | barColor } }
//  cardGrid  { firstIndex, columns, rows, gap: [x,y], card: { size, textures: { default, hover, pressed }, label: {...} | null, icon: {...} | null } }
//  tabs      { bar: { offset, size, tabSize }, tabs: [ { id, token, buttonIndex, textures: { default, hover, pressed }, label: {...} | null } ], panels: { [tabId]: Block } }   // el panel de cada pestaña es visible si el título contiene su `token`
//  imageSlot { texture, source?: 'fixed' | 'button_icon', buttonIndex? }
//  textBody  { font: { color, scale, align }, scroll?: { width, barTexture | barColor } }   // enlaza #form_text
//  backBar   { buttons: [ { role:'back'|'close', buttonIndex, textures: { default, hover, pressed }, label: {...} | null, icon: {...} | null } ] }
// blocks.mjs: `BLOCKS: { [type]: (block, ctx) => { name: string, control: object } }` (tabla de despacho; una función pura por pieza);
//             ctx = { ns, mark, anims, textures: Set<string>, nameOf(id): string, emit(block): { name, control } }
// generate.mjs
export function generateUi(spec: Spec): { path: string /* "ui/<namespace>.json" */; doc: object; textures: string[] /* rutas únicas, ordenadas, sin extensión */; uiDefsEntry: string };
export function serializeUi(doc: object): Buffer;                      // indent 2, UTF-8, "\n" final, claves en orden estable
export function mergeUiDefs(existing: object | undefined, entry: string): object;   // añade `entry` a `ui_defs` sin duplicar ni tocar el resto
// cli.mjs
export function main(argv: string[], io?: { cwd: string; write: Function; read: Function; exists: Function }): number;
// uso: node tools/ui/cli.mjs [--spec <archivo.ui.json|.mjs>] [--rp <dir>] [--check] [--check-textures]
// sin --spec: recorre `registro/consumidores.json` y genera cada interfaz `namespace` que declare `uiSpec` (ruta relativa a warland_ui/), escribiendo en el RP de su consumidor;
// .mjs: módulo con `export default Spec` (permite construir la descripción con JS); con --check compara bytes con el archivo existente (salida 1 si difiere: "ejecute npm run ui");
// imprime SIEMPRE la lista de texturas referenciadas; con --check-textures falla (salida 1) si alguna no existe como .png/.tga bajo `<rp>/textures/`.
```
- Decisiones del plan (corregibles): (1) el contenido con desplazamiento usa el tipo nativo `scroll_view` de JSON UI en lugar de la fábrica `common.scrolling_panel`, para que el archivo generado no referencie nada fuera de su namespace; su comportamiento real se acredita solo con cliente (lista de T11). (2) El generador no escribe nunca fuera del RP del consumidor ni toca `ui/server_form.json`: el enrutador alcanza el diseño por la marca porque el registro apunta a `<namespace>.root` (T2/T3). (3) Las animaciones son datos del creador (`spec.animations`); el generador solo las prefija con el namespace y las enlaza vía `anim`, sin ninguna animación incorporada (el giro de página es un ejemplo en la instantánea, no una pieza). (4) `BLOCK_TYPES` y la tabla `BLOCKS` son los únicos puntos de extensión: la Task 9b añade piezas sin modificar el núcleo ni la instantánea de esta tarea.

- [ ] **Step 1: Tests que fallan.**
  - `ui_schema.test.js`: `acepta la descripción completa de la fixture`; `rechaza namespace con mayúsculas o más de 48 caracteres`; `rechaza tipo de pieza desconocido (path tree.children[1].type)`; `rechaza pieza sin size`; `rechaza buttonList sin texturas de fila (default/hover/pressed)`; `rechaza page sin background`; `rechaza header sin font.color` (prueba de que no hay estilo por defecto); `rechaza anim que no existe en spec.animations`; `rechaza animación con next a un nombre inexistente o con ciclo no declarado`; `rechaza dos ids repetidos`; `rechaza pestaña con panel para un id inexistente y pestañas con token repetido`; `agrega todos los errores en una sola excepción con sus paths (≥3 errores en una descripción rota)`; `mensajes en español`.
  - `ui_generate.test.js`: `salida determinista` (dos llamadas, bytes idénticos); `coincide con la instantánea completo.esperado.json` (con `UPDATE_SNAPSHOT=1` la reescribe; sin él falla ante diferencia); `solo valores del creador`: toda cadena de textura, color y tamaño del documento generado aparece en la descripción de entrada (con una descripción alternativa de estilo distinto, la salida cambia en todos esos valores y la estructura de controles no); `aislamiento de namespace`: cada clave de primer nivel salvo `namespace` y `root` empieza por `<ns>_`, y toda referencia `@x.y` tiene `x === ns`, ningún `@common`, `@server_form` ni vanilla; dos descripciones de namespaces distintos generan conjuntos de nombres disjuntos; `texturas reportadas`: `textures` es exactamente el conjunto de rutas de la descripción (fondo, nineSlice, filas, iconos fijos, pestañas, barra de scroll, imageSlot), único y ordenado, y ninguna ruta aparece en el JSON sin figurar en la lista; `marca recortada`: el `header` ata `#title_text` y la expresión resta exactamente `[WLUI1|<addonId>|<interfaceId>]` más `strip`; `visibilidad por título`: `visibleWhenTitleHas` produce un único binding `#visible` de tipo `view`; `paginación`: con `pageSize:4` y plantilla `[pag:{n}]` las filas `firstIndex..firstIndex+3` quedan visibles solo con ese token; `pestañas`: cada panel visible solo con el token de su pestaña y cada botón de pestaña usa su `collection_index`; `animaciones`: `anim` genera `anims:["@<ns>.<ns>_<nombre>"]` y la cadena `next` queda prefijada; `compatible con el enrutador`: `buildServerForm` (T3) con un registro cuyo consumidor use `design:{kind:'namespace',control:'<ns>.root'}` sobre un RP temporal con la salida de `generateUi` no lanza y enruta el título `[WLUI1|<addonId>|<interfaceId>]x` a ese control.
  - `ui_cli.test.js`: escribe `<rp>/ui/<ns>.json` y añade la entrada a `_ui_defs.json` sin tocar las existentes; idempotente (2.ª ejecución, bytes idénticos); `--check` 0 al día / 1 modificado o ausente; `--check-textures` 1 y lista las rutas faltantes cuando no existen, 0 cuando existen; la lista de texturas se imprime siempre; un `.mjs` con `export default` funciona; una descripción inválida imprime todos los errores con path y sale con 1 sin escribir nada; nunca escribe fuera del RP indicado (ruta con `..` rechazada); sin `--spec` recorre solo las interfaces con `uiSpec`.
  - `registry.test.js` (ampliación): `uiSpec` opcional en `design.kind:'namespace'`; rechaza `uiSpec` en `inline`, o ruta absoluta o con `..`.
- [ ] **Step 2: Ejecutar** `npm test` → FAIL (módulos ausentes).
- [ ] **Step 3: Implementar** `schema.mjs` (validador propio, sin dependencias, errores agregados), `blocks.mjs` (tabla `BLOCKS`, una función por pieza, tomando de `libro_ui.py` solo la técnica: resta de fragmentos del título, enlaces a `form_buttons`, `collection_index`, `scroll_view`), `generate.mjs`, `cli.mjs`, el campo `uiSpec` en `registry.mjs` y los scripts de `package.json`. Crear las fixtures con valores de estilo arbitrarios y deliberadamente distintos entre `completo` y la descripción alternativa; generar la instantánea con `UPDATE_SNAPSHOT=1 npm test` y revisarla a mano.
- [ ] **Step 4: Ejecutar** `npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `git add -- warland_ui/tools/ui warland_ui/tools/router/registry.mjs warland_ui/tests warland_ui/package.json` (mensaje "Generador de piezas JSON UI: núcleo y piezas básicas").

---

### Task 9b: Piezas del catálogo del libro principal y protocolo de tokens

Decisión del usuario: añadir al generador nueve piezas genéricas tomadas del análisis estructural del libro de Cajero (`.superpowers/sdd/2026-12-15-warland-ui/catalogo_piezas_cajero.md`; fuentes de solo lectura en `WARLAND_Cajero_RP/ui/`), más un **protocolo de tokens** declarativo con ayudante en la SDK (el título de la tarea no cambia; el catálogo final suma once piezas). Se reproduce **solo la estructura** (qué control se enlaza a qué, cómo se codifican los datos en etiquetas y título); jamás se copian texturas, tamaños ni aspecto: todo visual sale de la descripción del creador y un estilo ausente es error de validación (igual que en 9a). Ampliación posterior del usuario (tras la revisión de Codex): dos piezas más sin homóloga en el catálogo, `progressBar` y `achievementBadge`, que reutilizan el mismo punto de extensión y las mismas reglas, y un archivo de ejemplos de transiciones. Correspondencia con el catálogo: pieza 2 → `homeBook`; 4 → `detailCard`; 5 → `referenceText`; 6 → `illustratedCells`; 7 → `recipeDiagram`; 8 → `shopGrid`; 9 → `confirmPurchase`; 12 → `slotGrid`; 15 → `welcomeNotice`; `progressBar` y `achievementBadge` no tienen homóloga (su técnica es la de capas por flag de la pieza 7, `recipe`); pieza 1 (enrutador) ya la cubren T3/T4; pieza 3 (lista con símbolo) ya la cubre `buttonList` de 9a.

**Files:**
- Create: `sdk/tokens.ts`, `tools/ui/token_bindings.mjs`, `tools/ui/catalog_schema.mjs`, `tools/ui/catalog_blocks.mjs`, `tests/sdk_tokens.test.js`, `tests/ui_catalog_schema.test.js`, `tests/ui_catalog_generate.test.js`, `tests/ui_token_roundtrip.test.js`, `tests/ui_examples.test.js`, `registro/ui/ejemplos/animaciones.ejemplo.json`, `registro/ui/ejemplos/README.md`, `tests/fixtures/ui/catalogo.ui.json` (usa las once piezas; `slotGrid` con 42 casillas, `progressBar` con `steps:10`, `achievementBadge` con los tres estados), `tests/fixtures/ui/catalogo.esperado.json` (instantánea), `tests/fixtures/ui/catalogo_alt.ui.json` (mismas estructuras, estilo deliberadamente distinto)
- Modify: `tools/ui/schema.mjs` (`BLOCK_TYPES` = 9a + las once nuevas; sección opcional `tokens`), `tools/ui/blocks.mjs` (la tabla `BLOCKS` incorpora `catalog_blocks.mjs`), `tsconfig.test.json` (incluye `sdk/tokens.ts`), `tools/verify.mjs` y `tests/sdk_copy.test.js` (la copia de la SDK y `compareSdkCopy` incluyen `tokens.ts`)
- Referencia (solo lectura): catálogo y `warland_book.json` / `bitacora.js` / `inventory-menu.js` / `guide-links.js` / `market-sales.js` / `admin-inspector.js` / `journey-notice.js` en `WARLAND_Cajero_RP` y `WARLAND_BP`.

**Interfaces:**
- Consumes: `generateUi`, `BLOCKS`, `BLOCK_TYPES`, `validateSpec`, `UiSpecError` (T9a); `makeTitle`, `ID_PATTERN` (T1, importados como `./protocol.js` en la SDK); `parseCondition`, `evalCond` (T3) solo en pruebas.
- Produces (**protocolo de tokens**, lado SDK; módulo autocontenido que solo importa `./protocol.js`):
```ts
// sdk/tokens.ts
export const TOKEN_PROTOCOL_VERSION = 1;
export function stripCodes(text: string): string;       // quita '§x' y cambia '[' ']' por '(' ')': un texto de usuario nunca forja un token (catálogo §5 riesgo 4)
export function flag(key: string, value: string): string;                    // '[key:value]'; lanza si key/value no cumplen ID_PATTERN
export function titleWithTokens(addonId: string, interfaceId: string, text: string, flags?: [string, string][]): string;
                                                         // makeTitle(addonId, interfaceId, flags.map(flag).join('') + stripCodes(text)) → '[WLUI1|a|i][tab:perfil]Texto'
export function roleLabel(role: string, text?: string): string;              // '[wl:<role>]' + stripCodes(text ?? '')   (role ∈ ID_PATTERN; botón o portador por rol)
export function flagLabel(key: string, value: string, text?: string): string; // flag(key, value) + stripCodes(text ?? '')  (p. ej. disponibilidad '[av:agotado]')
export function slotLabel(channel: string, text?: string): string;           // '§<c>§r' + stripCodes(text ?? '');  channel = un carácter de [0-9a-f]
export function encodeBits(value: number, keys: string): string;             // '§'+keys[i] por cada bit i activo; lanza si value no es entero en [0, 2**keys.length) o keys repite/está vacío
export function decodeBits(label: string, keys: string): number;           // inverso: suma 2**i por cada '§'+keys[i] presente
export interface ParsedLabel { role?: string; flags: Record<string, string>; channel?: string; bits: string; text: string }
export function parseLabel(label: string): ParsedLabel;                      // inverso de roleLabel/flagLabel/slotLabel/encodeBits; text = etiqueta sin marcadores
export interface Region { id: string; count: number }
export function regionRanges(regions: Region[], firstIndex?: number): Record<string, { first: number; count: number }>;
                                                         // rangos de índice de botón contiguos y sin huecos, en orden; lanza si count < 1, id inválido o repetido
export const PROGRESS_KEY = 'pg';                        // clave por defecto del token de progreso
export const ACHIEVEMENT_KEY = 'ach';                    // clave por defecto del token de logro
export type AchievementState = 'locked' | 'unlocked' | 'new';
export function progressStep(value: number, max: number, steps: number): number;
                                                         // paso cuantizado = floor(value / max * steps) acotado a [0, steps]; lanza si value no es finito o < 0, max no es finito o <= 0, o steps no es entero en [1, 100]
export function progressLabel(value: number, max: number, steps: number, opts?: { key?: string; text?: string }): string;
                                                         // flagLabel(opts.key ?? PROGRESS_KEY, String(progressStep(value, max, steps)), opts.text) → p. ej. progressLabel(30, 100, 10) === '[pg:3]'
export function achievementLabel(state: AchievementState, opts?: { key?: string; text?: string }): string;
                                                         // flagLabel(opts.key ?? ACHIEVEMENT_KEY, state, opts.text) → '[ach:unlocked]Pescador'; lanza si state no es uno de los tres
```
- Produces (lado generador, `token_bindings.mjs`; cada función devuelve la expresión de binding en la misma forma que el puente, evaluable con `parseCondition`/`evalCond` tras sustituir la fuente por `#title_text`):
```js
// source ∈ '#title_text' | '#form_button_text' | '#form_text'
export function flagExpr(source, key, value): string;    // "(not ((src - '[key:value]') = src))"
export function roleExpr(source, role): string;           // flagExpr con '[wl:<role>]'
export function slotExpr(source, channel): string;        // contiene '§c§r'
export function bitExpr(source, key): string;             // contiene '§k'
export function stripExpr(source, tokens: string[]): string;   // "(src - 't1' - 't2')": texto visible sin marcadores
export function declaredTokens(spec): string[];           // todos los marcadores posibles de la descripción (flags enumerados, roles, canales, pasos `[pg:0..steps]` y estados `[ach:…]` de las piezas de progreso y logro) para que las cabeceras los resten
```
- Produces (esquema, `catalog_schema.mjs`; se suma a la descripción de 9a):
```js
export const CATALOG_BLOCK_TYPES = ['homeBook','detailCard','referenceText','illustratedCells','recipeDiagram','shopGrid','confirmPurchase','slotGrid','welcomeNotice','progressBar','achievementBadge'];
// Spec.tokens? = { flags?: { [key: ID]: string[] } }   // enumeración CERRADA de valores por clave (JSON UI no parsea números: cada valor posible es una rama de binding); tokens de título/cuerpo/etiqueta
// Tipos auxiliares: Style = { texture:string, nineSlice?:[l,t,r,b] } | { color:[r,g,b,a?] };  States = { default:Style, hover:Style, pressed:Style };
//   Label = { font:{color,scale,align}, inset?:[x,y] };  Icon = { size:[w,h], offset:[x,y] };  Btn = { buttonIndex, hit:{offset,size}, states:States, label:Label|null, icon:Icon|null }
// Técnica común: filas fijas por `collection_index` (índices declarados, sin solapes entre regiones) o factoría `form_buttons` con `#collection_length` (catálogo T12); datos por token en título/etiqueta (T1, T2, T4) vía `token_bindings.mjs`; un único binding `#visible` por control; sin referencias fuera del namespace.
```
Piezas nuevas (campos: **E** estructural / **V** visual; técnica con cita al catálogo):

1. **`homeBook`** (catálogo §2 pieza 2, T1/T2/T4/T13). E: `tabFlag` (clave en `tokens.flags`), `tabs:[{value, buttonIndex}]` (cada `value` ∈ `tokens.flags[tabFlag]`), `actions:[{role, buttonIndex}]` (roles libres, p. ej. `primary`, `secondary`, `admin`), `tiles?:{channels:'012345', firstIndex, columns}`. V: marco `Style`, por pestaña `Btn` + `selectedStyle`, por acción `Btn`, por tile `background`, `captions:string[]` (texto fijo del creador, uno por canal), `captionFont`, `valueFont`, `gap`, `tileSize`. Técnica: botones de pestaña ligados por `collection_index` (`action.tab0…tab5`), pestaña activa marcada con `flagExpr('#title_text', tabFlag, value)` (reemplaza la igualdad de texto del catálogo); acciones visibles por `roleExpr('#form_button_text', role)` en vez de las listas de etiquetas fijas (riesgo §2 pieza 2); tiles `stat0…5`: visibles por `slotExpr('#form_button_text', c)` y con valor = etiqueta menos el marcador (`stripExpr`); sin botón de cierre propio (se compone con `backBar`).
2. **`detailCard`** (pieza 4, T11, T13). E: `answers:[{role:'back'|'cancel'|'confirm', buttonIndex}]` (válidos solo `[back]` o `[cancel, confirm]`), `flipbook?:{texturePrefix, source:{buttonIndex}}`. V: cabecera `font`, descripción `font`+`size`+`offset` (`#form_text`), `Btn` por respuesta, `flipbook?:{frames, frameStep, fps, size, offset}`. Técnica: cada respuesta visible por `roleExpr` (no por el texto «Confirmar»); ilustración con `anim_type: flip_book` generada desde los campos (`flip_book_frame_count`, `flip_book_frame_step`, `fps`, siempre del creador), visible si `#form_button_texture` del botón fuente contiene `texturePrefix` (catálogo `motion`, 11050); la animación se nombra `<ns>_<id>_flipbook`.
3. **`referenceText`** (pieza 5, T4, T5, T6). E: `xKeys`, `yKeys`, `widthKeys` (claves de bit; deben ser disjuntas entre sí, únicas, sin `r`), `heightKeys` (para el cuerpo; clave por bit). V: cabecera, `art?:{size, offset, source:{buttonIndex}}`, `body:{offset, size, font, scroll:{…}}`, `link:{style:Style, height}`. Técnica: la maquetación la hace el script (medir texto queda fuera de la SDK, la pasa quien llama); el generador emite, por entrada de factoría, paneles de espacio de ancho/alto `2^i` visibles por `bitExpr('#form_button_text', keys[i])` (`gap_0…gap_f`), el subrayado como `stack_panel` de anchura `Σ 2^i` por `widthKeys`, y el alto del cuerpo por `heightKeys`; contenido en `scroll_view` (decisión 1 de 9a). Capacidad = `2^keys.length - 1` px (el límite 255/511 del catálogo pasa a ser un dato validado, no una constante).
4. **`illustratedCells`** (pieza 6, T3, T13). E: `cells:[{role}]` (ids únicos; el sufijo `_static` está reservado), `region:{firstIndex}`. V: `art:Style+size+offset`, por celda `offset`, `size`, `interactive:States`, `staticStyle:Style`, `icon:Icon|null`. Técnica: por rol, botón interactivo `roleExpr(role)` y panel `_static` en el mismo offset visible por `roleExpr(role + '_static')` (catálogo `sheet_art`), sobre una factoría; el dibujo y las celdas se acoplan solo por nombre de rol.
5. **`recipeDiagram`** (pieza 7, T2). E: `layerFlag` (clave en `tokens.flags`; sus valores son los ids de capa), `slots:[{role, kind:'ingredient'|'result'}]` (exactamente un `result`, ≥1 `ingredient`), `region:{firstIndex}`. V: `layers:[{id, background:Style}]`, por casilla `offset`, `size`, `icon:Icon`, `states?:States`. Técnica: capa de fondo visible por `flagExpr('#form_text', layerFlag, id)` (catálogo `recipe`, tipo en el cuerpo); casillas por `roleExpr` sobre factoría, icono de `#form_button_texture` (`diagram_entry`); un rol no declarado no se pinta (comportamiento documentado, con prueba).
6. **`shopGrid`** (pieza 8, T2, T12). E: `categoryFlag` + `categories:[{value}]`, `offers:{firstIndex, count, availabilityFlag}`, `exit:{role}`. V: icono por categoría (`Icon` + `Style`), `balance` (`#form_text`) `font`, oferta `item:Btn`, `price:{font, offset}`, `availability:{[valor]:{style:Style, font?}}` (una entrada por valor de `tokens.flags[availabilityFlag]`; claves iguales al conjunto declarado, ni más ni menos), `rowSize`, `rowGap`. Técnica (portadores ocultos + rangos de índice): la oferta `i` ocupa **3 botones consecutivos** `firstIndex + 3i` (artículo, clicable, con icono y nombre), `+1` (portador de precio: `roleLabel('price', '120 WC')`, sin `hit`) y `+2` (portador de disponibilidad: `flagLabel(availabilityFlag, estado)`, sin `hit`); el precio se muestra como etiqueta menos marcador (`stripExpr`) y la disponibilidad elige el `style` por `flagExpr('#form_button_text', …)`; la salida es un botón de rol `exit` en `firstIndex + 3*count` (no la etiqueta «Cerrar»); categoría por `flagExpr('#title_text', categoryFlag, value)` (reemplaza `WL $`).
7. **`confirmPurchase`** (pieza 9, comparte confirmación con 4). E: `confirm:{buttonIndex}`, `cancel:{buttonIndex}` (índices distintos), `price?:{buttonIndex}` (portador `roleLabel('price', …)`). V: cabecera, `quote:{font, size, offset}` (`#form_text`), `Btn` de cada elección, `price?:{font, offset}`. Técnica: elecciones visibles por `roleExpr('confirm' | 'cancel')` (catálogo `buy`); misma función interna `confirmChoices` que `detailCard`.
8. **`slotGrid`** (pieza 12, T4, T12). E: `firstIndex`, `count` (catálogo: 42), `columns`, `actions?:[{role, buttonIndex}]`. V: `cell:{size, gap, background:Style, icon:Icon, count:{font, offset}}`, `Btn` de cada acción. Técnica: una casilla por `collection_index` `firstIndex..firstIndex+count-1` (rejilla `columns`; última fila parcial permitida), icono desde `#form_button_texture` y cantidad desde `#form_button_text` (se omite el canal `§c§r` por columna del catálogo: con índice fijo no hace falta y se evita su geometría de 2 px, §6 pendiente); acciones por `roleExpr`. Sin tope en el generador: el tamaño de `count` es dato.
9. **`welcomeNotice`** (pieza 15, T13). E: `choices:[{role, buttonIndex}]` (1–4). V: `background:Style`, `image?:{style, size, offset}`, `lines:[{text, font, offset, size}]` (el texto es contenido del creador, única fuente: se corrige la duplicación JSON/script del catálogo §5 riesgo 6), `Btn` de cada elección. Técnica: elecciones `visible:false` por defecto y activadas por `roleExpr` (`notice_choice`); sin lógica de ruta (la marca ya la resuelve el enrutador, no el aviso).
10. **`progressBar`** (ampliación; técnica de capas por flag de la pieza 7, `recipe`). E: `key?` (ID_PATTERN, por defecto `PROGRESS_KEY`; distinta de las claves de `tokens.flags`), `steps` (entero `1..100`, **declarado por el creador**), `source: { from:'title' } | { from:'button', buttonIndex }` (dónde viaja `[key:k]`), `label?: { from:'text' }` (texto visible = fuente menos marcadores). V: `track: Style`, `fill: Style`, `size:[w,h]`, `fillInset?:[x,y]`, `labelFont?`+`labelOffset?` (obligatorios si hay `label`). Técnica: JSON UI no hace aritmética sobre números del título (decisión 4), así que el valor se **cuantiza a `steps` pasos** y el generador emite **una capa de relleno por paso `k = 1..steps`**, hermanas dentro de un `panel`, con anchura fija `round(k · (w − 2·inset) / steps)` tomada de la descripción y un único binding `#visible` de tipo `view` por capa, `flagExpr(source, key, String(k))` (visible solo con `[key:k]`; el paso `0` no pinta relleno). Coste lineal en `steps` (una expresión por capa, no una disyunción acumulada); el tope 100 acota el JSON. Capas nombradas `<ns>_<id>_fill<k>`; `fill.nineSlice` permite estirar el relleno sin deformar los bordes. El valor llega solo por `progressLabel(value, max, steps)`, nunca como número parseado por el generador.
11. **`achievementBadge`** (ampliación; misma técnica por flag). E: `key?` (por defecto `ACHIEVEMENT_KEY`), `buttonIndex` (portador de la etiqueta `achievementLabel(state, { text })`, sin `hit` salvo `interactive:true`), `states: ['locked','unlocked'] | ['locked','unlocked','new']` (conjunto declarado; un estado no declarado no se pinta, con prueba), `interactive?: boolean`. V: `size`, por estado declarado `Style` (`styles: { locked, unlocked, new? }`), `icon?: { size, offset, source:'button_icon' }` (icono puesto por el script desde `#form_button_texture`) y `lockedIcon?: Style` (sustituto visual mientras está bloqueado), `caption?: { font, offset }` (texto = etiqueta menos marcador, `stripExpr`), `newMark?: Style+size+offset` (solo con el estado `new`). Técnica: un `panel` por estado visible por `flagExpr('#form_button_text', key, state)`; el icono y la leyenda se muestran en `unlocked`/`new` y `lockedIcon` en `locked`; ningún valor visual por defecto.

- Decisiones del plan (corregibles): (1) todos los tokens usan la semántica «contiene» del puente (`(not ((src - 'T') = src))`), nunca igualdad de texto: así todo binding generado es evaluable con `condition.mjs`; (2) los valores de cada clave de flag se declaran por enumeración cerrada; un valor fuera de la enumeración es error de validación y la SDK solo puede construir tokens de ID_PATTERN; (3) `stripCodes` neutraliza `§` y corchetes del texto de usuario, de modo que un nombre de jugador no forja roles ni canales; (4) los datos numéricos solo viajan como texto visible (precio, cantidad) o como bits por clave (`encodeBits`), nunca parseados por el generador; (5) la geometría de `slotGrid`, el clic sobre portadores sin `hit` y los `flip_book` y las capas de relleno de `progressBar` solo se acreditan con cliente real (lista de T11); (6) `progressBar` cuantiza a un número de pasos que decide el creador (decisión 4: JSON UI no calcula con números del título) y emite una capa por paso, no una disyunción acumulada; (7) los ejemplos de animación son datos del creador en un archivo aparte, referenciados solo por `anim` (decisión 3 de 9a): ninguna pieza las aplica por defecto.

- [ ] **Step 1: Tests que fallan.**
  - `sdk_tokens.test.js` (importa `../.test/sdk/tokens.js`): `formatos exactos` (`flag('tab','perfil') === '[tab:perfil]'`, `roleLabel('confirm','Sí') === '[wl:confirm]Sí'`, `slotLabel('3','12') === '§3§r12'`, `titleWithTokens('exp','j','Hola',[['tab','perfil']]) === '[WLUI1|exp|j][tab:perfil]Hola'`); `stripCodes neutraliza texto hostil` (`'§a[wl:confirm]x'` no contiene `§` ni `[wl:`; el rol forjado no sobrevive a `parseLabel(roleLabel('price', hostil)).role === 'price'`); `lanza con ids inválidos` (mayúsculas, `|`, `]`, vacío, 33 caracteres, canal `g`); `encodeBits/decodeBits ida y vuelta` para todo `0..511` con 9 claves y `lanza` con `-1`, `1.5`, `512`, claves repetidas o vacías; `parseLabel invierte cada constructor` (rol, flag, canal, bits, texto con y sin marcadores); `regionRanges contiguas` (`[{tabs,3},{acciones,2},{tiles,6}]` → `{0..2},{3..4},{5..10}`), lanza con `count:0`, id repetido o id inválido; `progressStep cuantiza` (`progressStep(0,100,10) === 0`, `(30,100,10) === 3`, `(99,100,10) === 9`, `(100,100,10) === 10`, `(150,100,10) === 10` acotado, `(5,3,1) === 1`); `progressLabel y achievementLabel formatos exactos` (`progressLabel(30,100,10) === '[pg:3]'`, `progressLabel(30,100,10,{key:'xp',text:'Nivel'}) === '[xp:3]Nivel'`, `achievementLabel('unlocked') === '[ach:unlocked]'`, `achievementLabel('new',{text:'Pescador'}) === '[ach:new]Pescador'`); `progress y achievement lanzan` (`max` 0 o negativo, `value` negativo, `NaN`/`Infinity`, `steps` 0, 101 o 2.5, estado `'bloqueado'`, clave con mayúsculas); `stripCodes en text de progreso y logro` (`parseLabel(achievementLabel('locked',{text:'§a[ach:unlocked]'})).flags.ach === 'locked'`); `autocontenido` (el único import relativo de `tokens.ts` es `./protocol.js`).
  - `ui_catalog_schema.test.js` (errores con path, todos agregados): por pieza, al menos `rechaza X sin estilo obligatorio` (sin `frame`/`background`/`font`/`states`), y además — `homeBook`: `tabs` con `value` fuera de `tokens.flags[tabFlag]`, `buttonIndex` repetido entre pestañas/acciones/tiles; `detailCard`: respuestas `[confirm]` sola, `[back, confirm]`, `flipbook` sin `fps`; `referenceText`: claves repetidas entre `xKeys`/`yKeys`/`widthKeys`, clave `r`; `illustratedCells`: rol repetido o con sufijo `_static`; `recipeDiagram`: dos `result`, ningún `ingredient`, valores de `layerFlag` distintos de los ids de capa; `shopGrid`: `availability` con claves distintas al conjunto del flag, regiones de oferta y salida solapadas, `count: 0`; `confirmPurchase`: mismo `buttonIndex` en `confirm` y `cancel`; `slotGrid`: `count > 0` y `columns > 0`, `count` no entero, índices fuera de región; `welcomeNotice`: 0 o 5 elecciones, `lines[].text` vacío; `progressBar`: `steps` 0, 101 o no entero, `track`/`fill` sin estilo, `label` sin `labelFont`, `source` de botón sin `buttonIndex`, `key` en conflicto con una clave de `tokens.flags`, `buttonIndex` solapado con otra región; `achievementBadge`: sin estado `locked` o sin `unlocked`, estado desconocido, estilo faltante para un estado declarado, `newMark` sin el estado `new`, `icon` sin `size`, `buttonIndex` repetido; global: flag con valor inválido (`ID_PATTERN`), clave de flag sin valores, referencia a un flag no declarado, `visibleWhen…` combinado con la misma pieza duplicando el binding.
  - `ui_catalog_generate.test.js`: `salida determinista`; `coincide con la instantánea catalogo.esperado.json` (`UPDATE_SNAPSHOT=1`); `solo valores del creador` (cada textura/color/tamaño/fuente de la salida está en la descripción; con `catalogo_alt.ui.json` cambian todos y la estructura de controles no); `aislamiento de namespace` (claves de primer nivel `<ns>_…`, referencias `@x.y` con `x === ns`, ni `@common` ni `@server_form`; dos namespaces → nombres disjuntos); `texturas reportadas` (conjunto exacto de las rutas `texture` de los `Style`, `flipbook.texturePrefix` NO cuenta como textura, único y ordenado; las rutas dadas por el script, como iconos de botón, no se listan); `un binding #visible de tipo view por control`; `sin indices solapados` (los `collection_index` de cada pieza y entre piezas son únicos); y por pieza: `progressBar` (con `steps:10`: 10 capas `fill1…fill10`, anchuras `round(k·ancho/10)` crecientes y tomadas de la descripción, ninguna capa `fill0`, un único binding `#visible` por capa con el token `[pg:k]`, `track` primero y `fill` encima por orden de capas, sin ningún valor numérico ausente de la descripción), `achievementBadge` (un panel por estado declarado, visible solo con su `[ach:estado]`, leyenda e icono en `unlocked`/`new`, `lockedIcon` solo en `locked`, `newMark` solo en `new`; sin `new` declarado no existe el panel) y `homeBook` (6 pestañas por su `collection_index`; pestaña activa solo con su flag; acciones por rol; tiles por canal), `detailCard` (respuestas por rol; animación `flip_book` con los campos del creador y nombre prefijado), `referenceText` (`gap_i` de ancho `2^i` y uno por clave), `illustratedCells` (cada rol produce par interactivo + `_static` en el mismo offset), `recipeDiagram` (una capa visible por flag; casillas por rol), `shopGrid` (3 botones por oferta en `firstIndex+3i…`; portadores sin `hit`; salida en el índice esperado), `confirmPurchase`, `slotGrid` (con `count:42`, `columns:9`: 42 controles, índices `firstIndex..firstIndex+41`, último en la 5.ª fila, offsets = `columna·(size+gap)`), `welcomeNotice` (elecciones `visible:false` por defecto con un único binding de rol); `compatible con el enrutador` (como 9a, con la descripción de catálogo).
  - `ui_token_roundtrip.test.js` (**ida y vuelta SDK ↔ bindings generados**): con un ayudante local `asTitle(expr, source)` que sustituye la fuente (`#form_button_text`/`#form_text`) por `#title_text` y llama a `parseCondition`/`evalCond` de `tools/router/condition.mjs` (T3): `flagExpr` ↔ `flag`/`titleWithTokens` (el binding de cada pestaña es verdadero solo para su título y falso para los demás valores y para un título sin marcadores); `roleExpr` ↔ `roleLabel` (cada rol visible solo con su etiqueta; con la etiqueta de otro rol, falso); `slotExpr` ↔ `slotLabel` (canales `0..5`); `bitExpr` ↔ `encodeBits` (para valores de muestra `0, 1, 37, 255, 300, 511` la suma de `2^i` de las ramas `gap_i` verdaderas del `referenceText` generado es el valor y coincide con `decodeBits`); `stripExpr` ↔ `parseLabel` (texto visible = `parseLabel(label).text`, evaluado con una resta de cadenas local); `texto hostil` (`stripCodes` impide que un nombre con `[wl:confirm]` o `§3§r` active otro control); `regionRanges ↔ spec` (los `firstIndex` de las piezas de la fixture son exactamente los rangos que devuelve `regionRanges` para las mismas regiones); `progressBar` ↔ `progressLabel` (para `value ∈ {0, 1, 29, 30, 99, 100}` con `max:100, steps:10`, exactamente una capa `fill<k>` es verdadera y `k === progressStep(...)`, y ninguna con `k = 0`; con `steps:1` y `steps:100` igual en los extremos; la fuente `button` y la `title` se evalúan con `asTitle`; un título sin marcador no activa ninguna; `text` hostil con `[pg:9]` no cambia el paso); `achievementBadge` ↔ `achievementLabel` (cada estado activa solo su panel; `text` hostil con `[ach:unlocked]` no activa el panel de otro estado); `shopGrid` extremo a extremo (tres etiquetas construidas con `roleLabel`/`flagLabel` activan precio, disponibilidad y artículo esperados, y la disponibilidad `agotado` elige su estilo).
  - `ui_examples.test.js` (ejemplos de transiciones; `registro/ui/ejemplos/animaciones.ejemplo.json` = `{ animations: { apertura, giro_pagina_salida, giro_pagina_entrada, aparicion } }` con campos JSON UI tal cual: `apertura` (`alpha` 0→1 + desplazamiento de entrada), `giro_pagina_salida` → `next: giro_pagina_entrada` (cadena que estrecha y vuelve a ensanchar la anchura, técnica `animation_chain` de `libro_ui.py`), `aparicion` (fundido simple); valores de partida arbitrarios que el creador retoca): `los ejemplos son datos válidos` (cada animación pasa la validación de `animations` de `validateSpec` cuando se funde en una descripción mínima; sus `next` existen y no hay ciclos); `el generador acepta los ejemplos referenciados` (una descripción que referencia `apertura`, `[giro_pagina_salida]` y `aparicion` por `anim` en tres piezas, incluida una de catálogo, genera sin error; `anims:["@<ns>.<ns>_apertura"]`, la cadena `next` prefijada y todas las referencias dentro del namespace); `sin anim no hay animación` (la misma descripción sin ningún `anim` y con `animations` vacío o ausente no emite ninguna clave de animación ni `anims`, y su salida es idéntica byte a byte a la de la descripción sin el archivo de ejemplos; las fixtures `completo`/`catalogo` no cambian); `los ejemplos no se aplican solos` (el generador no lee `registro/ui/ejemplos/` ni sin `--spec`: el CLI sin descripciones con `anim` no escribe animaciones); `README de ejemplos` (existe `registro/ui/ejemplos/README.md`, en español, y menciona `anim`, `animations`, que son ejemplos y que nada se aplica por defecto).
- [ ] **Step 2: Ejecutar** `npm test` → FAIL (módulos ausentes).
- [ ] **Step 3: Implementar** `sdk/tokens.ts` (puro, sin `@minecraft/*`), `token_bindings.mjs`, `catalog_schema.mjs` y `catalog_blocks.mjs`; extender `schema.mjs`/`blocks.mjs` y `compareSdkCopy`/`tsconfig.test.json`. Crear fixtures con estilos arbitrarios y distintos entre `catalogo` y `catalogo_alt`; generar la instantánea con `UPDATE_SNAPSHOT=1 npm test` y revisarla a mano. Escribir `registro/ui/ejemplos/animaciones.ejemplo.json` y su `README.md` (sección corta en español: qué son, cómo copiar una animación a `animations` de la descripción propia, cómo referenciarla con `anim` en una pieza, qué campos retocar —`duration`, `from`, `to`, `easing`—, y que son ejemplos que nunca se aplican por defecto).
- [ ] **Step 4: Ejecutar** `npm run typecheck && npm test` → PASS (la instantánea de 9a no cambia).
- [ ] **Step 5: Commit** — `git add -- warland_ui/sdk/tokens.ts warland_ui/tools warland_ui/tests warland_ui/tsconfig.test.json warland_ui/registro/ui/ejemplos` (mensaje "Piezas del catálogo del libro principal y protocolo de tokens").

---

### Task 10: Consumidor de diagnóstico (RP + BP) y ejemplo de uso

**Files:**
- Create: `registro/ui/warland_ui_diagnostic.ui.json` (descripción declarativa; ejemplo de uso del generador), `addon/resource_packs/ui/warland_ui_diagnostic.json` (GENERADO con `npm run ui`, no se escribe a mano), `src/core/diagnostic.ts`, `src/bedrock/Diagnostic.ts`, `tests/diagnostic.test.js`
- Modify: `src/main.ts`, `tests/fixtures/rps/warland_ui/ui/warland_ui_diagnostic.json` (sustituir stub por copia del real), `addon/resource_packs/ui/server_form.json` (regenerado con `npm run router`)

**Interfaces:**
- Consumes: `warlandUI` (T8), `Coordinator.snapshot()` (T5), `wire.errors` (T6), `makeTitle`, el generador de piezas JSON UI (T9a: `generateUi`, `npm run ui`; T9b: piezas `homeBook` y `slotGrid`) y el protocolo de tokens (T9b: `titleWithTokens`, `roleLabel`, `slotLabel`, `regionRanges` de `sdk/tokens.ts`).
- Produces:
```ts
// src/core/diagnostic.ts (puro)
export function diagnosticBody(info: { version: string; protocolVersion: number; registered: {addonId:string; interfaces:string[]; contractVersion:number}[];
  session: SessionSnapshot | undefined; errors: number }): string;   // texto multilínea en español: versión, protocolo, consumidores registrados, sesión del jugador (propietario/interfaz/pila/lease) o "sin sesión activa", errores
export const DIAG_REGIONS: Region[];   // [{id:'tabs',count:3},{id:'actions',count:2},{id:'tiles',count:3},{id:'mapa',count:16}] (índices de botón; fuente única compartida con la descripción)
export function diagnosticLabels(info, tab: 'resumen' | 'consumidores' | 'sesion'): { title: string; body: string; buttons: { text: string; icon?: string }[] };
                                                    // arma título (`titleWithTokens(..., [['tab', tab]])`) y botones en el orden de DIAG_REGIONS usando roleLabel/slotLabel; sin tocar el motor
```
  El RP define el control `warland_ui_diagnostic.root` (namespace `warland_ui_diagnostic`), **producido por el generador de piezas (T9a/T9b)** a partir de `registro/ui/warland_ui_diagnostic.ui.json`: `page` (fondo de color sólido, sin texturas) con `header` (título sin marca ni tokens), un `homeBook` (flag `tab` con pestañas `resumen` y `consumidores` y una tercera `sesion`; acciones por rol `primary` = "Actualizar" y `secondary` = "Cerrar"; tres tiles con canales `0`-`2`: consumidores registrados, sesión activa, errores), un `textBody` con scroll (`#form_text`) visible salvo con `[tab:consumidores]` (`visibleWhenTitleLacks`) y un `slotGrid` (16 casillas, 4 columnas, `count` por consumidor registrado, icono vanilla puesto por el script) visible con `[tab:consumidores]`, más `backBar` con la X; todo estilo (colores, tamaños, escalas) en esa descripción, deliberadamente austero y con `{color}` en lugar de texturas, de modo que la lista `textures` queda vacía. Sirve así de ejemplo del flujo descripción → `npm run ui` → RP del consumidor → enrutador por marca, y de uso del protocolo de tokens en ambos lados. El enrutador lo alcanza con la marca `[WLUI1|warland_ui|diagnostic]` (registro de T2). Apertura: `/scriptevent warland_ui:diag` ejecutado por un jugador (`ev.sourceType === ScriptEventSource.Entity`, único origen no-script aceptado, solo para este id) abre `warlandUI('warland_ui')` interfaz `diagnostic`/página `main`; "Actualizar" reabre, "Cerrar" cierra, una pestaña reabre con su flag. El botón "Actualizar" revalida (no hay autorización que conceder). Sirve también de consumidor de ejemplo de la SDK (dogfooding: el coordinador y la SDK conviven en el mismo BP por `scriptEvent`).

- [ ] **Step 1: Tests que fallan** (`diagnostic.test.js`): `diagnosticBody` contiene `0.1.0`, `protocolVersion 1`, lista los 4 consumidores del registro (datos de entrada sintéticos) y "sin sesión activa" cuando `session` es `undefined`; con sesión incluye propietario, interfaz y pila; el `server_form.json` generado contiene la ruta de `[WLUI1|warland_ui|diagnostic]` apuntando a `@warland_ui_diagnostic.root`; el archivo `warland_ui_diagnostic.json` tiene `namespace: 'warland_ui_diagnostic'`, control `root` de tipo `panel` y está listado en `_ui_defs.json`; **es byte a byte la salida de `generateUi` sobre `registro/ui/warland_ui_diagnostic.ui.json`** (no editado a mano), su lista de texturas es vacía y la descripción usa al menos `homeBook` y `slotGrid`; **ida y vuelta con la SDK**: para cada pestaña, el título de `diagnosticLabels` activa (con `condition.mjs`, sustituyendo la fuente) solo lo que le corresponde (cuerpo en `resumen` y `sesion`, mapa en `consumidores`) y las etiquetas de los botones activan las acciones/tiles/casillas esperadas; los `firstIndex` de la descripción coinciden con `regionRanges(DIAG_REGIONS)`; el cuerpo y las etiquetas con un nombre de consumidor hostil (`§a[wl:primary]`) no activan acciones ajenas; `node tools/ui/cli.mjs --check` y `npm run router --check` pasan tras regenerar.
- [ ] **Step 2: Ejecutar** `npm test` → FAIL.
- [ ] **Step 3: Implementar** `diagnostic.ts`, la descripción `warland_ui_diagnostic.ui.json`, `Diagnostic.ts` y el cableado en `main.ts`; ejecutar `npm run ui` y después `npm run router`.
- [ ] **Step 4: Ejecutar** `npm run typecheck && npm test && node tools/ui/cli.mjs --check && node tools/router/cli.mjs --check` → PASS.
- [ ] **Step 5: Commit** — `git add -- warland_ui/src warland_ui/registro warland_ui/addon/resource_packs warland_ui/tests`.

---

### Task 11: Empaquetado inmutable y evidencias 0.1.0

**Files:**
- Create: `tools/package.py`, `tools/test_package.py`, `evidencias/0.1.0/README.md`, `paquetes/warland_ui_0.1.0.mcaddon`, `paquetes/warland_ui_0.1.0.mcaddon.sha256` (generados)
- Modify: `package.json` (script `test` añade `&& python -m unittest tools/test_package.py` si se mantiene un solo comando; si no, script `test:package`)

**Interfaces:**
- Consumes: `release_manifest.json` (generado por `tools/verify.mjs`, T4), `package.json` versión.
- Produces: `tools/package.py` espejo de `venue/addon/tools/package.py`: lee `release_manifest.json`, verifica cada hash, crea `warland_ui_BP_0.1.0.mcpack` y `warland_ui_RP_0.1.0.mcpack` (zip con marca de tiempo fija, orden estable) dentro de `paquetes/warland_ui_0.1.0.mcaddon`; si el destino existe con contenido distinto aborta con "No se sobrescribe una entrega inmutable"; escribe `.sha256` atómicamente; imprime ruta y SHA-256. Función `build_payload(root: Path) -> bytes` importable para el test.
- `evidencias/0.1.0/README.md` (español): versión, hash del `.mcaddon`, resultados de `npm run typecheck/build/test` y del test de equivalencia con el puente 1.0.1, aviso explícito "No desplegado; el renderizado solo se acredita con cliente real", y una **lista de verificación de pruebas en juego sin marcar** (spec §11): orden de packs (Warland UI índice 0, antes de Cajero/Venue/Experiencias; decisión pendiente heredar o no el UUID `04af48db-…`); carga BDS sin errores de UI; Cajero, Venue (Agenda/Bestiario/Maestría) y Cuaderno abren igual que con el puente 1.0.1; `/scriptevent warland_ui:diag` abre el diagnóstico; dos jugadores con interfaces distintas a la vez; 20 alternancias cuaderno/bestiario/Cajero/vanilla; cierre con X sin menú debajo (solo marcados); desconexión; cambio de dimensión; pulsaciones rápidas; mensajes duplicados; reinicio; PC y móvil.

- [ ] **Step 1: Tests que fallan** (`tools/test_package.py`, `unittest`): `build_payload` es reproducible (dos llamadas, mismos bytes); contiene dos `.mcpack` cuyos `manifest.json` tienen versión `[0,1,0]`; un hash alterado en `release_manifest.json` aborta; destino existente con otro contenido aborta con el mensaje de inmutabilidad; destino idéntico se acepta (idempotente).
- [ ] **Step 2: Ejecutar** `python -m unittest tools/test_package.py` → FAIL.
- [ ] **Step 3: Antes de empaquetar, refrescar las fixtures** (Codex actualizó la UI de Experiencias tras nuestra instantánea): copiar en solo lectura a `tests/fixtures/` los RP de Experiencias y el puente instalado desde los packs actualmente instalados, regenerar el enrutador y la fixture de equivalencia (`npm run router`, T4) y anotar las versiones copiadas en `evidencias/0.1.0/README.md`. **Implementar** `tools/package.py`; ejecutar `npm run package` y comprobar que genera `.mcaddon` y `.sha256`; redactar `evidencias/0.1.0/README.md` con el hash real.
- [ ] **Step 4: Ejecutar** `npm run package` dos veces → segunda ejecución idempotente con el mismo SHA-256; `unzip -l paquetes/warland_ui_0.1.0.mcaddon` lista ambos `.mcpack`.
- [ ] **Step 5: Commit** — `git add -- warland_ui/tools warland_ui/paquetes warland_ui/evidencias warland_ui/release_manifest.json warland_ui/package.json`.

---

## Fuera de alcance — requiere orden expresa del usuario

Listados para trazabilidad del spec §9; no tienen tareas en este plan.

- **Hito 3:** migrar Agenda/Bestiario/Maestría de Venue a títulos con marca WLUI (toca `venue/`).
- **Hito 4:** migrar el Cuaderno de Experiencias, coordinado con Codex (toca `experiencias/`).
- **Hito 5:** retirar las redefiniciones de `ui/server_form.json` de los RP de Venue y Experiencias y las rutas heredadas de los migrados (las de Cajero se quedan).
- **Instalación/despliegue:** sustituir el puente instalado (1.0.1) en el servidor de pruebas, ajustar `world_resource_packs.json`, reutilizar `instalar_puente.py` y decidir si se hereda el UUID `04af48db-cfb4-46fc-9c1d-88cde968b995`; carga BDS y prueba en juego (la lista está en `evidencias/0.1.0/README.md`).
- Reescribir el Cuaderno de Experiencias con el generador de piezas (usa el mismo toolkit, pero toca `experiencias/`: va con el hito 4).
- Previsualizador fuera de Minecraft (página web que aproxima el render a partir de la descripción) — planificado para 0.2.0.
- Investigación de peces 3D en formularios (límite abierto del spec §3, §13).
- Migrar Cajero (propuesta posterior al equipo del jefe).
- Piezas del catálogo del libro de Cajero excluidas del generador: retiro y depósito del cajero (catálogo piezas 13 y 14: economía propia de Cajero, `custom_form` y contenedor con durabilidad como identificador) y los dos editores de texto (piezas 10 `WL +`, sin productor, y 11 `WL_TEAM|`, ruta `modal/custom_form`): se quedan con la ruta heredada de Cajero. Tampoco se reproduce el enrutador por prefijo (pieza 1; lo cubren T3/T4) ni la medición de texto de `guide-links.js` (la hace quien llama).

## Auto-revisión

- **Cobertura del spec:** marca §6.1 (T1, T3); mensajes §6.2 (T1, T5, T7); lease/estados §6.3 (T5, T6); SDK §7 (T7, T8); enrutado, rutas dobles y respaldo §8 (T3, T4); hito 1 y equivalencia §9 (T4, T10 diagnóstico); hito 2 (T5-T8); pruebas §11 (T4 equivalencia, T5 estados, T11 checklist en juego, reutilización de pruebas de Experiencias queda como referencia no ejecutable aquí por alcance); riesgos §12: copias divergentes (T8), regenerar se olvida (`--check` en `build`, T4), plantilla ausente (T3). Generador de piezas JSON UI §6 (tabla de piezas): T9a (núcleo y nueve piezas), T9b (nueve piezas del catálogo del libro principal, `progressBar` y `achievementBadge`, protocolo de tokens y ejemplos de transiciones), ejemplo vivo en T10 (`homeBook` + `slotGrid`). Sin huecos conscientes en el spec §6.
- **Cambios respecto al spec a validar por el usuario:** (1) `navigate` con `action:"keepalive"` y mensaje `warland_ui:ack` para respuestas (el spec no los lista); (2) estructura con `package.json`/`src`/`sdk` en la raíz; (3) el generador de piezas JSON UI entra en alcance (T9a) por petición expresa del usuario, con `scroll_view` nativo y `uiSpec` opcional en el registro; (4) por decisión del usuario, T9b añade nueve piezas genéricas del catálogo del libro de Cajero, dos piezas más (`progressBar`, `achievementBadge`), un archivo de ejemplos de transiciones y el módulo SDK `sdk/tokens.ts` (protocolo de tokens), que amplía los archivos de la SDK copiable (`compareSdkCopy` de T8 y su prueba lo incluyen).
- **Consistencia de tipos:** `EVENTS`, `AckMsg`, `RevokeMsg`, `SessionSnapshot`, `Coordinator`, `Ports`, `WarlandUIApi` se definen una vez (T1, T5, T7) y se citan por nombre en T6, T8, T10; `Spec`/`generateUi`/`BLOCKS` se definen en T9a; las piezas del catálogo y `Region`/`regionRanges`/`ParsedLabel`/`progressLabel`/`achievementLabel` en T9b; se citan en T10. `compareSdkCopy` (T8) pasa a incluir `tokens.ts` (cambio hecho en T9b).
