# Warland UI 0.1.4 — evidencias

**Estado: desplegado por Codex en el servidor de pruebas y probado en juego (PC).**

## Origen

Codex desplegó "Warland UI 0.1.4" el 2026-12-15 a las 18:01 con `experiencias/integracion_servidor/respaldos_ui/deploy_ui_014.py`,
reemplazando 0.1.3 (respaldo en `experiencias/integracion_servidor/respaldos_ui/warland-ui-0.1.3-8q0t66w1`). Partió de nuestro paquete 0.1.3 y
cambió solo: RP `ui/server_form.json` (ruta inline del cuaderno regenerada para Experiencias 0.13.6), BP `scripts/src/bedrock/Diagnostic.js`
(cadena VERSION) y ambos manifiestos (0.1.4). Este repositorio reproduce esos cambios con el generador.

## Equivalencia repo vs instalado

Comparación archivo a archivo de `addon/{behavior_packs,resource_packs}` contra `servidor_pruebas_bedrock/{behavior_packs,resource_packs}/warland_ui`
(`diff -rq`, `WARLAND_EXTERNAL_ROOT=/var/home/TheDarkness6859/Documentos/warland_3`): mismos 11 archivos del BP y 4 del RP, **idénticos byte a byte**
(incluido `server_form.json`, SHA-256 `e5d8f053d70298bbc5cf56f98fe66e1f15346ea19dde6c83e9b00337d2a83b78`). Sin diferencias de formato.

## Cambios en el repositorio

- `npm run router` regenerado contra Experiencias 0.13.6; fixture `tests/fixtures/rps/experiencias/ui/server_form.json` refrescada desde el pack instalado `warland_experiencias` 0.13.6 (copia de solo lectura) y cabecera de `tests/helpers/fixture_rps.mjs` actualizada.
- `tests/equivalence.test.js` (4): el cuaderno de Experiencias se compara con la fixture del pack instalado (0.13.6) y no con el puente 1.0.3, que quedó desfasado; Venue sigue comparándose con el puente.
- Versión 0.1.4 en `package.json`, `package-lock.json`, manifiestos, `sdk/VERSION`, `Diagnostic.ts`, `release_manifest.json` y tests.

## Verificación (2026-12-15)

`npm test` (369 pasan, 0 fallan), `npm run typecheck`, `npm run build`, `npm run drift`, `npm run test:package` (7 OK) y `npm run package`: correctos.

## Entrega

- Paquete canónico: `paquetes/warland_ui_0.1.4.mcaddon` (+ `.sha256`), inmutable. Sus bytes ZIP pueden diferir del despliegue de Codex; el contenido de los archivos es el mismo.
- SHA-256: `933e5c45bb06ab32bb768d8fba445d56d7a4f03ddb1f1dcd0c35d600dd31e4fb`
- 0.1.0 a 0.1.3 quedan intactos.

## En juego (vídeo "Test interfaces", 2026-12-15 ~18:05, PC)

**Pasa**
- Bastón del personal: el libro principal WARLAND abre (páginas Criaturas y Biomas, Volver) sin cuelgue ni crash.
- Cajero ATM: los formularios personalizados Consignar y Retirar se ven y funcionan.
- Experiencias: el cuaderno de pesca abre y navega muchas páginas (Bitácora, Sellos y desafíos, Capturas/Ejemplares, Mapa de aguas, Cebo, Opciones, Controles) con transiciones.
- Inventario creativo vanilla correcto.

- Venue Bestiario (mismo vídeo, ~5:29–5:36): **Pasa** — abre su propio libro (páginas I–IV: Coloso de Geoda, Ciempiés Astral, Crustáceo costero, Búho Áureo del Páramo), Anterior/Siguiente/Cerrar funcionan.

- `/scriptevent warland_ui:diag` (captura del usuario, 2026-12-15): **Pasa** — ActionForm vanilla por el respaldo: "Warland UI 0.1.4", protocolVersion 1, consumidores registrados 0 (esperado: ningún addon usa aún la SDK), sin sesión activa, errores internos 0; botón Cerrar.

**No probado**: Venue Agenda/Maestría, casos de coordinador/SDK, prueba con dos jugadores.
