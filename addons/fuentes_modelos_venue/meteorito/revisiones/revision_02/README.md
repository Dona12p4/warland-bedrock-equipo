# Meteorito astral · revisión visual 02

30 de noviembre de 2026. **Por validar visualmente por el usuario.** La silueta y la paleta de la revisión 01 están aprobadas; esta entrega aplica los ajustes de [feedback_visual_meteorito_01.md](../../../../docs/feedback/feedback_visual_meteorito_01.md). Sin lógica del evento ni paquete del addon.

## Revisar

- [Presentación completa con vídeos y comparativas](../../../../previews/meteorito/revision_02/index.html).
- [Caída con efectos](../../../../previews/meteorito/revision_02/caida_efectos.mp4), [caída sin efectos](../../../../previews/meteorito/revision_02/caida.mp4) y [asentamiento a mitad de velocidad](../../../../previews/meteorito/revision_02/asentamiento_lento.gif).
- Entregables solicitados: [poses de 0 a 6 segundos](../../../../previews/meteorito/revision_02/poses_caida.png) y [comparativa de corteza/núcleo](../../../../previews/meteorito/revision_02/comparativa_bloques.png).
- [Modelo editable](meteorito_astral.bbmodel), [muestras de bloques editables](comparativa_materiales.bbmodel) y [editor web](../../../../previews/meteorito/revision_02/abrir_en_blockbench.html).
- [Fuente conservada de revisión 01](../revision_01/meteorito_astral.bbmodel) y [su presentación](../../../../previews/meteorito/revision_01/index.html).

## Cambios de esta revisión

**Caída.** Clip `animation.warland_meteor.caida` de 6 segundos, entrada diagonal y contacto a 4,6 s. Curva ease-in cuadrática muestreada cada 0,05 s: parte lentamente y acelera, sin sobrepasos de spline cerca del suelo. El anclaje empieza a 20 bloques de altura, está a 17,87 a los 1,5 s y a 15 a los 2,3 s. Es animación estilizada, no simulación física de velocidad terminal.

**Golpe.** Compresión vertical máxima del 5,5 % a 4,7 s, cabeceo máximo de 1,5° y leve rebote. La compresión/rebote ocupa aproximadamente cinco fotogramas a 20 fps; el asentamiento termina a 5,1 s y queda estable hasta 6 s. El clip alternativo `impacto` dura 1,2 s; no debe dispararse junto al golpe ya incluido en `caida`.

**Materiales.** Corteza con vetas tenues y placas salientes oscuras. El brillo se concentra en dos zonas interiores escalonadas, hundidas 10 unidades de modelo —0,625 bloques— respecto a su superficie original. Se conservan el contorno exterior y 106 cubos; los salientes afectados prolongan su raíz para permanecer unidos. Grupos separados `corteza` y `nucleo`. El material de previsualización `nucleo_luz` es emisivo; esto aún no define la iluminación del futuro RP.

**Partículas.** Humo oscuro, chispas violeta/cian y anillo horizontal de polvo y destellos desde 4,6 s. Los sprites de píxel son propios. El vídeo con efectos aproxima los recursos exportados; no es una ejecución del motor Bedrock. Audio y sustitución por bloques sólidos quedan pendientes de integración, con la marca de contacto ya definida.

## Referencia de vídeo

Se inspeccionó el vídeo aportado por el usuario, de 10,026667 s y 24 fps, mediante fotogramas cada 0,25 s. [Lectura y límites](../../../../previews/meteorito/revision_02/analisis_referencia/lectura.md). De él se toman la dirección de la estela, el humo granular y el anillo rasante. Se mantienen los valores del documento de revisión y la silueta aprobada. No se afirma haber evaluado el audio.

## Recursos actuales

