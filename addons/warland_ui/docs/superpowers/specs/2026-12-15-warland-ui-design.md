# Warland UI: diseño de una API común de formularios

Fecha: 2026-12-15 · Estado: propuesta aprobada en lo esencial (enfoque A), pendiente de plan de desarrollo · Versión inicial prevista: 0.1.0

Las marcas **[decisión del orquestador, corregible]** señalan puntos que el usuario no dictó y puede cambiar.

## 1. Intención y porqué

Hoy cada addon de Warland que quiere un menú propio redefine `ui/server_form.json` y compite por `server_form.main_screen_content`. Solo gana un pack, así que aparecen formularios grises, pantallas sin botones, menús de otro addon encima o debajo, y aperturas inconsistentes. Se parchea con un RP "puente" generado (`experiencias/integracion_servidor/puente_ui.py`) que enruta por texto del título, pero ese puente conoce de memoria a Cajero, Venue y Experiencias.

Lo que pide el usuario: que se acaben los choques de menú y tener herramientas para crear formularios relativamente complejos (el ejemplo es el cuaderno de Experiencias), pero con la libertad de que **cada UI sea distinta**, porque esa es la personalidad que el creador de cada addon quiere darle. La referencia mental es una API de modding de Java: una base común que no impone el aspecto.

Warland UI será un addon independiente (BP coordinador + RP enrutador + herramientas para los creadores) que hace dos cosas: (1) arbitra quién muestra qué y cuándo, y (2) da herramientas para construir páginas complejas, sin dictar el diseño.

## 2. Objetivos, no-objetivos y anti-objetivos

### Objetivos
- Un único dueño de `server_form.main_screen_content`; ningún otro pack lo redefine.
- Cada addon trae su propio diseño JSON UI, en su RP y bajo su namespace.
- Sesión por jugador: un solo menú de Warland activo, navegación con pila, cierre limpio.
- Librería TypeScript copiable en cada addon (páginas, pila, Volver/cerrar, reintentos por `UserBusy`).
- Generador JSON UI generalizado (a partir de `experiencias/addon/tools/libro_ui.py`) con bloques de construcción sin estilo impuesto.
- Añadir un addon nuevo = registrarlo y regenerar con un comando.

### No-objetivos
- No es un catálogo de plantillas ni de temas visuales.
- No crea pantallas JSON UI en tiempo de ejecución (Bedrock no lo permite).
- No guarda datos de los consumidores (peces, dinero, recompensas): eso sigue siendo de cada addon.
- No modifica Cajero (ver 5).

### Anti-objetivos (se considera fallo si ocurre)
- El menú de un addon muestra la interfaz de otro.
- Al cerrar un menú queda otro debajo (por ejemplo un menú principal tras cerrar el libro).
- Warland UI impone un estilo visual a un consumidor.
- Se rompen los packs del equipo (Cajero, otros) o un formulario vanilla/sin marca.
- Una pantalla en blanco o gris por plantilla ausente.
- Un mensaje entre addons entrega objetos, dinero o recompensas sin que el consumidor lo revalide.

## 3. Restricciones (Bedrock estable)

- Solo estable, sin experimentos. `@minecraft/server` 2.12.0, `@minecraft/server-ui` 2.0.0, motor mínimo `[1,26,70]`.
- Las pantallas JSON UI no se crean desde JS en ejecución: los diseños se empaquetan antes; la API distribuye diseños ya hechos.
- Los BP no comparten módulos JS: la librería se copia y versiona dentro de cada addon.
- Cada `ActionFormData.show()` es una interacción separada; puede verse una transición entre páginas.
- Hay que tratar `UserBusy` (Experiencias hoy: 3 intentos separados por 5 ticks, en `Collection.ts::showCollectionForm`) y `UserClosed`.
- Los eventos entre addons llevan solo datos serializables, sin callbacks.
- No hay soporte confirmado para entidades 3D personalizadas vivas dentro de formularios. **Límite abierto:** el usuario quiere peces 3D en el cuaderno; queda como investigación, no como promesa.
- El orden de carga de packs importa: el RP de Warland UI debe estar antes que los consumidores (hoy el puente es el índice 0 de `world_resource_packs.json`); se documenta y el instalador lo verifica.

## 4. Enfoques

