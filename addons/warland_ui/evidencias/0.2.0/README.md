# Warland UI 0.2.0: evidencias ("banco de pruebas y presupuesto")

**Estado: empaquetado, sin instalar. Falta la prueba en juego (checklist abajo, unos 10 minutos).**
El paquete 0.1.7 sigue intacto en `paquetes/` para volver atrás.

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
   título vinculado antes en el mismo control): **54** en total, **cuaderno 32** y **Venue (agenda/bestiario/
   maestría) 22**. Los que leen otra propiedad no cambian. No se tocan los packs de los consumidores.
5. **CLI del enrutador**: `npm run router -- --budget` y `npm run router -- --explain "<título>"`.
6. **Guía para creadores**: `docs/GUIA_CREADORES.md`.
7. **Experimento de rejilla perezosa**, solo dentro de la sonda (ver abajo).

## Presupuesto actual (`npm run router -- --budget`, packs reales)

| ruta | controles | bindings sin condición | animaciones | texturas (resueltas) | MB est. | >1024 px |
|---|---:|---:|---:|---|---:|---:|
| exp_journal (cuaderno) | 198 | 174 | 11 | 43 (43) | 14.8 | 0 |
| venue_agenda | 27 | 25 | 7 | 22 (22) | 16.1 | 0 |
| warland_ui_demo | 7 | 1 | 0 | 1 (1) | 0.0 | 0 |
| cajero (respaldo: libro WARLAND + long_form vanilla) | 945 | 803 | 160 | 101 (94) | 69.4 | 17 |
| warland_ui_sonda (no es ruta) | 52 | 0 | 0 | 0 | 0.0 | 0 |
| **total, creado en cada long_form** | **1229** | **1003** | **178** | | **100.3** | |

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
- `sonda 0.2.0`: siempre (si el panel se ve).
- `control +: visible (OK)`: **debe verse** (visible si el título contiene `WLUI-SONDA`).
- `ERROR control - visible`: **NO debe verse** (visible solo si el título contiene `WLUI-NUNCA-PRESENTE`, que
  nunca está). Si se ve, ninguna etiqueta de la sonda es fiable: los bindings no se aplican.
- `T-diag = T` y `T-demo = T`: la igualdad cruda que usan los filtros, `((#title_text - '<marca>') = #title_text)`
  (verdadera si el título NO lleva esa marca). Con el diagnóstico: `T-diag no`, `T-demo SI`. Con la demo: al revés.
  Si la demo sale en pantalla pero `T-demo` dice `SI`, la igualdad en `#visible` no se comporta como el modelo.
- Rejillas (`CREADA` o nada a la derecha de cada nombre):
  | fila | `#maximum_grid_items` | esperado si funciona |
  |---|---|---|
  | G base (sin binding) | sin binding | CREADA (comprueba que la rejilla y su celda se dibujan) |
  | G bool 1 | `(not ((#title_text - 'WLUI-SONDA') = #title_text))` (booleano verdadero) | CREADA |
  | G bool 0 | igual con `WLUI-NUNCA-PRESENTE` (falso) | nada |
  | G bool*1 = 1 | `(<bool verdadero> * 1)` | CREADA |
  | G bool*1 = 0 | `(<bool falso> * 1)` | nada |
- Abajo, `R: …`: el título menos las marcas de diagnóstico y demo (la resta en `#text`). Con el diagnóstico:
  `R: WLUI-SONDA Warland UI`; con la demo: `R: WLUI-SONDA Demo de Warland UI`.

### Experimento de rejilla perezosa

JSON UI no tiene una conversión explícita de booleano a número; no hay precedente vanilla de un `view` que escriba
`#maximum_grid_items` ni de aritmética en expresiones `view` (recuento sobre los 182 archivos de la UI vanilla
1.26.70.3). Variante segura implementada: dos formas a la vez (el booleano directo y `booleano * 1`), con un
control positivo y uno negativo para cada una y la rejilla base sin binding como referencia. Los bindings de las
rejillas usan `binding_condition: "visible"` (precedente vanilla: `ui_common` `container_grid`), así que la
expresión solo se evalúa con la sonda visible (títulos con `WLUI-SONDA`), no en los demás formularios. Las
rejillas existen en el árbol de todos los long_form (como cualquier control de la sonda) pero ocultas y sin
evaluar. Lectura: si `G bool 1`/`G bool*1 = 1` dicen CREADA y las de 0 no, un enrutador perezoso por título es
viable (siguiente paso: probar el tamaño 100 % de una plantilla dentro de la celda). Si G base no sale, la rejilla
en sí no sirve aquí. Si el cliente se cuelga al abrir el diagnóstico o la demo, desinstalar y volver a 0.1.7.

## Checklist en juego (≈10 min)

Preparación: instalar 0.2.0 (sustituye a 0.1.7) con Experiencias 0.13.7. Necesitas cheats/operador para
`/scriptevent`.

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
6. [ ] **Diagnóstico**: `/scriptevent warland_ui:diag` → long_form vanilla "Warland UI 0.2.0", consumidores
   `exp` y `warland_ui`; sonda con `cajero SI`, `T-diag no`, `T-demo SI`, R correcta; anotar las rejillas.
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
  árbol del enrutador (todas las rutas se crean en cada long_form: ~1229 controles, Cajero ~945 de ellos).
- Quitar el override después: `flatpak override --user --unset-env=MANGOHUD io.github.wyze3306.BedrockOnLinux`.

## Volver atrás

Desinstalar 0.2.0 e instalar `paquetes/warland_ui_0.1.7.mcaddon` (SHA-256 en su `.sha256`). Ningún consumidor
cambia entre ambas.

## Verificación (2026-12-15)

`npm test` (428 pasan: +34 respecto a 0.1.7, en `tests/v020_router.test.js`, `tests/v020_tools.test.js`,
`tests/bench.test.js` y la batería ampliada de `tests/generate.test.js` con títulos de la demo; se mantiene la
propiedad "exactamente una ruta" con los tres modelos de cliente), `npm run typecheck`, `npm run build`,
`npm run drift`, `npm run test:package` y `npm run package` con
`WARLAND_EXTERNAL_ROOT=/var/home/TheDarkness6859/Documentos/warland_3`.

## Entrega

- Paquete: `paquetes/warland_ui_0.2.0.mcaddon`
- SHA-256: `6215ef4674ba656ec3b5939fa7fc39f6760f041ee69ad578722ec1ab7cf9f09a`
- Los paquetes 0.1.0 a 0.1.7 quedan intactos.
