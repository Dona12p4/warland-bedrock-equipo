# Warland UI 0.1.0 — evidencias

**Estado: NO DESPLEGADO.** Este paquete no se ha instalado en el servidor de pruebas ni en ningún cliente.
El renderizado solo se acredita con cliente real: todo lo marcado abajo como "en juego" está pendiente.

## Entrega

- Paquete: `paquetes/warland_ui_0.1.0.mcaddon` (+ `.sha256`), inmutable. `*.mcaddon` está en `.gitignore`: el binario no se versiona; su hash se registra aquí.
- Hash del `.mcaddon` definitivo: `d6d909ddb0adf0808c2cc9f52ec7915751ebdc78196d089bd79132579d7e541c` (`paquetes/warland_ui_0.1.0.mcaddon`, 32 008 bytes, generado el 15/12/2026 16:45 tras la revisión final, commit b8f393e; no desplegado).
- Prueba de empaquetado (fuera del árbol, ya borrada): SHA-256 `5fdf39ba5a50eb20a2950973542b7c5edff90d267b019d826556337b3a3459bd`, idéntico en dos ejecuciones (idempotencia); contiene `warland_ui_BP_0.1.0.mcpack` y `warland_ui_RP_0.1.0.mcpack`. Este hash cambia si cambia cualquier archivo de `addon/` por correcciones posteriores.

## Cómo se genera

```
cd warland_ui
export WARLAND_EXTERNAL_ROOT=/var/home/TheDarkness6859/Documentos/warland_3   # (= DEFAULT_EXTERNAL_ROOT de tools/router/cli.mjs: /home/... es el mismo directorio) raíz con experiencias/, venue/ y servidor_pruebas_bedrock/ (solo lectura)
npm run typecheck
npm run build        # tsc + generador JSON UI + enrutador (--check) + verify (escribe release_manifest.json)
npm test             # 366 pruebas Node
npm run test:package # pruebas de tools/package.py (unittest)
npm run drift        # compara server_form.json fuente vs pack instalado de los consumidores inline (Experiencias, Venue)
npm run package      # compila, comprueba JSON UI, verifica, deriva, prueba y escribe paquetes/warland_ui_0.1.0.mcaddon
```

`WARLAND_EXTERNAL_ROOT` (o `--external-root`) resuelve los RP externos que el enrutador lee (rutas `rpPath` relativas de `registro/consumidores.json`); nunca se escriben. `release_manifest.json` es generado e ignorado por git. `python tools/package.py --out <dir>` empaqueta a otro directorio (pruebas).

Un nombre de paquete existente con contenido distinto se rechaza ("No se sobrescribe una entrega inmutable"); para cambiar el contenido hay que subir la versión.

## Resultados de verificación (a 2026-12-15)

| Comando | Resultado |
|---|---|
| `npm run typecheck` | sin errores |
| `npm run build` (con `WARLAND_EXTERNAL_ROOT`) | correcto; `server_form.json` y diagnóstico "al día" |
| `npm test` | 366 pasan, 0 fallan (incluye la prueba de equivalencia con el puente 1.0.3 instalado) |
| `npm run test:package` | 7 pasan |
| `npm run drift` | correcto (ver hashes abajo) |

## Deriva fuente vs instalado (rutas inline)

`tools/drift.mjs` (parte de `npm run package`, antes del empaquetado) compara el SHA-256 de `ui/server_form.json` de la fuente del repo con el pack instalado en `servidor_pruebas_bedrock/resource_packs/<pack>` y falla si difieren, nombrando consumidor y ambos hashes. Mapa explícito en `INSTALLED_PACKS` (Experiencias → `warland_experiencias`, Venue → `warland_venue`); Cajero ya apunta al pack instalado. Hashes coincidentes a 2026-12-15:

| Consumidor | Fuente = instalado (SHA-256) |
|---|---|
| exp (`experiencias/addon/RP` = `warland_experiencias`) | `d4a8b08236407d96db15df6d788042a8bacf15df7cb06169124bd898599eb419` |
| venue (`venue/addon/resource_packs` = `warland_venue`) | `1f78714edff789fdcb079cbc68a1063e53e1f153bd9ffc095159ffbcbba1722c` |

## Fixtures refrescadas (copia de solo lectura de los packs instalados, 2026-12-15)

Origen: `servidor_pruebas_bedrock/resource_packs/`.

| Fixture | Versión del pack | SHA-256 |
|---|---|---|
| `tests/fixtures/puente_1_0_3/server_form.json` (`warland_puente_ui`) | 1.0.3 | `36d2f47ffd98a11abe4dfb67aa553fc32ec64a030ef0e49f3c96cac0bf1a0fcc` |
| `tests/fixtures/puente_1_0_3/manifest.json` | 1.0.3 | `b63e454ee6ae75e590d2de1825ccd3838479fe6e60f7d1286cb91161cd118c60` |
| `tests/fixtures/rps/experiencias/ui/server_form.json` (`warland_experiencias`) | 0.13.5 | `d4a8b08236407d96db15df6d788042a8bacf15df7cb06169124bd898599eb419` |
| `tests/fixtures/rps/venue/ui/server_form.json` (`warland_venue`) | 0.1.186 (sin cambios) | `1f78714edff789fdcb079cbc68a1063e53e1f153bd9ffc095159ffbcbba1722c` |
| `tests/fixtures/rps/cajero/ui/warland_book.json` (`WARLAND_Cajero_RP`) | 1.2.16 (sin cambios) | `f304bca8940b415ed213a05d5a8db260e71e2e113c4bc4a02f05ac989046c6f6` |

