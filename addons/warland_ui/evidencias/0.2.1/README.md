# Warland UI 0.2.1: evidencias ("banco de pruebas y presupuesto")

**Estado: empaquetado, sin instalar. Falta la prueba en juego (checklist abajo, unos 10 minutos).**
Los paquetes 0.1.7 y 0.2.0 siguen intactos en `paquetes/` para volver atrás.

**Cambios sobre 0.2.0** (revisión del paquete 0.2.0): (1) se retiran del enrutador por defecto las 5 rejillas perezosas de la sonda (`grid` con `grid_item_template` sin colección: sin precedente vanilla y se instanciaban en TODA long_form); el código sigue en el generador tras `--probe-grid`, que `npm run router`/`package` no usan; (2) recuento de `once` fijado por test; (3) el banco limpia la expectativa de revoke también al vencer; (4) documentado que `/scriptevent` exige operador.

## Contenido

1. **Interfaz demo solo-marca.** Consumidor real con la SDK dentro del propio BP (`addonId` `warland_ui`,
   interfaz `demo`). Título `[WLUI1|warland_ui|demo]WLUI-SONDA Demo de Warland UI`: **sin prefijo heredado**.
   Diseño `namespace` propio, `ui/warland_ui_demo.json` (control `warland_ui_demo.demo`): un panel fijo de 220×112
   con 2 imágenes (textura `blanco` teñida) y 4 etiquetas (título sin la marca, ruta, cuerpo `#form_text`, pie); sin
   scroll_view, factories, rejillas ni animaciones. No dibuja botones: se cierra con Esc / atrás. El enrutador la
   envuelve en el hijo `warland_ui_demo` con el filtro solo de marca:
   `((not ((#title_text - '[WLUI1|warland_ui|demo]') = #title_text)) and ((#title_text - '[WLUI1|exp|journal]' - '[WLUI1|venue|agenda]') = #title_text))`.
2. **Sonda de rutas** (sustituye a la de literales A..F de 0.1.7). Sigue saliendo solo con `WLUI-SONDA` en el
   título; el diagnóstico conserva su título y sigue cayendo en el respaldo vanilla. Ver "Cómo leer la sonda".
3. **Banco de pruebas del coordinador**:
   `/scriptevent warland_ui:test abrir <player|system> <segundos 0-60> [jugador]` y `/scriptevent warland_ui:test estado`.
   Misma política de origen que `warland_ui:diag` (solo un jugador que ejecuta el comando). El banco abre la demo
   **con la SDK**, cuyos mensajes salen por `sendScriptEvent` (origen Server): las reglas de confianza del
   coordinador no cambian. Resultados en la actionbar **y** el chat del jugador objetivo:
   `concedida (sesión …, generación N)`, `revoke a exp/journal (generación N)`, `busy, exp/journal sigue abierto`,
   `error <motivo>` o `demo abierta SIN sesión del coordinador (modo degradado)`.
   Con revoke, la demo espera 10 ticks antes de mostrarse para que el `closeAllForms` que hace Experiencias al
   recibir el revoke no la cierre a ella.
4. **`binding_condition: "once"` en las copias inline** (bindings `view` que solo leen `#title_text`, con el
   título vinculado antes en el mismo control): **54** convertidos por `onceTitleBindings`: **cuaderno 32** y **Venue (agenda/bestiario/
   maestría) 22** (fijado por test). En el `server_form.json` final hay además un `once` por copia en su filtro de
   visibilidad (ya lo era desde 0.1.7): 33 en el cuaderno y 23 en Venue, 56 en total, más 52 del propio enrutador y
   la sonda (108 en el archivo). Una cuenta por diff contra 0.1.7 incluye esos filtros y los del enrutador. Los que
   leen otra propiedad no cambian. No se tocan los packs de los consumidores.
5. **CLI del enrutador**: `npm run router -- --budget` y `npm run router -- --explain "<título>"`.
6. **Guía para creadores**: `docs/GUIA_CREADORES.md`.
7. **Experimento de rejilla perezosa**: retenido, fuera del paquete (ver abajo).

## Presupuesto actual (`npm run router -- --budget`, packs reales)

| ruta | controles | bindings sin condición | animaciones | texturas (resueltas) | MB est. | >1024 px |
|---|---:|---:|---:|---|---:|---:|
| exp_journal (cuaderno) | 198 | 174 | 11 | 43 (43) | 14.8 | 0 |
| venue_agenda | 27 | 25 | 7 | 22 (22) | 16.1 | 0 |
| warland_ui_demo | 7 | 1 | 0 | 1 (1) | 0.0 | 0 |
| cajero (respaldo: libro WARLAND + long_form vanilla) | 945 | 803 | 160 | 101 (94) | 69.4 | 17 |
| warland_ui_sonda (no es ruta) | 36 | 0 | 0 | 0 | 0.0 | 0 |
| **total, creado en cada long_form** | **1213** | **1003** | **178** | | **100.3** | |

Estimación estática (un factory o rejilla cuenta su plantilla una vez; texturas elegidas por expresión no cuentan;
las animaciones de Cajero encadenadas o referenciadas por variable tampoco). Cajero es, con diferencia, el coste
dominante; su aviso usa texturas de hasta 2040×660.

