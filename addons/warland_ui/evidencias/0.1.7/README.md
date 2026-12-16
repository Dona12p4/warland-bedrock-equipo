# Warland UI 0.1.7: evidencias

**Estado: empaquetado, sin instalar. Falta la prueba en juego (sonda y checklist abajo).** Incluye 0.1.5 y 0.1.6.

## Fallo observado (0.1.6 + Experiencias 0.13.7 migrado al SDK)

El cuaderno de Experiencias, con título `[WLUI1|exp|journal]Cuaderno de pesca · …[marcadores internos]`
(`makeTitle` = marca + texto, `JournalSession.title`), se vio como un long_form VANILLA con el título crudo a la vista.
Bestiario/Agenda de Venue (títulos heredados, sin marca) y el libro del personal de Cajero se ven bien, todos con
`binding_condition: "once"`, así que "once" no es la causa.

Filtro de la ruta del cuaderno en 0.1.6:

```
((not ((#title_text - '[WLUI1|exp|journal]') = #title_text)) or ((not ((#title_text - 'Cuaderno de pesca · ') = #title_text)) and ((#title_text - '[WLUI1|') = #title_text)))
```

Ver el long_form vanilla significa que se hizo visible el envoltorio de Cajero (su `route` muestra
`@server_form.long_form` para títulos que no son de WARLAND) y no la ruta del cuaderno.

## Hipótesis (sin demostrar)

En el cliente real la resta del literal completo `'[WLUI1|exp|journal]'` NO casa, mientras que la guarda `'[WLUI1|'`
SÍ casa: la rama de marca da falso y la heredada queda bloqueada por la guarda, así que solo queda el respaldo. O bien
la evaluación del cliente difiere de nuestro modelo (`tools/router/condition.mjs`). Cajero usa `'WARLAND | '` con `|`
y funciona, así que `|` solo no parece el problema; los corchetes son sospechosos. La sonda de abajo lo decide.

## Arreglo de enrutado (independiente de la causa)

Ruta inline con prefijos heredados: `marca_propia OR (heredado AND ninguna marca registrada de OTRA interfaz)`. Se
quita la guarda genérica "sin `'[WLUI1|'`". Filtro nuevo del cuaderno:

```
((not ((#title_text - '[WLUI1|exp|journal]') = #title_text)) or ((not ((#title_text - 'Cuaderno de pesca · ') = #title_text)) and ((#title_text - '[WLUI1|venue|agenda]') = #title_text)))
```

- Funciona tanto si el cliente casa las marcas como si no: un título marcado que además lleva su prefijo heredado entra
  por la rama heredada.
- Rutas namespace con prefijo: su ruta heredada excluye todas las marcas registradas (también la propia, que es otro hijo).
- Respaldo de Cajero: complemento exacto de la unión = sin marcas registradas y sin prefijos heredados:
  `((#title_text - '[WLUI1|exp|journal]' - '[WLUI1|venue|agenda]' - 'Cuaderno de pesca · ' - 'Agenda de Warland · ' - 'Bestiario de Warland · ' - 'Maestría de Warland · ') = #title_text)`.
- Cambio de semántica: marca desconocida + prefijo heredado va ahora a la interfaz del prefijo; marca desconocida
  sin prefijo sigue yendo a Cajero.

Límite: si el cliente no casa la marca completa, la resta de 0.1.6 en los bindings de contenido
(`(#title_text - '[WLUI1|exp|journal]')` en `#texture`/`#text`) tampoco la quitará, y el cuaderno podría verse con la
marca delante del texto o sin texturas. La etiqueta R de la sonda lo dice.

## Sonda en juego

Panel `warland_ui_sonda`, último hijo de `warland_ui_router`: solo etiquetas, tamaño fijo 240×80, arriba al centro,
capa 100; sin scroll_view, factories, imágenes ni animaciones. Se ve solo si el título contiene el texto sin símbolos
`WLUI-SONDA`. El diagnóstico del BP usa ahora el título `[WLUI1|warland_ui|diagnostic]WLUI-SONDA Warland UI` (mismo
cuerpo). Esa marca no está registrada como ruta ni lleva prefijo heredado, así que el formulario sigue en el respaldo
vanilla y se puede cerrar con normalidad; la sonda se superpone arriba.

Etiquetas (cada una visible si el título contiene su literal):