Antes la fixture del puente era 1.0.2 (carpeta `puente_1_0_2`, renombrada); se regeneró el enrutador (`npm run router:fixtures`: salida sin cambios) y la cabecera de `tests/equivalence.test.js` fija 1.0.3.

## Orden de packs e instalación

- **Orden de carga**: Warland UI RP va **PRIMERO** (índice 0) en `world_resource_packs.json`, antes de Cajero, Venue y Experiencias, porque es el único dueño de `server_form.main_screen_content`. La entrada del puente (`04af48db-cfb4-46fc-9c1d-88cde968b995`) se **elimina** de `world_resource_packs.json`: el puente 1.0.x y Warland UI no deben estar activos a la vez (Warland UI no hereda su UUID). Mantener listo el puente 1.0.3 para revertir.
- **Orden recomendado de comprobación en juego**: (1) confirmar que los literales `[WLUI1|` se interpretan (Cajero debe seguir abriendo); (2) Cajero; (3) formularios vanilla; (4) cuaderno de pesca; (5) Venue; (6) por último el diagnóstico (`/scriptevent warland_ui:diag`).
- **Instalación**: solo cuando el usuario diga **"actualiza"**. Este paquete no se ha instalado ni se instalará por iniciativa propia; la rama no toca el servidor de pruebas.

## Límites conocidos

- Los formularios no admiten modelos 3D; solo texturas e interfaz plana.
- Cajero y los formularios vanilla se **enrutan** (rutas heredadas / respaldo) pero **no se arbitran**: no tienen lease en el coordinador.
- La SDK y el coordinador son para menús de addons que usan la SDK; los menús heredados siguen su ruta de siempre.

## Lista de verificación en juego (marcada parcialmente con la prueba de 0.1.4; el resto sigue sin probar)

### Carga y orden
- [x] Orden de packs: Warland UI en índice 0, antes de Cajero/Venue/Experiencias; entrada del puente `04af48db-…` retirada. (verificado en 0.1.4)
- [x] Carga en BDS sin errores de UI ni de scripts (log del servidor limpio). (verificado en 0.1.4: carga y funciona; log no revisado en detalle)
- [x] Bedrock interpreta los literales `[WLUI1|…]` en los bindings (la ruta por marca se activa). (verificado en 0.1.4)

### Compatibilidad con los menús existentes (sin pantallas grises)
- [x] Experiencias: el cuaderno de pesca abre y renderiza su propia UI, con Warland UI cargado. (verificado en 0.1.4)
- [ ] Venue: Agenda, Bestiario y Maestría abren y renderizan igual que con el puente 1.0.x.
- [x] Cajero: el libro principal `WARLAND |` y sus formularios personalizados (custom_form) abren y renderizan. (verificado en 0.1.4)
- [x] Formularios vanilla (ActionForm/ModalForm genéricos, p. ej. de otros addons) siguen renderizando. (verificado en 0.1.4: inventario creativo)

### Coordinador y SDK
- [ ] Mapeo de `UserBusy`: 3 intentos separados por 5 ticks; si fallan se libera la sesión y se avisa.
- [ ] Limpieza en `playerLeave`: se libera el lease del jugador que se desconecta.
- [ ] Revoke cuando una apertura iniciada por el jugador reemplaza el menú de otro addon.
- [ ] Una apertura `initiator:"system"` se rechaza con `busy` si hay un menú abierto.
- [ ] Lease de lectura larga (> 60 s con el cuaderno abierto) no caduca (keepalive cada 20 s).
- [ ] Coordinador ausente: la SDK abre en modo degradado y avisa una sola vez.

### Diagnóstico
- [ ] `/scriptevent warland_ui:diag` abre el formulario de diagnóstico.
- [ ] Cambio de pestaña, refrescar y cierre (X = botón 24) funcionan.

### Generador de piezas JSON UI (renderizado)
- [ ] `scroll_view` nativo: arrastre sin botones de pista/táctiles; escala de `scrollbar_box` con FILL.
- [ ] Filas más allá de los botones enviados renderizan sus skins.
- [ ] Animaciones (anims) de ejemplo, solo cuando se referencian por `anim`.
- [ ] Botones silenciosos (sin sonido).
- [ ] Fábricas con entradas de altura 0; `#form_button_contents` frente a `#form_button_length`.
- [ ] Maquetación con paneles de hueco (gap-panel).
- [ ] `flip_book` (uv) recorre los fotogramas.
- [ ] Capas de relleno de la barra de progreso.
- [ ] Pestañas: paneles de pestañas distintos con el mismo `collection_index` no se pisan al renderizar (solo uno visible a la vez); piezas excluidas por bandera de título distinta con índices compartidos tampoco.
- [ ] Clics sobre botones sin área de impacto (hit area).
- [ ] Entradas `referenceText` de 0 px no se desbordan sin recorte dentro de `scroll_view`.
- [ ] `shopGrid` con menos ofertas que `count` (el botón de ítem sin portadora).
- [ ] `illustratedCells` / `recipeDiagram` con entradas de altura 0 frente a la referencia (1).

### Prueba de estrés (recomendada por Codex)
- [ ] Dos jugadores abren interfaces distintas a la vez.
- [ ] 20 alternancias entre cuaderno, bestiario, Cajero y vanilla.
- [ ] Cierre con X sin menú debajo (solo en menús marcados).
- [ ] Desconexión con menú abierto.
- [ ] Cambio de dimensión con menú abierto.
- [ ] Pulsaciones rápidas.
- [ ] Mensajes duplicados (scriptevents repetidos).
- [ ] Reinicio del servidor con menús abiertos.
- [ ] PC y móvil (pantalla táctil).
