# Registro automático de interfaces: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `npm run registrar` deduce las entradas de `registro/consumidores.json` desde los archivos de UI de cada RP, y una comprobación en `npm test`/`npm run build` falla ante pantallas mezcladas, marcas sin registrar o controles inexistentes.

**Architecture:** tres módulos nuevos en `tools/registro/`: `deducir.mjs` (lee un RP y deduce interfaces, puro salvo la lectura de archivos), `comprobar.mjs` (compara deducción y registro, devuelve errores y avisos) y `cli.mjs` (tabla, `--escribir`, `--comprobar`). Reutiliza `loadRegistry`/`validateRegistry` y `resolveRps` del enrutador; tras escribir regenera el enrutador con `buildServerForm`/`serializeServerForm`.

**Tech Stack:** Node (ESM `.mjs`), `node:test`, sin dependencias nuevas.

**Spec:** `warland_api/docs/superpowers/specs/2026-12-16-registro-automatico-design.md`

## Global Constraints

- Solo se leen los RP de otros addons; solo se escribe `registro/consumidores.json` y `addon/resource_packs/ui/server_form.json` de Warland API.
- No se leen ni ejecutan scripts de addons. No se pide ningún archivo nuevo a los addons.
- Las entradas `inline` (Venue/agenda) y la `legacyFactory` del Cajero se saltan con su aviso de siempre; nunca se reescriben.
- Nunca se borra un prefijo heredado que ya esté en el registro.
- Nunca se escribe si la comprobación tiene errores.
- Sin dependencias nuevas. Mensajes en español, con rutas relativas y el literal que delata el problema; nada personal.
- `tools/simulador/web/` no se toca.
- Sin `WARLAND_EXTERNAL_ROOT` las pruebas usan `tests/fixtures/rps`; con él, los RP reales (solo lectura).
- Marca: `[WLUI1|<addon>|<interfaz>]`, ids con `ID_PATTERN` (`/^[a-z0-9_]{1,32}$/`).

## Review Focus

1. Un archivo de UI sin marca (Cajero, archivos auxiliares, `_ui_defs.json`, `server_form.json`): se ignora sin error ni propuesta.
2. Un RP inexistente o sin `ui/` para un addon del registro: aviso claro con la ruta relativa, no excepción.
3. Un JSON de UI con comentarios o mal formado: error con el archivo, sin detener el resto de addons en modo tabla.
4. `--escribir` dos veces seguidas: la segunda no cambia nada (idempotente, mismo hash de archivo).
5. Una marca de otro addon dentro del RP de un addon (p. ej. `[WLUI1|venue|x]` en el RP de exp): error, no se registra bajo el addon equivocado.

---

### Task 1: Deducir interfaces de un RP

**Files:**
- Create: `tools/registro/deducir.mjs`
- Create: `tests/registro_deducir.test.js`
- Create: `tests/fixtures/rps/experiencias_mezclado/ui/_ui_defs.json`, `.../ui/warland_experiencias_cuaderno.json` (fixture mínima que reproduce el error del catálogo: un archivo `namespace` del cuaderno con bindings que restan `'[WLUI1|exp|journal]'`, `'Cuaderno de pesca · '` y también `'Hogar · Catálogo de muebles'`)

**Interfaces:**
- Produces:
  - `literalesDeTitulo(doc: object): string[]` — literales `'…'` restados a `#title_text` en cualquier `source_property_name`/`binding_name_override` del documento, sin duplicados, en orden de aparición.
  - `prefijosMinimos(literales: string[]): string[]` — de los literales que contienen `' · '` y no son marcas ni etiquetas `[…]`, los que no empiezan por otro de ellos (p. ej. `['Cuaderno de pesca · ', 'Cuaderno de pesca · Guía']` → `['Cuaderno de pesca · ']`).
  - `deducirRp(addonId: string, rpDir: string): {archivos: ArchivoUi[], errores: string[], avisos: string[]}` con `ArchivoUi = {archivo: string /* 'ui/x.json' */, namespace: string, marcas: {addonId: string, interfaceId: string}[], control: string|null /* 'ns.ctrl' */, prefijos: string[]}`. Ignora `_ui_defs.json` y `server_form.json`; un archivo sin marcas entra con `marcas: []`.
  - Regla de `control`: el control raíz cuyo nombre es igual al `namespace`; si no existe, el único control raíz que contiene la marca; si hay varios candidatos, `null` y un aviso que nombra el archivo.

