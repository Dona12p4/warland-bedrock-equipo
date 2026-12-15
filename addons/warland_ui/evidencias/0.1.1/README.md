# Warland UI 0.1.1 — evidencias

**Estado: No desplegado.** Este paquete no se ha instalado en el servidor de pruebas ni en ningún cliente.

## Entrega

- Paquete: `paquetes/warland_ui_0.1.1.mcaddon` (+ `.sha256`), inmutable; 31 863 bytes.
- SHA-256: `7c8ae8a3f9c1a5e10221f0d67368abf542351ce9ff4c95912827736346be95da`
- `paquetes/warland_ui_0.1.0.mcaddon` (`d6d909dd...e541c`) queda intacto.

## Qué cambia respecto a 0.1.0

El servidor de pruebas recibió WARLAND 0.8.124 del equipo, que actualiza `WARLAND_Cajero_RP` a 1.2.17
(`ui/server_form.json`, `warland_book.json`, `warland_cash.json`). 0.1.0 quedó obsoleto frente a ese pack.

Cambios de Cajero 1.2.17 que afectan al enrutador:

- Las rutas de `control_ids` no cambian: `long_form` → `@warland_book.route`, `custom_form` → `@warland_cash.dispatch`; ambos controles existen (`route` es un panel de 100%).
- `main_screen_content` y el factory `server_form_factory` ahora llevan `size: ["100%", "100%"]` (antes 0x0). El generador rechazaba esa forma ("se esperaba un único factory..."): ahora acepta `size` opcional en el factory y lo hereda en el control del enrutador y en el envoltorio del respaldo `cajero` (si no hay `size`, 0x0 como antes). Las demás rutas no cambian de tamaño.
- `warland_book.json` añade la marca `WL / ` (control `reader`, ~19 000 líneas nuevas) y su filtro del libro; `warland_cash.json` envuelve `standard` en `input_choice`. Son internos de Cajero; el enrutador solo enruta al fallback `normal@warland_book.route`.
- Tests: fixtures de Cajero refrescadas; prueba nueva de compatibilidad sin `size` (< 1.2.17); equivalencia con el puente 1.0.3 ignora `size`.
- Versión 0.1.1 en `package.json`, manifiestos BP/RP (cabecera, módulos y dependencia BP→RP), `sdk/VERSION` y `Diagnostic.ts`.
- `server_form.json` regenerado (solo cambian los tamaños heredados del factory de Cajero).

## Packs instalados usados (SHA-256, 2026-12-15)

| Archivo | SHA-256 |
|---|---|
| WARLAND_Cajero_RP 1.2.17 `manifest.json` | `95719bba5c92a16f0ec2df1863392491432df2494df9cdcb2eb77cc1cd89375c` |
| Cajero `ui/server_form.json` | `1a7a39b12bc668f1695e9d4c94f7332c267bbc1ca9b95e61b4701323fe345317` |
| Cajero `ui/_ui_defs.json` | `f604ea71f0e0d6d6520d49f4fd96b8898f2e2ae81e2e9dc48590a5f13eb2ac44` |
| Cajero `ui/warland_book.json` | `efec3d4c760501e12caf69ab5142c7d0cb06bb55a0ff3f2f6370c4bafef41fc2` |
| Cajero `ui/warland_cash.json` | `9a0b7be775c7c6c0eea3071073f6a64a1e765332d90f37b66b1b9f1240418125` |
| `warland_experiencias` `ui/server_form.json` | `d4a8b08236407d96db15df6d788042a8bacf15df7cb06169124bd898599eb419` |
| `warland_venue` `ui/server_form.json` | `1f78714edff789fdcb079cbc68a1063e53e1f153bd9ffc095159ffbcbba1722c` |

## Verificación (2026-12-15, `WARLAND_EXTERNAL_ROOT=/var/home/TheDarkness6859/Documentos/warland_3`)

`npm run typecheck`, `npm run build`, `npm test` (367 pasan, 0 fallan), `npm run test:package` (7 OK), `npm run drift` (Experiencias y Venue coinciden con lo instalado) y `npm run package`: correctos.

Texturas: Cajero es consumidor heredado (no se copian controles inline). Referencias a `textures/...` en sus JSON sin archivo en el pack Cajero (items y UI de otros addons, no controles de Warland UI): items/clock_item, coraza_corona, lingote_brasa, remache_asta, soccer_ball_classic, warland_meteor_astral_spear, ui/warland_personal/coin, ui/warland_venue/agenda/book. Posible textura resuelta por otros packs; no bloquea el empaquetado.

## En juego

La lista de comprobación de `evidencias/0.1.0/README.md` sigue vigente. Añadir: abrir el libro de Cajero (fallback) y el formulario de caja y comprobar que ocupan toda la pantalla (tamaño 100% heredado) y que `WL / ` (lector) sigue funcionando. Pendiente, no desplegado.
