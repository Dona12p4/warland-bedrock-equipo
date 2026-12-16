# Warland UI 0.1.2 — evidencias

**Estado: No desplegado.** Este paquete no se ha instalado en el servidor de pruebas ni en ningún cliente.

## Entrega

- Paquete: `paquetes/warland_ui_0.1.2.mcaddon` (+ `.sha256`), inmutable; 31 858 bytes.
- SHA-256: `71b9d308b58a7f3ce7e5e051602bd1193a71294b70b740be36ebd10d96b429fd`
- `paquetes/warland_ui_0.1.0.mcaddon` y `paquetes/warland_ui_0.1.1.mcaddon` quedan intactos.

## Qué cambia respecto a 0.1.1

Solo los nombres de cabecera de los manifiestos: pasan de "Warland UI 0.1.0 · enrutador/coordinador"
(el número se quedó obsoleto) a "Warland UI · enrutador" y "Warland UI · coordinador", sin número de versión,
para que nunca queden desfasados. Prueba nueva en `tests/manifests.test.js` que exige que los nombres no
contengan el patrón `\d+\.\d+\.\d+`.

Versión 0.1.2 en `package.json`, `package-lock.json`, manifiestos BP/RP (cabecera, módulos y dependencia BP→RP),
`sdk/VERSION`, `Diagnostic.ts` y tests. La prueba de `tools/test_package.py` se renombra a un nombre neutral respecto a la versión.

## Verificación (2026-12-15, `WARLAND_EXTERNAL_ROOT=/var/home/TheDarkness6859/Documentos/warland_3`)

`npm run build`, `npm test` (368 pasan, 0 fallan), `npm run typecheck`, `npm run test:package` (7 OK) y `npm run package`: correctos.

## En juego

Siguen vigentes las listas de comprobación de `evidencias/0.1.1/README.md` y `evidencias/0.1.0/README.md`. Pendiente, no desplegado.

## Resultado en juego (añadido 2026-12-15)

**Falla**: el cliente se congela/cae al abrir cualquier `long_form` (bastón). Causa atribuida al `scroll_view` armado a mano del diagnóstico;
retirado en 0.1.3, que lo corrigió (confirmado en 0.1.4, ver `evidencias/0.1.4/README.md`).