- [ ] **Step 1: Pruebas que fallan** en `tests/registro_deducir.test.js`:
  - `literalesDeTitulo` sobre la fixture real `tests/fixtures/rps/experiencias/ui/warland_experiencias_hogar.json` incluye `'[WLUI1|exp|hogar]'` y `'Hogar · Catálogo de muebles'`.
  - `prefijosMinimos(['Cuaderno de pesca · ', 'Cuaderno de pesca · Guía', '[portada]', '[WLUI1|exp|journal]'])` → `['Cuaderno de pesca · ']`.
  - `deducirRp('exp', 'tests/fixtures/rps/experiencias')` → dos archivos con marcas; el del cuaderno `{interfaceId: 'journal', control: 'warland_experiencias_cuaderno.warland_experiencias_cuaderno', prefijos: ['Cuaderno de pesca · ']}`; el del catálogo `{interfaceId: 'hogar', control: 'warland_experiencias_hogar.warland_experiencias_hogar', prefijos: ['Hogar · Catálogo de muebles']}`; `errores: []`.
  - `deducirRp('cajero', 'tests/fixtures/rps/cajero')` → todos sus archivos con `marcas: []`, sin errores.
  - Review Focus 2: `deducirRp('x', 'no/existe')` → `errores: []`, un aviso que contiene `no/existe`.
  - Review Focus 3: un archivo de UI mal formado (fixture temporal en `os.tmpdir()`) → un error que nombra `ui/<archivo>`.
  - La fixture `experiencias_mezclado` deduce un archivo con `prefijos` que incluye `'Cuaderno de pesca · '` y `'Hogar · Catálogo de muebles'`.
- [ ] **Step 2:** `node --test tests/registro_deducir.test.js` falla (módulo inexistente).
- [ ] **Step 3:** Implementar en `tools/registro/deducir.mjs` (JSON de UI: los RP de Bedrock pueden traer comentarios `//`; usa el mismo lector tolerante que `tools/router/generate.mjs` si existe, si no, `JSON.parse` y error claro).
- [ ] **Step 4:** La prueba pasa; `npm test` completo pasa.
- [ ] **Step 5:** Commit por ruta.

### Task 2: Comprobar registro contra deducción

**Files:**
- Create: `tools/registro/comprobar.mjs`
- Create: `tests/registro_comprobar.test.js`
- Modify: `package.json` (añadir `node tools/registro/cli.mjs --comprobar` en `build` y `package` justo antes de `node tools/router/cli.mjs --check`; el `cli.mjs` mínimo con solo `--comprobar` nace en esta tarea y la Task 3 lo amplía)
- Create: `tools/registro/cli.mjs` (solo `--comprobar` y `--registry`/`--rp`/`--external-root`, con la misma resolución de RP que `tools/router/cli.mjs` vía `resolveRps`)

**Interfaces:**
- Consumes: `deducirRp` (Task 1); `loadRegistry` (`tools/router/registry.mjs`); `resolveRps` (`tools/router/cli.mjs`).
- Produces:
  - `comprobarRegistro(registry: object, rps: Record<string,string>): {errores: Hallazgo[], avisos: string[], deducido: Record<string, ArchivoUi[]>}` con `Hallazgo = {tipo: 'mezcla'|'pantalla_ajena'|'sin_registrar'|'control_inexistente'|'addon_ajeno', addonId: string, archivo?: string, interfaceId?: string, literal?: string, mensaje: string}`.
  - Reglas:
    - `mezcla`: un archivo con marcas de dos o más interfaces.
    - `pantalla_ajena`: un archivo con una sola marca cuyo prefijo mínimo no empieza por ninguno de los `legacyTitlePrefixes` registrados para esa interfaz ni está registrado como prefijo de ella (el caso del catálogo); el `mensaje` nombra el archivo, el literal y pide separar la pantalla (GUIA_CREADORES.md §5 bis).
    - `sin_registrar`: una marca del RP sin entrada `addonId/interfaceId` en el registro.
    - `control_inexistente`: una entrada `namespace` del registro cuyo `design.control` no aparece en ningún archivo del RP o cuyo archivo no está en `_ui_defs.json`.
    - `addon_ajeno` (Review Focus 5): una marca cuyo `addonId` no es el del RP que la contiene.
    - Entradas `inline` y `legacyFactory`: un aviso por entrada, nunca error.

