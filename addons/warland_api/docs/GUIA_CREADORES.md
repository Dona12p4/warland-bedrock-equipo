# Guía para creadores: adoptar Warland API

Versión de referencia: Warland API 0.2.0. Para el porqué del diseño, ver
`docs/superpowers/specs/2026-12-15-warland-ui-design.md`; para el coste de las interfaces, `docs/OPTIMIZACION_UI.md`.

Warland API hace dos cosas: **arbitra** qué menú tiene cada jugador (coordinador en el BP, una sesión por jugador)
y **enruta** cada formulario `long_form` al diseño JSON UI que le toca (un único `ui/server_form.json`
generado). Tu addon pone el diseño y la lógica; Warland API no impone ningún estilo.

> **Límite conocido (0.2.0):** el enrutado **solo por marca** (título sin prefijo heredado) todavía no está
> demostrado en el cliente real. El cuaderno de Experiencias funciona, pero su título conserva el prefijo
> heredado `Cuaderno de pesca · `, y no se ha podido explicar por qué falló la 0.1.6. La interfaz demo de 0.2.0
> (título solo marca) y la sonda de rutas existen para comprobarlo en juego (ver `evidencias/0.2.0/README.md`).
> Hasta entonces, si tu interfaz ya tenía un título reconocible, decláralo como prefijo heredado (sección 3).

## 1. Copiar la SDK

Copia **tal cual** estos archivos de `warland_api/sdk/` a tu BP (p. ej. `src/sdk/`): `protocol.ts`,
`runtime.ts`, `bedrock.ts`, `tokens.ts` y `VERSION`. No los edites: `tools/verify.mjs` (`compareSdkCopy`)
compara cada copia con la fuente por SHA-256 y avisa de cualquier divergencia. Requisitos: `@minecraft/server`
2.12.0 y `@minecraft/server-ui` 2.0.0 (estables, sin experimentos).

## 2. Registrar y abrir

```ts
import { ActionFormData } from '@minecraft/server-ui';
import { warlandUI } from './sdk/bedrock.js';

const ui = warlandUI('miaddon');          // una sola vez por addon
ui.register(['menu']);                     // seguro en el nivel superior: se envía al tick siguiente
ui.page('menu', 'portada', (player, datos) =>
  new ActionFormData().title(ui.title('menu', 'Mi menú')).body('...').button('Entrar'));
ui.onSelect('menu', 'portada', (player, i, ctx) => { /* revalidar SIEMPRE aquí: nada se concede por el menú */ });
ui.onRevoked((player, msg) => { /* otro menú del jugador te ha quitado la sesión: no reabras nada */ });

void ui.open(player, 'menu', 'portada');                          // acción del jugador (objeto, comando)
void ui.open(player, 'menu', 'aviso', undefined, { initiator: 'system' }); // aviso automático
```

- `ui.push(player, página, datos)` apila, `ui.back(player)` desapila (con una sola página, cierra), `ui.close(player)`
  termina. Llama siempre a `close` al acabar: si no, la sesión dura hasta que caduca el lease (60 s) y bloquea
  los avisos `system` de otros addons para ese jugador.
- La X (UserClosed) cierra **toda** la sesión. `UserBusy` se reintenta 3 veces cada 5 ticks dentro de la SDK.
- Si el coordinador no responde, la SDK abre igual en **modo degradado** (sin exclusión mutua) y avisa una vez.

## 3. Títulos, marcas y prefijos heredados

- `ui.title('menu', texto)` devuelve `[WLUI1|miaddon|menu]` + texto. La marca es lo que el enrutador busca; el
  resto del título es libre (puedes llevar tus propios marcadores para que tu diseño elija secciones). Los
  códigos `§` del texto se quitan para que nadie forje otra marca.
- `addonId` e `interfaceId`: `[a-z0-9_]{1,32}`.
- **Prefijo heredado** (`legacyTitlePrefixes`): un texto que tu título ya llevaba antes de Warland API
  (p. ej. `Agenda de Warland · `). El enrutador acepta la interfaz por la marca **o** por el prefijo (sin marcas
  de otras interfaces). Los prefijos de todas las interfaces no pueden solaparse (el registro lo comprueba).
- JSON UI solo sabe si el título **contiene** un texto, no dónde: con dos marcas gana la primera del registro.

