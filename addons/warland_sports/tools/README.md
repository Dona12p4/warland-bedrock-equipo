# Comprobación y entrega de Warland Sports

Herramientas de proceso incorporadas sobre **1.10.45**, sin cambiar mecánicas ni versión. Las comprobaciones locales no sustituyen una ronda en Bedrock PC/móvil.

## Preparar una copia de trabajo

Trabaja fuera de las carpetas que vigila `iniciar_warland.py`. Antes de integrar cambios, compara su base con los archivos actuales; no sobrescribas trabajo de otro agente. El repositorio principal no tenía commits al preparar esta entrega. La base, los parches y un repositorio transportable están en `sports_data/optimizacion/` del workspace.

En la copia del addon:

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run typecheck
npm run test:tools
```

Entorno comprobado: Node 26.13.1, Python 3.15.2, TypeScript 5.9.3 y las dependencias exactas de `package-lock.json`. No se cambió la versión de las APIs de Minecraft. La reproducción binaria del ZIP está comprobada con el mismo entorno Python/zlib; no se promete el mismo archivo comprimido entre versiones distintas del compresor.

## Probar y empaquetar

```bash
# Ejecuta los JS YA existentes en behavior_packs/scripts; no compila.
npm test

# Tipos, JS local y paquete deben coincidir. No ejecuta las suites.
npm run verify:release -- --package /ruta/warland_sports_1.10.45.mcaddon

# La comprobación de entrega recomendada: verifica y ejecuta todas las suites
# sobre los packs extraídos en una copia temporal.
npm run check:release -- --package /ruta/warland_sports_1.10.45.mcaddon --json /ruta/informe-entrega.json
```

Si modificaste TypeScript, compila **en la copia de trabajo** antes de comprobar la sincronía:

```bash
npm run build:scripts
python3 build_mcaddon.py --output /ruta/candidato.mcaddon
npm run check:release -- --package /ruta/candidato.mcaddon
```

El empaquetador compila y regenera geometrías en staging. **Ya no actualiza los JS ni las geometrías locales** al empaquetar. Conserva el contenido del addon; este cambio evita que un build por sí solo escriba sobre los packs activos. Si cambias recursos generadores, prepara sus resultados en la copia y comprueba la paridad con el paquete. No uses «build terminado» como prueba de que tus JS locales estén actualizados.

El destino se reemplaza atómicamente después de completar ambos packs. Usa siempre `--output` en desarrollo: la salida predeterminada sigue siendo el alias habitual del proyecto. Las herramientas no incrementan versión, publican, reinician el servidor ni migran datos.

## Qué comprueba cada comando

| Herramienta | Comprobaciones y límites |
|---|---|
| `run_tests.py` | Descubre cada `.mjs` y `.py` público directamente bajo `tests/`; proceso separado, ejecución secuencial y plazo por suite. Los soportes deben ir en subcarpetas o empezar por `_` o `.`. Un fallo, timeout, intérprete ausente o directorio sin suites produce salida no cero. |
| `verify_release.py` | CRC/rutas/duplicados de ZIP, contenido íntegro BP/RP, npm/lock/manifiestos/UUID/dependencias y recompilación TS a una carpeta temporal. Comprueba las versiones instaladas. `--skip-compile` da una comprobación parcial y lo registra. No valida el juego ni atribuye UUID a una base histórica: coteja también el recibo de la base. |
| `check_release.py` | Toma una copia del mcaddon, verifica esa misma copia y ejecuta las suites sobre sus packs extraídos. Incluye fuente y modelos que necesitan las suites. No devuelve éxito si falla una suite. Usar una copia de proyecto congelada mientras se ejecuta. |
| `check_docs.py` | Comprueba archivos y anclas de enlaces locales, títulos ATX y anclas HTML; ignora bloques de código. Soporta enlaces inline y de referencia explícita. No es un parser completo de CommonMark ni comprueba enlaces web. |

El ejecutor permite `--list`, `--timeout 60` y `--json /ruta/informe.json`. El timeout y la terminación de descendientes se probaron en Linux/POSIX; la rama Windows necesita comprobación en ese sistema. Los informes conservan errores y tiempos por suite; una ejecución rápida no demuestra fiabilidad estadística.

Desde la carpeta del addon real, para comprobar documentos:

```bash
npm run check:docs -- ../../../sports_data --json /tmp/warland-enlaces.json
```

No utilices `--capture-from` para hacer pasar regresiones. El fixture histórico se conserva; cualquier cambio en las expectativas exige explicación y revisión separada. Las pruebas de las herramientas viven en `tools/tests/`, aparte de las suites del juego, y reproducen fallos de proceso sin alterar los originales.

## Entrega y revisión

1. Identificar versión y base por hashes/commit. Registrar archivos reservados y mantener una copia congelada.
2. Escribir primero la caracterización; hacer un cambio por paso y conservar el diff y su resultado. Separar defectos del juego de optimizaciones.
3. Ejecutar tipos, pruebas afectadas y controles de herramientas. Construir con salida explícita y ejecutar `check:release` contra ese archivo.
4. Cotejar fuente, packs, versión y SHA con el recibo. Antes de promover, comprobar que no cambió ningún archivo de la base en el proyecto compartido.
5. Conservar paquete anterior, base y parche. La promoción al servidor y al alias de descarga es una acción separada; seguir el LEEME del servidor y las instrucciones del usuario.
6. Si cambia código del juego, entregar una única optimización con su guion mínimo y esperar el resultado PC/móvil antes de acumular otra. Las rutas antiguas no se retiran sin validación y aprobación expresa.

El diagnóstico BDS preliminar se entrega aparte: observa el servidor sin jugadores y no mide las APIs deportivas por subsistema ni permite afirmar una mejora de rendimiento.