| | Idea | Ventaja | Coste |
|---|---|---|---|
| **A (elegido)** | Warland UI es dueño del `server_form.json`; cada addon trae su diseño y lo identifica con una marca en el título; un generador construye el enrutador desde un registro | Libertad total de diseño; fin de los choques | Hay que regenerar el enrutador al añadir un consumidor |
| B (descartado) | Kit de plantillas fijas con temas | No requiere regenerar | Todos los menús se parecen; contradice la "personalidad" |
| C (descartado) | Solo convenciones, sin addon central | Nada que mantener | Los packs siguen pisándose el mismo archivo; los conflictos persisten |

Se elige A porque es la única que da a la vez fin de conflictos y diseño libre. El coste (regenerar) es de un comando y se puede verificar con tests.

## 5. Decisiones del orquestador (corregibles)

1. **Cajero no se toca.** Pertenece al equipo del jefe. Warland UI conserva su enrutado actual como "consumidor heredado": `long_form` sin marca → `@warland_book.route`, `custom_form` → `@warland_cash.dispatch`, comportamiento idéntico. Migrar Cajero sería una propuesta posterior al equipo.
2. **Formularios vanilla o sin marca de cualquier otro pack siguen funcionando** (ruta de respaldo segura; nunca pantalla en blanco o gris; si falta una plantilla se rechaza de forma segura).
3. **Orden de migración** en la sección 9.
4. **Ubicación y reglas de trabajo** como Venue (sección 10).
5. **Los mensajes entre addons nunca autorizan por sí solos** recompensas, objetos o dinero: el consumidor revalida.
6. **Alcance con formularios heredados y vanilla [decisión del orquestador, corregible].** Cajero (heredado) y los formularios vanilla o sin marca entran solo en el **enrutado** (se dibujan con su propia UI, nunca gris ni en blanco), **no en el arbitraje**: el coordinador no los rastrea ni los detecta. La garantía "no queda un menú debajo al cerrar" vale solo para consumidores marcados con WLUI.

## 6. Arquitectura

```
warland_ui/
  addon/
    behavior_packs/   BP coordinador (sesiones, mensajes)
    resource_packs/   RP enrutador: manifest + ui/server_form.json generado
    src/              TypeScript del coordinador
  sdk/                librería para consumidores (se copia a cada addon)
  tools/              generador del enrutador, generador JSON UI, verificador
  registro/           consumidores.json (registro estático)
  tests/
  evidencias/<v>/README.md
```

| Pieza | Responsabilidad |
|---|---|
| Registro | `consumidores.json`: por consumidor `addonId`, `interfaceId`s, namespace/control raíz de su diseño, versión de contrato y, opcional por interfaz, `legacyTitlePrefix` (y/o títulos completos heredados, p. ej. los de Maestría de Venue). Estático, se lee al generar. |
| Coordinador (BP) | Árbitro y gestor de bloqueos, no renderiza: concede una sesión (lease) por jugador, exclusión mutua, limpieza. |
| Enrutador (RP) | `server_form.json` único generado; elige el diseño por la marca del título; ruta heredada de Cajero; respaldo seguro. |
| Librería (SDK) | API TypeScript para consumidores. |
| Generador JSON UI | Bloques (libro, tarjeta, pestañas, interruptor, paginación, fila de acción, scroll) generalizados de `libro_ui.py`, sin estilo impuesto. |

Hoy el puente enruta por prefijos de idioma en `#title_text` (`'Cuaderno de pesca · '`, `'Agenda de Warland · '`, etc.) y pone un único filtro de visibilidad por vista en cada panel. Warland UI conserva esa técnica (restar el marcador al título y comparar) pero con una marca inequívoca.

### 6.1 Marca del título

Gramática: `[WLUI1|<addonId>|<interfaceId>]` al inicio del título.

- `WLUI1` = versión de la marca. `addonId` e `interfaceId`: `[a-z0-9_]{1,32}`, sin `|` ni corchetes.
- Independiente del idioma. El resto del título es libre (puede llevar los marcadores propios del consumidor, como hace hoy el cuaderno con `[arte]` o secciones).
- El enrutador compara solo la marca exacta `[WLUI1|exp|journal]`; no usa texto visible.
- Un título con marca desconocida o sin diseño registrado va a la ruta de respaldo segura (no a pantalla vacía).

### 6.2 Contrato de mensajes

Transporte: `system.sendScriptEvent("warland_ui:<tipo>", json)` y `system.afterEvents.scriptEventReceive`. JSON versionado y serializable.