## 4. Diseño: `namespace` (siempre en interfaces nuevas) o `inline` (obsoleto)

**`namespace`**: tu diseño vive en tu RP, en tu propio archivo y namespace, y el enrutador solo lo referencia.

1. Crea `ui/miaddon_menu.json` con `"namespace": "miaddon_menu"` y un control raíz (p. ej. `menu`).
2. Añádelo a tu `ui/_ui_defs.json`.
3. **No** tengas `ui/server_form.json` en tu RP: Warland API es su único dueño (el generador lo rechaza).
4. Tu raíz no necesita filtro de visibilidad: el enrutador la envuelve en un panel con el filtro de tu marca.
   Puedes leer el título con `{"binding_name": "#title_text", "binding_condition": "once"}` y quitar la marca en
   tus expresiones: `(#title_text - '[WLUI1|miaddon|menu]')`. El cuerpo del formulario llega en `#form_text`.

Ejemplo mínimo real: la interfaz demo, `addon/resource_packs/ui/warland_ui_demo.json` (etiquetas e imágenes,
tamaño fijo) y su registro en `registro/consumidores.json`.

**`inline`** (OBSOLETO desde 0.2.2; solo diseños que ya existían dentro de un `server_form.json`, hoy la agenda de Venue):
el generador **copia** al enrutador los controles cuyo nombre empieza por `prefix` y reescribe el filtro
`#visible` de `panel`. Inconveniente: cada cambio de tu diseño obliga a regenerar y publicar Warland API
(ver Deriva). Para una interfaz nueva, usa siempre `namespace`.

**Migrar un diseño `inline` existente (cualquier addon).** Desde 0.2.2 `inline` está **obsoleto**: el generador avisa
por cada entrada inline. Pasos genéricos:

1. `npm run extraer -- --addon <addonId> --interfaz <interfaceId> --out <dir>` (o `--todas`). Lee tu `server_form.json`
   (solo lectura) y escribe `<dir>/ui/<namespace>.json` (namespace = tu `panel`, o `--namespace`): tu panel y todos los
   controles con el prefijo, con las referencias `server_form.x` reescritas a `<namespace>.x`, la resta de la marca en
   `#texture`/`#text`, `once` integrado y el filtro `#visible` del panel raíz retirado (lo pone el enrutador).
   Lista las referencias que no se pueden mover y falla si hay alguna.
2. En tu RP: copia el archivo, añádelo a `ui/_ui_defs.json`, borra tu `ui/server_form.json` y haz que tus herramientas
   generen el archivo nuevo. Los títulos y prefijos heredados no cambian.
3. En Warland API: cambia la entrada del registro a `{"kind": "namespace", "control": "<namespace>.<panel>"}` (conserva
   `legacyTitlePrefixes`) y sube versión. La generación **falla** si tu RP aún no trae el archivo.
4. **Orden de instalación:** primero (o a la vez) tu addon con el archivo, después Warland API. Nunca Warland API sola.

Después de migrar, **cambiar tu diseño nunca exige regenerar Warland API**: solo registrar una interfaz NUEVA lo exige.
Ejemplos: `propuestas/exp_journal/` (adoptada en 0.2.2) y `propuestas/venue_agenda/` (pendiente de orden de Dark).

## 5. Registro y generador

No edites el registro a mano: `npm run registrar` lo deduce de las marcas `[WLUI1|<addon>|<interfaz>]` de los archivos de UI de tu RP, y `npm run registrar -- --escribir` escribe `registro/consumidores.json` y regenera el enrutador. Tus archivos de UI deben ser JSON estricto (sin comentarios ni comas sobrantes); si no, la comprobación da error de lectura. Formato resultante, solo de referencia:

```json
{
  "addonId": "miaddon", "contractVersion": 1, "rpPath": "../miaddon/addon/resource_packs",
  "interfaces": [
    {"interfaceId": "menu", "design": {"kind": "namespace", "control": "miaddon_menu.menu"}}
  ]
}
```

Después, desde `warland_api/` (con `WARLAND_EXTERNAL_ROOT` apuntando a la carpeta que contiene los addons hermanos; por defecto, el directorio que contiene `warland_api/`):

