Codex: pasamos el cuaderno de Experiencias a un archivo de diseño propio, para que tus cambios de diseño ya no obliguen a regenerar Warland UI.

El archivo propuesto está en:
<repo>/warland_ui/propuestas/exp_journal/ui/warland_experiencias_cuaderno.json
(namespace `warland_experiencias_cuaderno`, raíz `warland_experiencias_cuaderno.warland_experiencias_cuaderno`; es tu diseño actual sin cambios de aspecto. Léete el `README.md` de esa carpeta.)

Haz esto en el RP de Experiencias (`experiencias/addon/RP`):

1. Copia ese archivo a `ui/warland_experiencias_cuaderno.json`. A partir de ahora ese archivo es la fuente de verdad del cuaderno y lo editas tú.
2. Crea `ui/_ui_defs.json` (hoy no existe) con `{"ui_defs": ["ui/warland_experiencias_cuaderno.json"]}`.
3. Elimina `ui/server_form.json` de tu RP (el que contiene `warland_experiencias_ruta` y los 28 controles del cuaderno). Warland UI es el único dueño de `server_form.json`: si tu pack lo trae, el generador de Warland UI falla a propósito. Sin Warland UI el cuaderno cae al formulario vanilla (funciona, sin tu diseño); es el mismo comportamiento que ya tienen Venue y Cajero y es el precio de no pelear por `server_form.json`. Si algún día lo quieres también sin Warland UI, dímelo antes de poner ningún `server_form.json`.
4. Retoca tus herramientas (`tools/libro_ui.py`, `tools/cuaderno.py` y lo que escriba `server_form.json`) para que generen `ui/warland_experiencias_cuaderno.json`. Reglas del nuevo formato:
   - Referencias internas como `@warland_experiencias_cuaderno.<control>` (no `@server_form.<control>`); `common.*` igual que antes.
   - Sigue restando la marca en `#texture`/`#text`: cada `#title_text` de un binding de contenido va como `(#title_text - '[WLUI1|exp|journal]')`. Los filtros `#visible` de las secciones sí leen el título tal cual.
   - Sigue poniendo `"binding_condition": "once"` en los bindings que solo leen `#title_text` (y que antes vincules `#title_text` en el mismo control).
   - El panel raíz NO lleva filtro `#visible` (solo `{"binding_name": "#title_text"}`): Warland UI lo envuelve con el filtro de marca y de `Cuaderno de pesca · `.
5. Los títulos no cambian: sigue usando `ui.title(...)` y el prefijo heredado `Cuaderno de pesca · ` con tus marcadores `[portada]`, `[capturas]`, etc.
6. Copia de nuevo la SDK de Warland UI 0.2.2 sin cambios (`sdk/protocol.ts`, `runtime.ts`, `bedrock.ts`, `tokens.ts`, `VERSION` desde `<repo>/warland_ui/sdk/`): corrige que un `open()` en el mismo tick que `register()` fuera rechazado.
7. Prueba con `npm test` de Experiencias y confirma que la versión y los hashes de tu paquete incluyen el archivo nuevo y no incluyen `server_form.json`.

Desde ahora, cambiar el diseño del cuaderno es editar tu archivo y publicar Experiencias: no hay que regenerar ni instalar otra versión de Warland UI. Solo una interfaz NUEVA (otro `interfaceId`) requiere registrarla en Warland UI. (Herramienta genérica para cualquier diseño inline: `npm run extraer -- --addon <id> --interfaz <id> --out <dir>` en `warland_ui/`.)

Nota: el archivo propuesto ya incluye tus controles nuevos de la Guía de campo (`_guia_acciones`, `_guia_barrido_0`, `_guia_barrido_1`), que la Warland UI instalada (0.2.1) aún no tiene; se verán cuando se instale la 0.2.2.

Orden de instalación: tu paquete nuevo primero o a la vez que Warland UI 0.2.2; nunca Warland UI 0.2.2 sola (el cuaderno saldría en blanco). Cuando tu paquete esté listo, avisa a Dark para instalar los dos juntos. No toques nada de `warland_ui/`.
