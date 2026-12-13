# Instrumentación aislada de Warland Sports 1.10.45

Herramientas de diagnóstico, fuera del addon entregable. Solo transforman JavaScript
en una copia nueva. No optimizan lógica, no cambian versiones y no regeneran fixtures.
La fuente, los packs activos y el servidor habitual permanecen fuera de su destino.

## Reproducción

Requisitos: Node, TypeScript instalado en `node_modules` del proyecto, Python 3 con
biblioteca estándar y Linux para el muestreo `/proc` de BDS. La medición realizada
usó Node 26.13.1, TypeScript 5.9.3 y BDS 1.26.62.1; el addon conserva API 1.18.0.

```sh
node tools/profile/test_profile.mjs
python3 -m unittest tools/profile/test_paths.py
node tools/profile/instrument.mjs /ruta/base /tmp/copia-nueva off
python3 tools/run_tests.py --root /tmp/copia-nueva --json /tmp/pruebas-copia.json
python3 tools/profile/measure_profile.py --server /ruta/distribucion-bds --base /tmp/copia-nueva --output /tmp/medicion-nueva
python3 tools/profile/summarize_profile.py /tmp/medicion-nueva /tmp/agregados-nuevos.json
```

La salida de instrumentación debe ser inexistente y estar fuera de la base. La
comprobación resuelve enlaces simbólicos de la base y del ancestro existente del
destino antes de crear directorios, incluso si faltan varios padres. El banco
también resuelve las rutas antes de rechazar salidas dentro de servidor/base. La
copia incluye BP/RP, fuente y recursos que consultan las suites; solo se editan los
JS de BP. El informe `instrumentation.json` conserva número de sitios incluidos y
excluidos por archivo. No ejecutar este diagnóstico en paquetes activos o mundos
del usuario. Los directorios de BDS generados incluyen mundos y claves temporales:
conservar como evidencia únicamente scripts, JSON de resultados y logs de texto.

## Qué cuenta

Se rodean las llamadas a `getPlayers`, `getAllPlayers`, `getEntities`,
`getDynamicProperty`, `setDynamicProperty`, `setActionBar` y `JSON.parse`, además
de los callbacks registrados con `runInterval`. La selección de métodos es
sintáctica, no una resolución de tipos; revisar sitios al cambiar la fuente.
La etiqueta conserva archivo y línea originales. El thunk ejecuta la llamada
original una vez y mantiene su receptor, argumentos, resultado y excepción.
Se registran llamadas, errores, arrays devueltos y suma de sus longitudes,
retornos `undefined`, tiempo transcurrido acumulado y máximo observado.
No se inspeccionan entidades ni se capturan datos de jugadores.

Las cadenas opcionales se excluyen para conservar su cortocircuito. Las llamadas
que contienen `await`/`yield` en su propio contexto también se excluyen porque una
función flecha cambiaría ese contexto; las funciones anidadas mantienen su ámbito.
Los campos `skippedOptional` y `skippedSuspension` permiten auditar esas exclusiones.
La base 1.10.45 contiene 58 JS, 131 sitios, 15 callbacks y dos sitios opcionales
excluidos; no contiene sitios excluidos por suspensión. El helper se inserta
después de recorrer el AST y no se instrumenta a sí mismo.

El helper se inicia apagado salvo argumento explícito `on`; limita el mapa a 512
etiquetas. Los errores del reloj o contador se aíslan de la llamada observada.
Las pruebas comparan traza y resultados original/off/on, receptor y orden de
argumentos, excepciones, callback, cortocircuito, suspensión, límite y fallos del
diagnóstico. Esta cobertura no demuestra equivalencia para todo programa JS
posible ni sustituye una regresión Bedrock con clientes.

## Control en la copia de BDS

```text
scriptevent warlandprofile:control on
scriptevent warlandprofile:control off
scriptevent warlandprofile:control reset
scriptevent warlandprofile:control dump identificador
scriptevent warlandprofile:control flags 0 0
```

`flags D C` invoca los setters existentes para pruebas dummy y modo Ultimate C
dentro del BP de deportes. Es la única operación del control que escribe esas
propiedades, exclusivamente en el mundo temporal. Un `1` activa cada bandera;
no crea entidades dummy ni canchas. Los otros comandos modifican solo diagnóstico
en memoria. `WSPORT_PROFILE` identifica los JSON de filas y confirmaciones;
`end` contiene el tick final. Usar el tick confirmado de `reset` y el de `end`
para duración de conteos. La consola no garantiza que ambos coincidan con los
límites de una ventana de cadencia, ni 600 ticks exactos por volcado.

## Banco sin jugadores y límites

El banco prepara mundos planos nuevos, semilla 3434, plataforma fija, tickingarea,
puertos nuevos, lista de acceso vacía y visibilidad LAN desactivada. Copia recursos
de distribución de BDS e ignora el pack habitual `warland_sports` y secretos.
Nunca usa ni detiene el servicio habitual. Cada proceso tiene plazo, `stop` en
`finally` y terminación del grupo si no sale. El observador vive en otro BP.

Matriz: 0, 1 y 4 balones con conteo activo (una ventana cada uno), 8 con conteo
apagado/activo (cinco ventanas cada uno), 8 con dummy/C activados simultáneamente
(una ventana). Cada escenario calienta 20 s y cada ventana dura 30 s. Se confirma
la cantidad de balones al principio/final y ausencia de jugadores. CPU es tiempo
de proceso dividido por tiempo monotónico, como porcentaje de un núcleo. RSS se
muestra por proceso y puede incluir variación de arranque/gestión de memoria.

Límites que deben acompañar cualquier uso de los datos:

- `Date.now()` expresa milisegundos: resolución **nominal 1 ms, efectiva no
  calibrada**. El campo heredado `clockResolutionMs: 1` expresa esa unidad nominal,
  no una calibración. Un tiempo acumulado cero no demuestra coste cero.
- Duración de callback es inclusiva: ya contiene las API anidadas. No sumar ambas
  como CPU total. Las duraciones de API incluyen evaluación de receptor/argumentos.
- `off` conserva wrappers y thunks. Off/on describe solo sobrecoste marginal del
  conteo; no mide instrumentación frente al addon original. La comparación es
  secuencial y no aleatorizada, en host compartido; no demuestra causalidad.
- No hay jugadores, canchas, partidos ni entidades dummy. Activar ambas banderas
  no separa su efecto y solo ejercita las rutas alcanzables en ese mundo vacío.
- No se ejercitan UI, inventario, pivotes, contacto real o membresía con jugadores.
  Tampoco discos en vuelo/captura ni discos caídos con jugador próximo. Crear una
  entidad de disco no alimenta el mapa privado de vuelos del juego: esos escenarios
  requieren un guion nativo y permanecen pendientes.
- Las 33 suites sobre copias off/on caracterizan sus propios mocks y casos; no
  representan clientes móviles/PC ni autorizan una optimización de runtime.

Los conteos sirven para elegir qué investigar. Ningún resultado de este banco
debe presentarse como mejora de FPS, eliminación de lag o rendimiento con jugadores.