| Comando | Qué hace |
|---|---|
| `npm run registrar` | Tabla de lo deducido de los RP frente al registro (`igual`/`nueva`/`cambia`); sale con 1 si hay errores |
| `npm run registrar -- --escribir` | Escribe el registro y regenera el enrutador; `sin_registrar` no bloquea (lo arregla), un control no deducible u otro error sí y no se escribe nada |
| `npm run registrar -- --comprobar` | Solo comprueba; también corre dentro de `build` y `package` |
| `npm run router` | Regenera `addon/resource_packs/ui/server_form.json` desde el registro y los RP |
| `npm run router -- --check` | Falla si el `server_form.json` no está al día (lo usan `build` y `package`) |
| `npm run router -- --explain "<título>"` | Qué ruta gana para ese título, cada rama (marca/heredada) y por qué |
| `npm run router -- --budget` | Coste estimado de cada ruta (ver sección 7) |
| `npm run extraer -- --addon X --interfaz Y --out <dir>` | Extrae un diseño `inline` a un archivo de namespace propio (`--todas` para todos) |
| `npm run drift` | Comprueba que la fuente de cada consumidor `inline` es igual al pack instalado |
| `npm run build` / `npm test` / `npm run package` | Compilar, probar y empaquetar (paquete inmutable) |

Propiedad que mantienen las pruebas: **para cualquier título se ve exactamente una ruta** (la respaldo de
Cajero/vanilla es el complemento exacto de las demás).

## 5 bis. Una interfaz, un archivo: no mezcles pantallas

**Recomendación:** una interfaz = una familia de pantalla = su propio archivo de UI en el RP (`RP/ui/<addon>_<interfaz>.json`)
con su propio namespace y control raíz, su propia marca de título `[WLUI1|<addon>|<interfaz>]` y su propia entrada en
`registro/consumidores.json`.

**No metas una segunda pantalla distinta dentro del archivo o namespace de otra interfaz reutilizando su marca.** Warland API
las trata como la misma interfaz y se superponen: el enrutador las abre, cierra y revoca como una sola, y se mezclan los
bindings y los prefijos de título.

Caso real: la pantalla "Hogar · Catálogo de muebles" vivía dentro del archivo del cuaderno de pesca bajo la marca
`exp/journal`, y ambas pantallas se superponían. La solución fue un archivo aparte (p. ej. `RP/ui/<addon>_hogar.json`,
namespace `<addon>_hogar`), marcado `[WLUI1|exp|hogar]` y registrado como `exp/hogar`.

Lista para añadir una pantalla nueva:

1. Crea su archivo de UI (`RP/ui/<addon>_<interfaz>.json`) con namespace y control raíz propios.
2. Elige el `interfaceId` (`[a-z0-9_]{1,32}`), distinto de los que ya tiene tu addon.
3. Usa la marca `[WLUI1|<addon>|<interfaz>]` en los títulos del script (`ui.title(...)`).
4. Ejecuta `npm run registrar` y revisa la tabla (`nueva` para tu interfaz; `igual` para el resto).
5. Ejecuta `npm run registrar -- --escribir` y después `npm test`.

La comprobación detecta sola el caso de pantallas mezcladas:
- `pantalla_ajena`: un literal de título con " · " (no una marca) que no empieza por ninguno de los `legacyTitlePrefixes` registrados de la interfaz. Es error, con archivo y literal, cuando la interfaz tiene `legacyTitlePrefixes`; si no, un simple aviso. Es el caso del catálogo: el archivo del cuaderno con 'Hogar · Catálogo de muebles'.
- `mezcla`: un archivo con marcas de dos o más interfaces del mismo addon (nombra el archivo y las interfaces).
- `addon_ajeno`: una marca de otro addon dentro del RP.
- `sin_registrar`: una marca sin entrada en el registro. Cuenta como error en `registrar`/`--comprobar`, pero `--escribir` la crea y no bloquea (salvo que el control no se pueda deducir).
- Otros: `control_inexistente`, `lectura` (JSON mal formado o con comentarios) y `rp_ausente` (revisa `WARLAND_EXTERNAL_ROOT`). Cualquier error distinto de `sin_registrar` bloquea `--escribir` y no se escribe nada.

