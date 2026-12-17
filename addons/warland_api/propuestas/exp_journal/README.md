# Propuesta: el cuaderno de Experiencias como archivo de namespace propio

`ui/warland_experiencias_cuaderno.json` (namespace `warland_experiencias_cuaderno`, 28 controles) es el diseño
actual del cuaderno, generado con `npm run extraer -- --addon exp --interfaz journal --out propuestas/exp_journal`
desde `experiencias/addon/RP/ui/server_form.json` (solo lectura). Contenido:

- Raíz `warland_experiencias_cuaderno.warland_experiencias_cuaderno` (panel 320x206) y todos los controles auxiliares.
- Referencias internas `@server_form.x` reescritas a `@warland_experiencias_cuaderno.x`; las de `common` se conservan. Ninguna referencia queda sin resolver.
- Ya incluye lo que hacía el enrutador al copiar: cada `#title_text` de un binding de contenido
  (`#texture`, `#text`...) está restado como `(#title_text - '[WLUI1|exp|journal]')`, y los bindings que solo leen
  `#title_text` llevan `binding_condition: "once"`.
- El panel raíz **ya no tiene filtro `#visible`**: Warland API lo envuelve con el filtro de marca o prefijo heredado
  (`Cuaderno de pesca · `). Quien lo use sin Warland API debe envolverlo con su propio filtro.

Qué hacer con él: ver `MENSAJE_CODEX.md`. Para regenerarlo desde una fuente inline (cualquier addon):
`npm run extraer -- --addon <id> --interfaz <id> --out <dir>`.
