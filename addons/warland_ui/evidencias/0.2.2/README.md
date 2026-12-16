# Warland UI 0.2.2: el cuaderno de Experiencias pasa a diseño `namespace`

**Estado: paquete construido** contra el Experiencias real 0.13.11 (RP con `ui/_ui_defs.json` y
`ui/warland_experiencias_cuaderno.json`, sin `ui/server_form.json`). `npm run package` pasa.

- Paquete: `paquetes/warland_ui_0.2.2.mcaddon` (ignorado por git; `.sha256` al lado)
- SHA-256: `d6fbdbda64279051e507161dc24a14a84e418da6758ca3b4d1707037a854c551`
- Pruebas: `npm test` 528 pasan, 0 fallan; `test:package` 7 OK; verify y drift limpios.
- Presupuesto (`--budget`): 1318 controles totales (1101 sin condición, 179 animaciones, 100.9 MB est.) frente a 1213 en 0.2.1
  (1003 / 178 / 100.3). `exp_journal` 303 controles (ahora solo envoltorio + referencia al namespace; el diseño del cuaderno
  vive en el RP de Experiencias). La subida incluye la sonda (36) y la demo (7) más el enrutador.
- Comprobado: `exp/journal` es un único hijo del enrutador (filtro marca OR "Cuaderno de pesca · "), sin rutas `_heredado`,
  referencia `warland_experiencias_cuaderno.warland_experiencias_cuaderno`; el RP de Experiencias trae `_guia_acciones` y
  `_guia_barrido_0/1`; el RP empaquetado tiene 0 `grid` y 0 `scroll_view`; la resta de marca y `once` se conservan
  (Venue/agenda: 22 `once` añadidos en la copia inline; el cuaderno conserva los suyos en el RP de Experiencias).
- Orden de instalación: 1) Experiencias 0.13.11 (con el instalador de Codex), 2) Warland UI 0.2.2. Nunca 0.2.2 sola.

## Qué cambia

1. `registro/consumidores.json`: `exp/journal` pasa de `inline` a
   `{"kind": "namespace", "control": "warland_experiencias_cuaderno.warland_experiencias_cuaderno"}`; conserva
   `legacyTitlePrefixes: ["Cuaderno de pesca · "]`. El enrutador ya no copia los 28 controles del cuaderno: solo
   los referencia. Los cambios de diseño de Experiencias dejan de requerir regenerar Warland UI.
2. **Deriva ya no aplica a `exp`.** `npm run drift` solo vigila las entradas `inline` (hoy solo Venue).
3. **La generación falla en voz alta** si el RP del consumidor no trae `ui/<ns>.json`, el control, su registro en
   `ui/_ui_defs.json`, o si todavía define `ui/server_form.json`. Así 0.2.2 no se puede empaquetar contra un
   Experiencias antiguo (hoy: `error: exp: un consumidor namespace no puede definir ui/server_form.json`).
4. Una interfaz `namespace` con prefijo heredado es **un solo hijo** del enrutador con filtro `marca OR heredada`
   (antes eran dos hijos, `x` y `x_heredado`, que duplicaban todos sus controles). Medido: pasar el cuaderno a
   namespace con dos hijos habría subido el total de 1213 a 1618 controles; con un hijo vuelve a lo anterior.
5. `inline` queda **obsoleto**: el generador avisa por cada entrada inline con el comando de migración
   (`npm run extraer -- --addon <id> --interfaz <id> --out <dir>`). Herramienta nueva: `tools/extraer_diseno.mjs`.
6. Propuestas listas en `propuestas/exp_journal/` (cuaderno, la que se instala) y `propuestas/venue_agenda/`
   (Venue sigue `inline` hasta que Dark ordene migrarlo).
7. Versión 0.2.2 en `package.json`, manifiestos, `sdk/VERSION` y `Diagnostic.ts`.

## Orden de instalación (obligatorio)

1. **Primero, o a la vez:** el paquete de Experiencias que trae `ui/warland_experiencias_cuaderno.json`, lo registra
   en su `_ui_defs.json` y ya **no** trae `ui/server_form.json`.
2. **Después:** Warland UI 0.2.2.

Nunca 0.2.2 sola: el enrutador referenciaría un control que no existe y el cuaderno saldría en blanco. El Experiencias nuevo
con Warland UI 0.2.1 sí funciona (0.2.1 lleva su propia copia del cuaderno), por eso Experiencias puede ir antes.
Para construir 0.2.2: actualizar la fuente de Experiencias (el RP en `warland_3/experiencias/addon/RP`), `npm run build`
(regenera `server_form.json` y `release_manifest.json`) y `npm run package`.

## Estado de las fuentes en este commit

- `addon/resource_packs/ui/server_form.json` se generó con la fixture `tests/fixtures/rps/experiencias` (el archivo
  propuesto) para Experiencias y los RP reales para Venue y Cajero. La salida es idéntica a la que dará el RP real
  de Experiencias, porque para un `namespace` el enrutador solo escribe el envoltorio.
- `release_manifest.json` (ignorado por git) se regeneró a mano; `npm run build` lo rehará contra el RP real.
- `npm test` (443 pruebas) usa fixtures; `npm run typecheck` limpio.

- Corrección de la SDK (`sdk/runtime.ts`): un `open()` llamado en el mismo tick que `register()` salía antes del register diferido y el
  coordinador respondía `unknown_addon`; ahora el `open` espera en cola y sale justo después del register, en orden.
  Prueba nueva en `tests/sdk_runtime.test.js` (`npm test`: 513 pruebas).

## En juego (cuando se instale)

El cuaderno debe verse idéntico a 0.2.1 (portada, Guía de campo, muestrario, índice del acuario) con título heredado
y con título marcado: el diseño extraído conserva la resta de la marca en `#texture`/`#text` y `once`.

## Resultado en juego (2026-12-15, vídeo `test interfaces.mp4`)

PASA. Con Experiencias 0.13.11 y Warland UI 0.2.2 el cuaderno abre con su diseño propio en todas las páginas probadas (portada, Guía de campo, Capturas/Ejemplares, Mapa de aguas, Bitácora, Cebo, Marea rápida); navegación (Inicio, Siguiente, Anterior, Volver, Detalles, Ejemplares, X) y animaciones de apertura/cierre correctas; el cajero no se ve afectado.

Observación ajena a Warland UI: el recuadro de la «Lámina» de la Guía de campo sale vacío; lo corrige Codex en Experiencias.