| Mensaje | Dirección | Uso |
|---|---|---|
| `warland_ui:register` | consumidor → coordinador | Anuncia `addonId`, interfaces, versión de contrato; el coordinador responde con confirmación |
| `warland_ui:open` | consumidor → coordinador | Pide la concesión para `interfaceId` y un jugador, con `initiator:"player"` o `"system"`; la respuesta es concedida (con `sessionId`, `generation`) o rechazada (`reason`, p. ej. `busy`) |
| `warland_ui:navigate` | consumidor → coordinador | Informa de push/pop de página |
| `warland_ui:result` | consumidor → coordinador | Informa de la acción elegida o la cancelación (solo informativo) |
| `warland_ui:close` | consumidor → coordinador | Informa del cierre y libera la sesión |
| `warland_ui:revoke` | coordinador → consumidor | Quita la sesión al propietario anterior (ver 6.3); este no debe reabrir nada |

Campos comunes: `protocolVersion`, `addonId`, `interfaceId`, `pageId`, `playerId`, `requestId` (más `sessionId` y `generation` que asigna el coordinador). No viajan datos de presentación: las páginas se construyen en el BP del consumidor.

Reglas:
- `requestId` único por petición; un duplicado se ignora (idempotente) y devuelve el mismo resultado si ya se resolvió.
- `protocolVersion` mayor que la soportada → rechazo con motivo, nunca interpretación a medias.
- Un `result` solo informa de la elección. No concede nada. El consumidor revalida jugador, estado y permiso antes de actuar.
- **Quién llama a `show()` [decisión del orquestador, corregible].** Siempre el **consumidor**, mediante la librería incluida; es el único modo. Los datos de página se quedan en el BP del consumidor, así que no hay límite de tamaño de mensaje que gestionar. El coordinador solo concede y revoca; su vista de la sesión se basa en lo que la librería informa (`open`/`navigate`/`result`/`close`) y en la caducidad del lease.
- **Coordinador ausente [decisión del orquestador, corregible].** Si `register` no recibe respuesta en un plazo corto, la librería abre el formulario igualmente (modo degradado, sin exclusión mutua) y registra un aviso una sola vez: el jugador nunca queda bloqueado en su propio menú. El renderizado sigue funcionando porque el enrutador está en el RP.

### 6.3 Sesión: concesión (lease) y máquina de estados

Estado por jugador en el coordinador: `propietario` (addonId), `interfaceId`, `sessionId`, `generation`, `pila` informada por la librería.

```
libre --open (concedida)--> activa(pila=[p0])         (el consumidor hace show())
activa --navigate(push)--> activa(pila+[p])           (informado por la librería)
activa --Volver--> activa(pila-1)                     (si pila=[p0], Volver cierra)
activa --X / UserClosed / close--> libre              (cierra TODA la sesión)
activa --open de initiator:"player"--> activa(nuevo propietario)   + revoke al anterior
activa --open de initiator:"system"--> activa (sin cambios)        + rechazo reason:"busy"
activa --sin informe 60 s / playerLeave / recarga--> libre
```

- **Lease:** cada `show()` y cada informe renuevan el lease. Caduca si no hay informe en 60 s (configurable), al salir el jugador (`playerLeave`), en un cambio de dimensión si el consumidor así lo decide, y en la recarga del coordinador (se descartan todos los leases; el consumidor trata una `generation` vieja como cerrada). Un consumidor que se recarga a mitad de sesión simplemente pierde su lease.
- **Exclusión [decisión del orquestador, corregible]:** si el jugador ya tiene sesión de otro propietario, una apertura iniciada por el jugador (`initiator:"player"`, objeto o comando) **reemplaza** la sesión: el coordinador envía `warland_ui:revoke` al propietario anterior, que no debe reabrir nada (su formulario ya está cerrado en el cliente, porque el jugador solo pudo actuar sin formulario abierto). Una apertura del sistema (`initiator:"system"`, p. ej. avisos de evento) se **rechaza** con `reason:"busy"` y nunca se encola; el consumidor decide qué decirle al jugador (chat/actionbar). No hay cola.
- **Volver** desapila una página. **X** cierra toda la sesión y no reabre ningún menú detrás (para consumidores marcados; ver 5.6).
- **Generación:** cada concesión sube `generation`; un informe o resultado de `show()` con generación vieja se descarta (evita resultados tardíos tras reabrir o revocar).
- **Limpieza:** al reiniciar se parte de `libre`.
- Los reintentos por `UserBusy` (3 intentos, 5 ticks; si fallan, se libera la sesión y se avisa) y el respeto a `UserClosed` viven en la librería (generalización de `showCollectionForm`).

## 7. Cómo añade un creador un addon nuevo