## Cómo leer la sonda (arriba de la pantalla, dos columnas)

**Izquierda, "rutas"**: una fila por cada hijo del enrutador con su filtro **exacto** (`SI` en verde = el filtro
da verdadero; `no` en rojo = la negación literal `(not …)` da verdadero). En las rutas inline, dos filas más
(`rama marca`, `rama heredada`). En cada fila debe verse **uno y solo uno** de `SI`/`no`.
- Si en una fila se ven los dos: el cliente no aplicó esos bindings (el visible por defecto es verdadero).
- Con la demo: `warland_ui_demo SI` y todas las demás `no` (incluida `cajero`).
- Con `/scriptevent warland_ui:diag`: `cajero SI` y todas las demás `no`.

**Derecha**:
- `sonda 0.2.1`: siempre (si el panel se ve).
- `control +: visible (OK)`: **debe verse** (visible si el título contiene `WLUI-SONDA`).
- `ERROR control - visible`: **NO debe verse** (visible solo si el título contiene `WLUI-NUNCA-PRESENTE`, que
  nunca está). Si se ve, ninguna etiqueta de la sonda es fiable: los bindings no se aplican.
- `T-diag = T` y `T-demo = T`: la igualdad cruda que usan los filtros, `((#title_text - '<marca>') = #title_text)`
  (verdadera si el título NO lleva esa marca). Con el diagnóstico: `T-diag no`, `T-demo SI`. Con la demo: al revés.
  Si la demo sale en pantalla pero `T-demo` dice `SI`, la igualdad en `#visible` no se comporta como el modelo.
- Abajo, `R: …`: el título menos las marcas de diagnóstico y demo (la resta en `#text`). Con el diagnóstico:
  `R: WLUI-SONDA Warland UI`; con la demo: `R: WLUI-SONDA Demo de Warland UI`.

### Experimento de rejilla perezosa: retenido

No forma parte de 0.2.1. Las 5 rejillas (`warland_ui_sonda g_base..g_m0`, plantilla `warland_ui_sonda_celda`)
no tienen precedente vanilla (todo `grid_item_template` vanilla usa `collection_name`/rescaling) y, aunque el panel
estuviera oculto, se instanciaban en cada long_form: riesgo de fallo global sin prueba en cliente. El código queda
en `tools/router/generate.mjs` (`PROBE_GRIDS`) detrás de `node tools/router/cli.mjs --probe-grid`, solo para un
paquete de prueba aparte; `npm run router`, `build` y `package` nunca lo usan, y los tests exigen que la salida
por defecto no tenga ningún `grid`, `grid_item_template` ni `warland_ui_sonda_celda`.

## Checklist en juego (≈10 min)

Preparación: instalar 0.2.1 (sustituye a 0.2.0) con Experiencias 0.13.7. Necesitas cheats/operador: `/scriptevent` lo exige.
Por diseño, un operador puede abrir (y provocar el revoke de) el menú de otro jugador con el argumento `[jugador]`.

1. [ ] **Demo, ruta solo-marca**: `/scriptevent warland_ui:test abrir player 0`. Esperado: actionbar/chat
   `concedida (sesión …, generación N)`; en el centro el panel oscuro "Demo de Warland UI" con
   `Ruta solo-marca: [WLUI1|warland_ui|demo]`; arriba la sonda con `warland_ui_demo SI`, el resto `no`, sin el
   control negativo. **Foto de la pantalla completa.** Esc cierra.
   Si aparece el long_form vanilla con el título crudo: la ruta solo-marca **no** funciona (foto de la sonda).
2. [ ] **Estado**: `/scriptevent warland_ui:test estado` → `registrados: exp[journal] warland_ui[demo]` (orden
   según el arranque) y `sin sesiones activas`. Si dice `modo degradado` en el paso 1, el coordinador no recibe
   los eventos de su propio BP: anotarlo.
3. [ ] **busy**: `/scriptevent warland_ui:test abrir system 5` y, en esos 5 s, abrir el cuaderno de pesca.
   Esperado: al vencer, chat `busy, exp/journal sigue abierto; la demo no se abre` y el cuaderno sigue abierto
   (la actionbar puede no verse con el libro delante; el chat sí queda).
4. [ ] **revoke**: `/scriptevent warland_ui:test abrir player 5` y abrir el cuaderno. Esperado: el cuaderno se
   cierra, chat `revoke a exp/journal (generación …)` y `concedida …`, y aparece la demo. Después
   `…:test estado` → tú: `warland_ui/demo`.
5. [ ] **Dos jugadores** (si hay otro, B): B abre su cuaderno. A (sin menú) lanza
   `/scriptevent warland_ui:test abrir system 5 <B>` → B: `busy`, su cuaderno sigue. Luego A lanza
   `…:test abrir player 10 <B>` y, antes de que venza, A abre **su** cuaderno → B recibe revoke y la demo; el
   cuaderno de A sigue abierto (las sesiones son por jugador). Al cerrar, `…:test estado` lista las sesiones vivas.