Las entradas `inline` (agenda de Venue) y `legacyFactory` (Cajero) solo reciben su aviso de siempre y nunca se reescriben. Opciones auxiliares de `node tools/registro/cli.mjs`: `--rp <addonId>=<ruta>` (RP de un addon, también uno nuevo), `--registry`, `--out`, `--external-root` y `--allow-fixtures`.

## 6. Deriva (inline, obsoleto)

Solo afecta a las entradas `inline` (hoy Venue). Una ruta `inline` es una copia. Si cambias tu `server_form.json` y no regeneras Warland API, el cliente dibujará la
versión vieja. `npm run drift` compara tu fuente con el pack instalado en el servidor de pruebas y `package` se
niega a empaquetar si difieren.

## 7. Presupuesto y rendimiento

**Todas las rutas se crean en cada `long_form`**, aunque solo una se vea: el coste de tu diseño lo pagan
también los menús de los demás. `--budget` muestra por ruta controles instanciados, bindings sin
`binding_condition` (se reevalúan en cada fotograma), animaciones, texturas y MB estimados (PNG ancho × alto × 4)
y avisa de texturas de más de 1024 px. Reglas:

- **`once`** en todo binding derivado del título: el título no cambia mientras el formulario está abierto.
  `{"binding_name": "#title_text", "binding_condition": "once"}` **antes** del `view`, y el `view` con `"once"`.
  (0.2.0 lo aplica automáticamente a las copias inline cuando el binding solo lee `#title_text`.)
- No uses `once` en bindings que dependan de otra cosa (`#form_button_text`, colecciones, `#form_text` si lo
  reescribe una animación…).
- Sin `scroll_view` hecho a mano (colgó el cliente en 0.1.2); usa los de `common`.
- Texturas pequeñas; nada de PNG enormes para fondos.
- Para separar el tirón de compilar shaders la primera vez del coste real del árbol, mide con MangoHud
  (ver `evidencias/0.2.0/README.md`).

## 8. Reglas de convivencia

- **busy**: una apertura `initiator: 'system'` con otro menú de Warland abierto se **rechaza** con `busy`. No se
  encola. Avisa al jugador por chat o actionbar si hace falta; **no reintentes en bucle** (ni con temporizador).
- **revoke**: una apertura `initiator: 'player'` **reemplaza** el menú de otro addon; el anterior recibe
  `warland_ui:revoke` y **no debe reabrir nada**. Si tu formulario sigue en pantalla, ciérralo
  (`uiManager.closeAllForms(player)`, como hace Experiencias).
- Ningún mensaje concede nada: `onSelect` revalida jugador, estado y permisos antes de dar objetos o dinero.
- Formularios vanilla o sin marca de otros packs siguen funcionando (respaldo), pero no entran en el arbitraje.

## 9. Probar en juego: banco de pruebas y sonda

Con cheats u operador (`/scriptevent` lo exige: sin permisos de operador el comando no se ejecuta). Por diseño,
un operador puede abrir (o revocar, si el otro tiene un menú ajeno) el menú de otro jugador pasando su nombre en
`[jugador]`; no es una vía para jugadores normales:

- `/scriptevent warland_ui:test abrir <player|system> <segundos> [jugador]`: pasado ese tiempo abre la interfaz
  demo con ese `initiator` para ese jugador (o para quien lo lanza). Sirve para provocar `busy` y `revoke` con un
  menú abierto, cuando no puedes escribir comandos. El resultado (concedida, busy, revoke, error) sale en la
  actionbar y en el chat del jugador.
- `/scriptevent warland_ui:test estado`: sesiones, propietarios, generación y lease restante.
- `/scriptevent warland_ui:diag`: informe del coordinador; su título lleva `WLUI-SONDA`, que dibuja la **sonda de
  rutas** encima (cada filtro del enrutador con SI/no, controles positivo y negativo). La demo también la lleva.
- Si quieres ver la sonda con tu interfaz, añade temporalmente `WLUI-SONDA` a su título.

## 10. Lista rápida

1. SDK copiada sin cambios. 2. `register` + `page` + `open` + `close`. 3. Diseño `namespace` en tu RP con
`_ui_defs`. 4. `npm run registrar` y `--escribir`. 5. `npm run router -- --explain`, con tus títulos, `--budget`.
6. `npm test`, `npm run package`. 7. En juego: tu menú, `abrir system` sobre tu menú (busy), `abrir player`
(revoke) y la sonda.