1. Copia la librería `sdk/` a su addon (versión anotada en un archivo `VERSION`).
2. Escribe su diseño JSON UI en su RP bajo su propio namespace (por ejemplo `miaddon_menu`), con un panel raíz cuya visibilidad dependa de la marca (el generador de bloques ayuda, no obliga).
3. Añade su entrada a `registro/consumidores.json` (`addonId`, interfaces, control raíz).
4. Ejecuta el generador: `npm run router` (Node.js, ver 10; reconstruye el `server_form.json` único y verifica referencias, conflictos y que ningún otro RP redefina `main_screen_content`).
5. En su BP: `registerUI({addonId:'miaddon', interfaces:[...]})` y luego `openPage(player,'menu','portada',datos)`; la librería pone la marca `[WLUI1|miaddon|menu]` en el título.
6. Orden de packs: Warland UI antes que el consumidor; el instalador lo comprueba.

Ejemplo mínimo (ilustrativo, no es código del producto):

```ts
const ui = warlandUI('miaddon');
ui.page('menu','portada', (p, datos) => new ActionFormData().title(ui.title('menu','Mi menú')).button('Entrar'));
ui.onSelect('menu','portada', (p, i) => { /* revalidar antes de actuar */ });
ui.open(player,'menu','portada');
```

## 8. Enrutado y orden de packs

- Warland UI es el único RP con `ui/server_form.json`. El generador falla si detecta otro RP gestionado que lo redefina.
- Orden de carga: Warland UI primero (como el puente hoy, índice 0). Estado comprobado: Puente 1.0.1 (0), Cajero 1.2.16 (13), Venue 0.1.186 (19), Experiencias 0.13.3 (20) en el servidor de pruebas.
- Consumidores heredados (Cajero) se enrutan con las mismas expresiones de hoy; el generador las produce de forma equivalente.
- **Rutas dobles durante los hitos 1-4 [decisión del orquestador, corregible]:** para los consumidores con `legacyTitlePrefix` (o títulos heredados completos) el generador emite tanto las rutas por prefijo heredado como las rutas por marca `[WLUI1|…]`, con las de marca primero.
- Cualquier título sin marca WLUI y sin coincidencia heredada cae en la ruta vanilla/respaldo.

## 9. Migración por hitos

| Hito | Contenido | Criterio de hecho |
|---|---|---|
| 1 | Extraer el puente actual a Warland UI con enrutado **equivalente** para los 3 consumidores + formulario de diagnóstico | Se compara el `server_form.json` generado con la salida de `puente_ui.py` (1.0.1) para los 3 consumidores: equivalente = mismas rutas (condición de título y control destino) en el mismo orden relativo, sin exigir idéntico formato; Cajero/Venue/Cuaderno abren igual en BDS; el diagnóstico abre |
| 2 | Coordinador de sesiones + librería | Tests de la máquina de estados verdes; carga BDS sin errores |
| 3 | Menús de Venue (Agenda/Bestiario/Maestría; nuestros) | Marca WLUI en sus títulos, diseño propio sin cambios visibles; prueba en juego |
| 4 | Cuaderno de Experiencias, coordinado con Codex (su área); la ruta antigua queda de respaldo hasta validar | Prueba en juego de la sección 11 superada; Codex valida |
| 5 | Retirar las redefiniciones de `server_form.json` de los RP de Venue y Experiencias, y las rutas por prefijo heredado de los consumidores migrados (las rutas heredadas de Cajero se quedan) | Solo tras probar todos los consumidores; reversión documentada |

Cajero no entra en la migración (decisión 5.1).

## 10. Proyecto y reglas de trabajo

- **Generador en Node.js [decisión del orquestador, corregible]:** JS/TS plano en el mismo repositorio, probado con `node --test`, para usar una sola herramienta en todo el addon; es un port de la lógica de `puente_ui.py`. Comando: `npm run router`.
- Carpeta `~/Documentos/warland_3/warland_ui/`, misma estructura que Venue: TypeScript, `@minecraft/server` 2.12.0, `@minecraft/server-ui` 2.0.0, `tsc`, tests con `node --test`, scripts `typecheck`/`build`/`test`/`package` (empaquetado a `.mcaddon` inmutable con hashes, como `venue/addon/tools/package.py`).
- Versiones semánticas desde **0.1.0**; los paquetes publicados no se sobrescriben.
- Tests verdes antes de empaquetar; evidencias en `evidencias/<v>/README.md`.
- **No se despliega al servidor de pruebas hasta que el usuario diga "actualiza".**
- Tener en cuenta el instalador/reversión del puente (`instalar_puente.py`: respaldos, verificación del índice, rechazo de UUID duplicado) como base para el despliegue de Warland UI; el UUID del puente actual es `04af48db-cfb4-46fc-9c1d-88cde968b995` y Warland UI debe decidir si lo hereda (continuidad en `world_resource_packs.json`) o lo reemplaza con migración.