6. [ ] **Diagnóstico**: `/scriptevent warland_ui:diag` → long_form vanilla "Warland UI 0.2.1", consumidores
   `exp` y `warland_ui`; sonda con `cajero SI`, `T-diag no`, `T-demo SI`, R correcta.
7. [ ] **Regresión** (comprueba también el `once` en las copias): cuaderno (portada, Capturas, Ejemplares con la
   ilustración del pez, ficha, Controles, Mapa, cebo: cabecera e imagen correctas en cada página),
   Bestiario/Agenda/Maestría de Venue (pasar páginas adelante y atrás), bastón del personal (libro WARLAND) y
   Cajero ATM. Ninguno muestra la sonda.

## MangoHud: tirón de shaders frente a coste del enrutador

El cliente corre con Proton + vkd3d-proton y en `minecraft.log` aparecen compilaciones de pipelines
(`Pipeline cache marked dirty …`). Para separar causas, con el lanzador de Bedrock On Linux (flatpak, capa
`org.freedesktop.Platform.VulkanLayer.MangoHud` instalada):

```
flatpak override --user --env=MANGOHUD=1 \
  --env=MANGOHUD_CONFIG=autostart_log=1,log_duration=0,output_folder=/home/$USER/.var/app/io.github.wyze3306.BedrockOnLinux/mangohud \
  io.github.wyze3306.BedrockOnLinux
```

(o activar el registro con Shift izq.+F2). Abrir 10 veces seguidas cada uno: Cajero ATM (custom_form, no pasa
por el enrutador), libro del bastón, cuaderno, bestiario, demo. Lectura del CSV (`frametime`):
- **Pico solo la primera apertura de cada menú en la sesión** y luego no: compilación de shaders/PSO (vkd3d); no
  lo arregla Warland UI.
- **Pico en cada apertura de cualquier long_form** (también la demo, que es mínima) y **no** en el ATM: coste del
  árbol del enrutador (todas las rutas se crean en cada long_form: ~1213 controles, Cajero ~945 de ellos).
- Quitar el override después: `flatpak override --user --unset-env=MANGOHUD io.github.wyze3306.BedrockOnLinux`.

## Volver atrás

Desinstalar 0.2.1 e instalar `paquetes/warland_ui_0.2.0.mcaddon` (o `warland_ui_0.1.7.mcaddon`) (SHA-256 en su `.sha256`). Ningún consumidor
cambia entre ambas.

## Verificación (2026-12-15)

`npm test` (431 pasan: +37 respecto a 0.1.7, en `tests/v020_router.test.js`, `tests/v020_tools.test.js`,
`tests/bench.test.js` y la batería ampliada de `tests/generate.test.js` con títulos de la demo; se mantiene la
propiedad "exactamente una ruta" con los tres modelos de cliente), `npm run typecheck`, `npm run build`,
`npm run drift`, `npm run test:package` y `npm run package` con
`WARLAND_EXTERNAL_ROOT=/var/home/TheDarkness6859/Documentos/warland_3`.

## Entrega

- Paquete: `paquetes/warland_ui_0.2.1.mcaddon`
- SHA-256: `c34b12d82a4a52690f15392bb6e79f13ff69894e1eb696eba58b8fa314c357ab`
- `grep -c '"grid"'` sobre el `server_form.json` del RP empaquetado: 0.
- Los paquetes 0.1.0 a 0.2.0 quedan intactos.

## Resultado en juego (2026-12-15 ~19:44, PC, vídeo «Test interfaces»)

**Pasa:**
- `abrir player 0`: la demo (título solo con marca `[WLUI1|warland_ui|demo]`, sin prefijo heredado) abre su diseño → **el enrutado solo-marca funciona en el cliente**.
- `abrir system 5` + cuaderno: «busy, exp/journal sigue abierto; la demo no se abre»; el cuaderno sigue abierto.
- `abrir player 5` + cuaderno: «revoke a exp/journal (generación 3)», el cuaderno se cierra limpio y abre la demo.
- `estado`: registrados exp[journal] y warland_ui[demo]; sin sesiones activas al final. Sesiones «concedida», sin modo degradado (el BP recibe sus propios scriptevents).
- Sonda: control + visible, control − oculto. `T-diag = T` → SI y `T-demo = T` → no, correctos: **la igualdad con la marca completa funciona en contexto `#visible`**. Queda descartada la hipótesis de que la marca falla en los filtros como causa del fallo de 0.1.6, que sigue sin explicar.
- Regresión: cuaderno, Bestiario, libro del bastón y cajero OK.

**Anomalía de la sonda (sin impacto funcional):** según el código, cada fila debería mostrar exactamente un SI o un no. En juego:
- exp_journal (fila de ruta), exp «rama heredada» y las tres filas de venue_agenda no muestran nada;
- warland_ui_demo muestra SI y no a la vez;
- exp «rama marca» y cajero muestran «no», que es lo correcto.

Posibles causas: solape o recorte de filas de 9 px en un panel de 240×80, o evaluación de bindings sin condición. Para una próxima sonda: más separación entre filas, panel más alto y una fila por expresión con texto distinto.