| Pieza | Contenido comprobado |
|---|---|
| Modelo de caída | 106 cubos, 7 huesos y 3 locators. |
| Tamaño en reposo | 149 × 144 × 154 unidades: aproximadamente 9,31 × 9 × 9,63 bloques contando salientes. |
| Atlas principal | [512×512](textures/meteorito_astral.png), dos usos incrustados idénticos: corteza normal y núcleo emisivo de previsualización. |
| Canales de brillo | [Máscara de emisión](textures/meteorito_astral_emissive.png) y [mapa MER](textures/meteorito_astral_mer.png), pendientes de material final del RP. |
| Muestras de bloques | [rock.png](textures/blocks/rock.png), [core.png](textures/blocks/core.png) y [core_mer.png](textures/blocks/core_mer.png), de 16×16. No son aún bloques registrados/minables. |
| Animaciones | `caida` 6 s, `impacto` 1,2 s, `pulso` 4 s. |
| Exportaciones | [Geometría](exports/meteorito_astral.geo.json), [animaciones](exports/meteorito_astral.animation.json), cuatro efectos en `exports/particles/` y sus sprites en `exports/textures/particle/`. |
| Vídeos | Caídas: 120 fotogramas a 20 fps, 6 s. Giro: 96 a 16 fps. Impacto: 24 a 20 fps; el GIF de detalle ralentiza a 10 fps. |

Se conserva además el fotograma final a 6,00 s para la lámina de poses, aunque los vídeos de 120 fotogramas muestrean 0–5,95 s. El giro de revisión mueve la cámara; el giro del cuerpo está animado dentro de `caida`.

Presupuestos de partículas de esta propuesta visual: humo 32/s, límite 64 y vida 1,6 s; chispas 20/s, límite 40 y vida 1,2 s; polvo 44 partículas, vida 1,15 s; onda astral 52, vida 0,85 s. **Rendimiento móvil No probado.**

## Comprobaciones y límites

[Informe local](exports/comprobacion_local.json): árbol, nodos incluidos, cubos degenerados y piezas separadas sin errores ni advertencias. Animaciones muestreadas a 60 Hz, sin huesos inexistentes, claves fuera de tiempo ni separación de grupos. Para el microhundimiento solicitado se usa tolerancia de 1,5 unidades: el mínimo observado a 4,7 s es −1,129 unidades, unos −0,071 bloques; después vuelve a Y=0. Esto es geometría visual, no colisión ni excavación.

Revisados seis ángulos, doce poses numéricas y fotogramas del vuelo/impacto con y sin efectos. Comprobados atlas incrustados frente al PNG, cantidades exportadas, locators, archivos de partículas y [huellas SHA-256](exports/huellas_recursos.json). Las comprobaciones automáticas no equivalen a validación del usuario.

El exportador MCP 1.10.1 omite las pistas de efectos y calcula límites visibles en reposo. [completar_exportacion.py](tools/completar_exportacion.py) transcribe los disparos existentes y amplía la caja visible a 28×34 bloques con centro Y=16 para esta trayectoria y su pequeño hundimiento. El formato se contrastó previamente con [Microsoft Learn: animación 1.8.0](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/visualreference/actor_animation.v1.8.0?view=minecraft-bedrock-stable) y [partículas en entidades](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/particleentityintegration?view=minecraft-bedrock-stable).

El motor de render por sí solo no muestra partículas. [particulas_preview.mjs](tools/particulas_preview.mjs) lee sprites, cantidades, tiempos, colores y velocidades de los JSON, con aproximación determinista de su movimiento. No evalúa Molang completo ni reproduce exactamente iluminación, emisión o carga de Bedrock. No se ha vuelto a intentar abrir la aplicación de escritorio tras el fallo de lanzamiento de revisión 01.

La estructura minable, materiales de cliente, sonido, cámara, inventario, compatibilidad y FPS en móvil siguen **No probados**. No hay BP/RP desplegable ni `.mcaddon`, y ningún resultado [PC], [móvil], [ind] o [multi].

## Reexportar esta fuente

1. Editar el `.bbmodel` por MCP o Blockbench, evitando escrituras simultáneas.
2. Exportar geometría y animaciones por MCP a `exports/`.
3. Ejecutar `python tools/completar_exportacion.py` desde esta carpeta.
4. Regenerar `giro`, `caida`, `impacto` y `caida_efectos` con `python tools/renderizar_secuencias.py <modo>`.
5. Regenerar las seis vistas con MCP y después las láminas/vídeos con `python tools/entregar_revision_02.py`.

Los generadores de base y revisión 02 documentan la autoría inicial; no ejecutarlos para conservar ediciones manuales posteriores del atlas. La fuente vigente es el proyecto editable, con sus PNG externos sincronizados.

## Pendiente del usuario

Revisar aceleración, golpe, contraste entre corteza y núcleo y aspecto de los efectos. Se espera aceptación o ajustes antes de congelar el recurso y continuar con el resto del addon.