## 11. Estrategia de pruebas

- **Unitarias del generador:** salida determinista, referencias locales resueltas, un solo filtro de visibilidad por panel, marca única por interfaz, fallo ante consumidor duplicado, plantilla ausente o RP externo que redefina `server_form`.
- **Equivalencia:** el hito 1 compara el enrutado generado contra la salida actual de `puente_ui.py` (equivalente, no idéntico byte a byte; ver 9).
- **Máquina de estados:** apertura, push/pop, X cierra todo, duplicados de `requestId`, generación vieja, `UserBusy`, desconexión, cambio de dimensión, recarga.
- **Reutilizar** las pruebas existentes de Experiencias: `addon/tests/album_session.test.js`, `journal_ui.test.js`, `book_forms.test.js`, `integracion_servidor/test_puente_ui.py`, `test_instalar_puente.py` (la 0.13.3 pasó 1.160 generales, 28 del puente, 3 cargas BDS y 48 escenarios de instalación/reversión; no acredita el renderizado del cliente).
- **Carga BDS:** el servidor arranca con todos los packs y sin errores de UI.
- **Prueba en juego (la que recomendó Codex):** dos jugadores abren interfaces distintas a la vez; 20 alternancias entre cuaderno, bestiario, Cajero y un formulario vanilla; cierre con X, desconexión, cambio de dimensión, pulsaciones rápidas, mensajes duplicados y reinicio. El renderizado solo se acredita con el cliente real (PC y, si aplica, móvil).

## 12. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| El coordinador es punto único de fallo | Modo degradado de la librería (abre sin exclusión si el coordinador no responde) + leases con caducidad + ruta de respaldo en el enrutador; la ruta antigua del cuaderno se conserva hasta validar |
| Cambios de contrato rompen consumidores | `protocolVersion` y marca `WLUI1` versionadas; rechazo seguro con motivo |
| Plantilla ausente → pantalla en blanco | El generador verifica; el enrutador tiene respaldo; rechazo seguro |
| Copias de la librería divergentes | Versión anotada por addon; test que compara la copia con la fuente |
| Orden de packs incorrecto | Instalador verifica; documentado |
| Mensaje malicioso o duplicado | Idempotencia por `requestId`; el consumidor revalida; ningún mensaje concede nada |
| Transición visible entre páginas | Limitación de Bedrock; se documenta, no se promete evitar |
| Regenerar el enrutador se olvida | El verificador de `build`/`package` falla si el registro y el `server_form.json` no coinciden |

## 13. Qué queda al constructor

- Formato exacto de los mensajes de 6.2 (sin datos de página, que se quedan en el consumidor).
- Decidir si Warland UI hereda el UUID del puente o migra.
- Diseño interno de los bloques del generador (qué partes de `libro_ui.py` son genéricas).
- Nombre y forma del formulario de diagnóstico.
- Investigar peces 3D en formularios (límite abierto, sin promesa).
- Plan de desarrollo detallado por hito y coordinación con Codex para el hito 4.

## 14. Decisiones tomadas tras la revisión

Todas son **decisión del orquestador, corregible**.

1. `show()` lo llama siempre el consumidor (librería incluida); el coordinador es árbitro de leases (propietario, interfaz, `sessionId`, `generation`) que caducan a los 60 s sin informe, en `playerLeave` y en recarga del coordinador (6.2, 6.3).
2. Apertura con otra sesión activa: `initiator:"player"` reemplaza (con `warland_ui:revoke` al anterior); `initiator:"system"` se rechaza con `busy`; sin cola (6.3).
3. Cajero y formularios vanilla/sin marca: solo enrutado, no arbitraje; la garantía de "sin menú debajo" vale solo para consumidores marcados (5.6).
4. Hito 1: `legacyTitlePrefix` opcional en el registro; rutas heredadas y de marca (estas primero) durante los hitos 1-4; equivalencia con `puente_ui.py` definida en 9; el hito 5 retira las redefiniciones de Venue/Experiencias y las rutas heredadas de los migrados, no las de Cajero.
5. Generador en Node.js (`npm run router`), probado con `node --test`, port de `puente_ui.py` (10).
6. Coordinador ausente: la librería abre el formulario en modo degradado y avisa una vez (6.2).
