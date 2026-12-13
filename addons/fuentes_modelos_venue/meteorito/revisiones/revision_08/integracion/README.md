# R8: adaptación de estudio preparada para integración posterior

**Prototipo fuera del addon. No está activo, empaquetado ni validado en Bedrock.** La corrección de la silueta negra y su revisión en cliente siguen siendo condición de integración. Los archivos R8 originales, sus materiales y el candidato 0.1.17 no se modifican.

La forma plana aprobada como dirección contiene 281 bloques, masa 270 y tres fragmentos 5/3/3. La pendiente de 289 bloques de `../estudio.json` es una **maqueta fija**, no un algoritmo que se pueda aplicar a cualquier sondeo. Este prototipo parte de `cellsMap`; no trata `slopeMap` como si fuera el terreno real ni interpola entre dos maquetas.

## Archivos y reproducción

- `FracturedBodyPrototype.mjs`: lógica pura de cuerpo, preparación y composición. Solo importa JSON de estudio y módulos puros compilados existentes; no importa `@minecraft/server`, no consulta el mundo y no escribe archivos.
- `preparar_puente.mjs`: genera `FracturedCraterBridge.mjs` desde el planner compilado actual. El hash base está fijado; si cambia el origen, se detiene. `puente_procedencia.json` enumera las dos sustituciones exactas y la resolución de imports.
- El puente añade únicamente una factoría opcional para el cuerpo. El radio 7, profundidad máxima 3, corrección de salidas, muestras originales, halo y exclusiones de contenedores del planner base permanecen literalmente iguales. Sin factoría produce el resultado anterior, caracterizado en cinco terrenos.
- `verificar_prototipo.mjs`: ejecuta 29 comprobaciones agrupadas y produce `verificaciones.json` y `escenarios.json`. El segundo conserva celdas y procedencia de las siete escenas para una revisión posterior; no es un paquete de juego.

Desde la raíz de `warland_3`:

```sh
node venue/models_src/meteorito/revisiones/revision_08/integracion/preparar_puente.mjs
node venue/models_src/meteorito/revisiones/revision_08/integracion/verificar_prototipo.mjs
```

Estas órdenes escriben únicamente en esta carpeta. No compilan ni empaquetan el addon. El informe registra hashes de los módulos importados y del estudio; es necesario repetir la caracterización si cambian esas dependencias.

## Adaptación candidata, todavía sin aprobación visual

1. La masa conserva las 270 celdas originales, la fractura y las 24 posiciones de núcleo. Solo la base de corteza puede prolongarse **una celda** hacia un apoyo ya observado. No se levantan pilares largos ni se modifica suelo para sostener la maqueta. Un voladizo conectado puede quedar dentro de la masa.
2. Cada fragmento se traslada como conjunto en Y, entre−3 y+3 respecto al centro final, conservando su altura baja. La base puede incorporar una celda por columna para un desnivel de un bloque. Nunca añade mineral.
3. Tras componer copa y corredorR3, se vuelven a comprobar todos los apoyos de cada fragmento. No basta con que existieran antes del impacto.
4. Si un fragmento pierde apoyo, se retira del borrador y se recupera su destino de cráter, no el terreno original. Se prueban 25 desplazamientosXZ en un radio cuadrado±2, ordenados por distancia y despuésX/Z. Cada candidato debe quedar enteramente dentro del radio 7, con halo ya observado y separado de las otras piezas.
5. La recolocación solo ocupa **aire o líquido del mundo final proyectado**. Puede bajar sobre el despeje existente; no abre otra excavación ni se apoya en el meteorito, un contenedor o una muestra ausente. Usa como máximo una celda basal adicional. La comparación de accesibilidad rechaza una recolocación si corta un suelo antes alcanzable desde el exterior, usando dos huecos libres y saltos de hasta una celda.
6. Si no hay candidato seguro, se omite esa pieza y se registra el motivo. El impacto no se rechaza globalmente por esa omisión. Menos de dos fragmentos es un **límite pendiente de diseño**, no cumplimiento de la dirección 2–3 fragmentos.

Toda celda propia conserva `kind:'meteor'`. Se obtiene material con `surfaceStates(sourcePosition)` usando el índice histórico 1–335. No se calcula desde la nueva posición ni se renumera al recolocar. Los núcleos mantienen su apertura/sello y el total 24. La extensión de corteza copia el material de su columna y nunca se convierte en núcleo.

## Resultados sintéticos

| Escena | Bloques propios | Extensiones basales | Fragmentos | Núcleos |
|---|---:|---:|---:|---:|
| Plano |282|1|3|24|
| Ladera |296|15|3|24|
| Valle |282|1|3|24|
| Agua |282|1|3|24|
| Lava |282|1|3|24|
| Arena en pendiente |307|26|3|24|
| Acantilado de12 bloques |274|1|1 — pendiente|24|