- [ ] **Step 1: Pruebas que fallan** en `tests/registro_comprobar.test.js`:
  - Registro real (`registro/consumidores.json`) con las fixtures (`exp=tests/fixtures/rps/experiencias`, `venue=…/venue`, `cajero=…/cajero`, `warland_ui=addon/resource_packs`) → `errores: []`, aviso de `venue/agenda` inline.
  - Fixture `experiencias_mezclado` como RP de `exp` → un `pantalla_ajena` con `literal: 'Hogar · Catálogo de muebles'` y `archivo: 'ui/warland_experiencias_cuaderno.json'`.
  - Registro sin la entrada `exp/hogar` → un `sin_registrar` con `interfaceId: 'hogar'`.
  - Registro con `exp/hogar` apuntando a `warland_experiencias_hogar.no_existe` → `control_inexistente`.
  - Archivo temporal con dos marcas distintas → `mezcla`.
  - Marca `[WLUI1|venue|x]` dentro del RP de `exp` → `addon_ajeno`.
  - Con `WARLAND_EXTERNAL_ROOT`: el registro real contra los RP reales → `errores: []` (si falta la raíz, `t.skip` con AVISO).
  - `node tools/registro/cli.mjs --comprobar` sobre el registro real y las fixtures sale con código 0; sobre la fixture mezclada, código 1 y el mensaje en stderr.
- [ ] **Step 2:** Fallan.
- [ ] **Step 3:** Implementar `comprobar.mjs` y el `cli.mjs` mínimo; añadir el paso a `build` y `package`.
- [ ] **Step 4:** Pasan; `npm test` completo pasa en los dos modos; `npm run build` pasa con la raíz externa.
- [ ] **Step 5:** Commit por ruta.

### Task 3: `npm run registrar` con tabla y `--escribir`

**Files:**
- Modify: `tools/registro/cli.mjs`
- Create: `tools/registro/escribir.mjs`
- Create: `tests/registro_cli.test.js`
- Modify: `package.json` (script `"registrar": "node tools/registro/cli.mjs"`)
- Modify: `registro/consumidores.json` (una sola vez, normalizado al formato del serializador; contenido idéntico al parsear)

**Interfaces:**
- Consumes: `comprobarRegistro` (Task 2); `buildServerForm`, `serializeServerForm` (`tools/router/generate.mjs`); `SERVER_FORM_OUT`, `REGISTRY_PATH`, `resolveRps` (`tools/router/cli.mjs`).
- Produces:
  - `proponerCambios(registry, deducido): Cambio[]` con `Cambio = {addonId, interfaceId, estado: 'igual'|'nueva'|'cambia', antes?: object, despues: object}`; `despues` = `{interfaceId, design: {kind: 'namespace', control}, legacyTitlePrefixes?}` donde los prefijos son la unión ordenada de los registrados y los deducidos (nunca quita ninguno).
  - `aplicarCambios(registry, cambios): object` — registro nuevo; un addon nuevo (`--rp addon=ruta` sin entrada) se añade con `contractVersion: 1` y `rpPath` relativo seguro (`isSafeRelative`).
  - `serializarRegistro(doc): string` — formato estable con salto de línea final; `serializarRegistro(JSON.parse(archivo)) === archivo` tras la normalización.
- Comportamiento del CLI:
  - Sin opciones: tabla por addon y por interfaz con `igual`/`nueva`/`cambia` y el detalle; después los errores y avisos de la comprobación. Sale con 1 si hay errores, 0 si no.
  - `--escribir`: si hay errores, no escribe y sale con 1; si no, escribe el registro y regenera `addon/resource_packs/ui/server_form.json` con la misma resolución de RP que `npm run router` (la guardia de fixtures del enrutador se respeta: con algún `--rp` bajo `tests/fixtures` exige `--allow-fixtures`); imprime qué archivos escribió con rutas relativas.
  - `--comprobar`: lo de la Task 2.
  - `--registry <ruta>` y `--out <ruta>` para pruebas (escriben en un directorio temporal).

