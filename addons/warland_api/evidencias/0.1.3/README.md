# Warland UI 0.1.3 — evidencias

**Estado: No desplegado.** Este paquete no se ha instalado en el servidor de pruebas ni en ningún cliente.

## Motivo

Con 0.1.2 el cliente de Minecraft se congela/cae en cuanto se abre cualquier `long_form` (p. ej. el libro del personal del Cajero).
Lo único nuevo en UI respecto al puente que funcionaba es el namespace de diagnóstico (`ui/warland_ui_diagnostic.json`, ruta
`warland_ui_diagnostic` en `server_form.json`), que contiene un `scroll_view` armado a mano (sin la plantilla vanilla de scroll).
Sospechoso principal: el enrutador instancia todas las rutas bajo `long_form`. Esta versión lo aísla retirándolo del RP distribuido.

## Qué cambia respecto a 0.1.2

- `registro/consumidores.json`: la entrada `warland_ui` pasa a `"interfaces": []` (la forma menos invasiva: el generador del
  router y el de UI ya admiten consumidores sin interfaces, como `cajero`). Así no hay ruta, ni namespace, ni se genera el JSON.
- `addon/resource_packs/ui/warland_ui_diagnostic.json` eliminado del RP; `_ui_defs.json` solo lista `ui/server_form.json`.
- Se conservan en el repositorio la descripción `registro/ui/warland_ui_diagnostic.ui.json`, el generador y una copia de prueba en `tests/fixtures`.
- `/scriptevent warland_ui:diag` sigue funcionando como `ActionForm` vanilla de texto plano (título "Warland UI", sin marca ni tokens,
  por lo que el router lo manda al respaldo Cajero/vanilla). Ya no usa la SDK ni abre sesión.
- Sin cambios: respaldo Cajero a 100 %, rutas inline de exp/venue.
- Versión 0.1.3 en `package.json`, `package-lock.json`, manifiestos, `sdk/VERSION`, `Diagnostic.ts`, `release_manifest.json` y tests.

## Entrega

- Paquete: `paquetes/warland_ui_0.1.3.mcaddon` (+ `.sha256`), inmutable.
- SHA-256: `952f9ce07b321017e9c1f753fc3afd14b4579fdee46541559ae06bcfafb661cc`
- 0.1.0, 0.1.1 y 0.1.2 quedan intactos.

## En juego

Pendiente, no desplegado. Comprobar que abrir un `long_form` (Cajero, Cuaderno, Agenda) ya no cuelga el cliente.