| Etiqueta | Texto | Literal probado |
|---|---|---|
| control | `sonda` | siempre (si el panel se ve) |
| A | `A: marca completa` | `[WLUI1|warland_ui|diagnostic]` |
| B | `B: [WLUI1|` | `[WLUI1|` |
| C | `C: sin corchetes` | `WLUI1|warland_ui|diagnostic` |
| D | `D: warland_ui|diagnostic]` | `warland_ui|diagnostic]` |
| E | `E: |diagnostic` | `|diagnostic` |
| F | `F: WLUI1 (sin simbolos)` | `WLUI1` |
| R | `R: ` + título menos la marca completa | prueba la resta usada en los bindings de contenido |

Instrucciones: instalar 0.1.7, ejecutar `/scriptevent warland_ui:diag` y fotografiar la parte superior de la pantalla
(o anotar qué etiquetas A..F aparecen y el texto de R).

Lectura esperada:
- Modelo correcto (`condition.mjs`): se ven `sonda`, A, B, C, D, E, F, y R = `R: WLUI-SONDA Warland UI`.
- No aparece ni `sonda`: el panel no se dibuja (el cliente no evalúa ni `WLUI-SONDA`) o el formulario no pasa por el
  enrutador; avisar.
- A no aparece pero B sí: confirma la hipótesis (la marca completa no casa). Lo que digan C/D/E indica qué carácter
  rompe el literal (`]` si falla D y no C; `[` si falla B; `|` si fallan C/E y F no).
- R muestra todavía `[WLUI1|warland_ui|diagnostic]`: la resta de la marca tampoco funciona en los bindings de contenido.

## Verificación (2026-12-15)

`tests/generate.test.js` (0.1.7): batería ampliada (marcado + heredado → su interfaz; heredado solo; marca de otra
interfaz + heredado → la marcada; marca desconocida → Cajero; vanilla → Cajero); propiedad "exactamente una ruta"
sobre la batería con tres modelos de cliente (todo casa / las marcas completas no casan / nada con corchetes casa);
respaldo = complemento exacto de la unión; filtro exacto del cuaderno; título del diagnóstico → Cajero con el registro
real; forma y condiciones de la sonda. `npm test` (394 pasan), `typecheck`, `build`, `drift`, `test:package`,
`npm run package` con `WARLAND_EXTERNAL_ROOT=/var/home/TheDarkness6859/Documentos/warland_3`.

## Entrega

- Paquete: `paquetes/warland_ui_0.1.7.mcaddon`
- SHA-256: `7f7927dc0b0fe5eac738fd8f388859871a623119e942b7b42caa8795e6f669bf`
- Los paquetes 0.1.0 a 0.1.6 quedan intactos.

## Checklist en juego

- [ ] `/scriptevent warland_ui:diag`: formulario vanilla "Warland UI 0.1.7" usable; foto de la sonda (A..F, R).
- [ ] Cuaderno de pesca con Experiencias 0.13.7 (títulos marcados): abre el cuaderno, no el long_form vanilla.
- [ ] Bestiario/Agenda/Maestría de Venue: sin cambios.
- [ ] Bastón del personal (libro WARLAND) y Cajero ATM: sin cambios.

## Resultado en juego (2026-12-15 ~18:53, PC, vídeo «Test interfaces» + captura del usuario)

**Pasa.** Con Warland UI 0.1.7 y Experiencias 0.13.7 (cuaderno migrado a la SDK, títulos con marca):
- Cuaderno de pesca: abre su libro propio (portada, Capturas/Ejemplares con ilustración del pez, ficha de ejemplar, Controles); texturas y textos correctos, sin la marca visible. Sus transiciones funcionan.
- Fuera del vídeo, el usuario comprobó el resto (bastón, Bestiario, cajero…): funciona bien.
- Sonda (`/scriptevent warland_ui:diag`): aparecen `sonda` y **A, B, C, D, E y F** (todas); **R** muestra `WLUI-SONDA Warland UI` → el cliente reconoce la marca completa con corchetes y barras, y la resta de la marca funciona (la corrección de `#texture`/`#text` de 0.1.6 es válida).
- Diagnóstico: Warland UI 0.1.7, protocolVersion 1, **Consumidores registrados: 1 — exp: journal (contrato 1)**, sin sesión activa, errores internos 0.

**Pendiente de explicar:** si el cliente reconoce la marca completa (A), la ruta por marca de 0.1.6 debería haber mostrado el cuaderno; la causa exacta del fallo de 0.1.6 no está demostrada (0.1.7 retiró la guarda genérica `'[WLUI1|'` y añadió la ruta por prefijo heredado como respaldo). No probado aún: arbitraje del coordinador en juego (cuaderno abierto → bastón; sesión visible en el diagnóstico con el cuaderno abierto), dos jugadores.