**Plano 282 no es el estudio 281:** aparece una celda basal adicional bajo el tercer fragmento para seguir el cráter real del planner. Esa extensión, las otras adaptaciones y sus desplazamientos son propuestas técnicas; no equivalen a aceptación del arte final. Las bases adicionales en ladera/arena forman una franja de una sola celda de grosor; sus cantidades constan para poder revisar cuánto cambia la silueta.

En ladera el corredor eliminaría el apoyo del fragmento 2. La candidata lo baja una celda hasta suelo que permanece. En valle baja esa pieza y traslada la tercera `(+1X,−1Z)` tras ocho candidatos. En el acantilado, dos piezas agotan los 25 desplazamientos permitidos; no se les fabrica soporte. Una opción futura sería permitir elegir otra zona exterior más amplia, pero excedería esta encuesta y requiere decisión; **no está implementada**.

Se comprueban duplicados, conectividad, 24 núcleos, índices de superficie, apoyo final, muestras inmutables, determinismo, límites, profundidad exterior, orden crítico y decisiones de limpieza/rollback actuales. Agua y lava conservan `restoreOnCleanup` y `cleanupTarget`: limpiar no repone mineral ni abre una burbuja de aire en una celda originalmente líquida. Se reproducen rechazos concretos por contenedor/datos no recuperables y muestra ausente. El guardia de exclusiones existente se importa y caracteriza, no se reemplaza.

Los tiempos registrados corresponden al proceso Node local y a mapas sintéticos completos de 24.033 muestras, incluidos cielo y halo. La primera ejecución medida de `finishFracturedScene` tardó aproximadamente 56–101 ms según el escenario. **Esta función de estudio no es apta para insertarla tal cual dentro de un tick.** La futura integración necesita repartir la composición y la búsqueda de salidas, con análisis incremental o cachés de una preparación, y utilizar exclusivamente muestras certificadas por el adaptador real. No son tiempos BDS/móvil ni evidencia de una mejora del sondeo. El sondeo real debe seguir usando su presupuesto y certificación de aire existentes; no se debe trasladar el generador exhaustivo de fixtures al adaptador.

## Interfaz preparada

```js
const prepared = prepareFracturedScene(slot, terrainSamples, environmentHint);
// El adaptador obtiene prepared.extra y las muestras reales del corredor.
const result = finishFracturedScene(prepared, completeSamples, corridor);
// result.terrain: centro corregido, entorno y destinos finales únicos.
// result.contactPlan: orden y gates; masa y fragmentos antes del relevo.
// result.study: procedencia visual y decisiones, SOLO para estudio/diagnóstico.
```

`samples` usa coordenadas relativas al ancla original del sondeo. Las celdas finales usan el centro corregido del cráter; el adaptador existente debe trasladarlas una vez y obtener `before` de las muestras reales. Los mapas virtuales nunca sustituyen esa captura. No se deben serializar las estructuras `study` ni el mapa de sustratos en el diario del evento.

## Integración que falta

- Incorporar una factoría en el **único** `AdaptiveCraterPlan` productivo con la caracterización incluida. No mantener el puente como una segunda implementación de producción.
- Generar datosR8 tipados desde la fuente revisada, seleccionar la nueva forma solo al crear eventos nuevos y preservar material/orden/celdas de todos los registros 1–5. Ningún evento guardado debe volver a pasar por este planner. No se ha introducido esquema ni campo persistente en este estudio.
- Mantener la admisión de ubicaciones/exclusiones y todas las guardias de escritura, contenedores, ocupantes, inventario, journal agrupado y recuperación del adaptador. Este módulo puro no puede acreditarlas en un motor real.
- Mantener `ShapeData`, `SurfaceData`, `ContactGeometryData`, trayectoria y entidad de caída. R8 ocupa otras celdas: el corredorR3 conserva el choque real de la entidad; la nueva masa y fragmentos quedan como destinos críticos al impacto. No ensanchar el corredor para fingir que una pieza de fractura fue atravesada por el actor.
- Comprobar el relevo de la entidad alta a la masa baja, su silueta de noche, vista de pendiente y lectura del mineral en cliente. `coresWithOpenFace` solo cuenta caras adyacentes a aire/líquido proyectado; no acredita que el jugador vea tres vetas ni que pueda llegar a ellas.
- Resolver la política visual de acantilados que no admiten 2 fragmentos, revisar las bases añadidas y ensayar los límites de reubicación con terreno real. No publicar esta carpeta como si cerrara esas decisiones.

La integración permanece pendiente; no se modificó el addon ni su paquete 0.1.17 para preparar este estudio.


Actualización posterior: dirección R8 integrada en0.1.18 mediante módulos TypeScript propios y presupuesto incremental; este prototipo conserva el estado histórico y no es la implementación activa. El puente está fijado al compilado0.1.17 y puede rechazar regenerarse sobre la versión nueva. El usuario aceptó el negro de0.1.17; la forma R8 queda Por validar. La propuesta aprobada permite omitir fragmentos sin apoyo. La implementación corrige además26celdas de lecho sumergido no cubiertas por el primer oráculo de estudio.