- [ ] **Step 1: Pruebas que fallan** en `tests/registro_cli.test.js` (todas sobre copias en `os.tmpdir()`, nunca sobre el registro real):
  - Registro sin `exp/hogar` + fixtures → la tabla dice `nueva` para `exp/hogar` e `igual` para `exp/journal`; `--escribir` deja un registro cuyo `exp/hogar` es `{interfaceId: 'hogar', design: {kind: 'namespace', control: 'warland_experiencias_hogar.warland_experiencias_hogar'}, legacyTitlePrefixes: ['Hogar · Catálogo de muebles']}` y regenera el `server_form.json` de salida (contiene `warland_experiencias_hogar`).
  - Registro con un prefijo extra en `exp/journal` → tras `--escribir` el prefijo sigue (nunca se borra).
  - Review Focus 4: `--escribir` dos veces → el segundo no cambia el hash del registro ni del `server_form.json`.
  - Fixture mezclada → `--escribir` sale con 1 y el registro no cambia (mismo hash).
  - `--rp nuevo=<tmp con un archivo marcado [WLUI1|nuevo|menu]>` → `nueva` y, con `--escribir`, consumidor `nuevo` con `contractVersion: 1`.
  - `serializarRegistro(JSON.parse(registro real)) === registro real` (tras normalizar en esta tarea).
- [ ] **Step 2:** Fallan.
- [ ] **Step 3:** Implementar; normalizar `registro/consumidores.json` una vez con `serializarRegistro` (comprobar que `npm run router -- --check` sigue limpio).
- [ ] **Step 4:** Pasan; `npm test` completo en los dos modos; `npm run registrar` con la raíz externa muestra todo `igual` y código 0.
- [ ] **Step 5:** Commit por ruta.

### Task 4: Documentación y aceptación

**Files:**
- Modify: `docs/GUIA_CREADORES.md` (§5 bis: la lista de pasos pasa a "crea el archivo de UI → `npm run registrar` → revisa la tabla → `npm run registrar -- --escribir` → `npm test`"; quitar la nota de "comando previsto")
- Modify: `AGENTS.md` (regla 11: usar `npm run registrar` en vez de editar el registro a mano)
- Modify: `README.md` de `warland_api` si lista los scripts de npm

- [ ] **Step 1:** Actualizar los tres documentos (sin nombres personales ni rutas de casa).
- [ ] **Step 2:** Aceptación con la raíz externa: `npm run registrar` → todo `igual`, código 0; `npm run build` limpio; `npm test` en los dos modos.
- [ ] **Step 3:** Commit por ruta.

## Autorrevisión

**Cobertura del spec.** Objetivo 1 (comando, tabla, `--escribir`, regenera el enrutador): Task 3. Objetivo 2 (cuatro errores, en `npm test` y `build`): Task 2, con `control_inexistente` reutilizando la regla del generador. No objetivos (scripts, archivos nuevos en addons, `inline`/Cajero, escribir en otros packs): Global Constraints y pruebas de Tasks 2 y 3. Guía §5 bis: Task 4.

**Tipos.** `ArchivoUi` (Task 1) lo consumen las Tasks 2 y 3; `Hallazgo` (Task 2) lo imprime la Task 3; `Cambio` solo en la Task 3.

**Review Focus.** 1 → Task 1 (Cajero); 2 y 3 → Task 1; 4 → Task 3; 5 → Task 2.

## Decisiones tomadas en el plan

1. **(decisión del plan, corregible)** El spec decía "literales que terminan en `' · '`" para proponer prefijos. Los archivos reales muestran que el catálogo usa el título entero `'Hogar · Catálogo de muebles'`, que no termina así. La regla pasa a ser **prefijos mínimos**: literales restados a `#title_text` que contienen `' · '`, no son marcas ni etiquetas `[…]` y no empiezan por otro de ellos. Da `'Cuaderno de pesca · '` y `'Hogar · Catálogo de muebles'`, que son exactamente los del registro actual.
2. **(decisión del plan, corregible)** `pantalla_ajena` usa esa misma regla: si el prefijo mínimo de un archivo no está cubierto por los prefijos de su interfaz, es otra pantalla. Habría detectado el caso del catálogo.
3. **(decisión del plan, corregible)** El registro se normaliza una vez al formato del serializador, para que `--escribir` sea estable y comprobable byte a byte.
4. **(decisión del plan)** Las tareas van en serie: cada una consume la anterior.
