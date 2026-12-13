> Captura histórica de revisión 01. Sus herramientas se conservan como referencia; no ejecutarlas desde esta carpeta de archivo.

# Meteorito astral · revisión visual 01

30 de noviembre de 2026. **Por validar visualmente por el usuario.** Recursos artísticos del meteorito de caída; aún sin integración en Bedrock ni paquete del addon.

## Revisar

- [Presentación con vídeos y vistas](../../../../previews/meteorito/revision_01/index.html).
- [Vista principal](../../../../previews/meteorito/revision_01/meteorito.png), [giro de 360°](../../../../previews/meteorito/revision_01/giro_360.gif) y [caída de 6 segundos](../../../../previews/meteorito/revision_01/caida.mp4).
- [Proyecto editable de Blockbench 5](meteorito_astral.bbmodel). La textura está incrustada. Instalación local detectada: Blockbench 5.2.3.
- [Abrir copia completa en Blockbench web](../../../../previews/meteorito/revision_01/abrir_en_blockbench.html). Requiere conexión para cargar el editor web; el modelo viaja en el fragmento de la URL.

Referencias inspeccionadas: [imagen astral](<../../../../referencias/referencia meteorito.jpeg>) y [GIF de caída](<../../../../referencias/meteorito referencia>). Se conservan el volumen escalonado, la corteza oscura, las placas salientes y la red de grietas violetas/cian. Textura original de píxel, sin reutilizar píxeles de las referencias. No se modelan el cráter, fuego ni destrucción del terreno de la imagen.

## Recursos

| Pieza | Contenido comprobado |
|---|---|
| Geometría | 106 cubos: 60 tramos de masa fusionados, 43 placas adheridas y 3 detalles de pulso. 5 huesos y 3 locators. |
| Tamaño en reposo | 149 × 144,3 × 154 unidades; aproximadamente 9,31 × 9,02 × 9,63 bloques contando salientes. |
| Atlas | PNG de 512×512; densidad aproximada de 16 píxeles por bloque. Incrustado y externo idénticos. |
| Caída | `animation.warland_meteor.caida`, 6 s; descenso diagonal desde 20 bloques sobre el anclaje, giro moderado, contacto a 4,6 s y reposo. Trayectoria de presentación, pendiente de adaptación al emplazamiento. |
| Impacto | `animation.warland_meteor.impacto`, 1,2 s; desplazamiento breve de asentamiento, sin deformación elástica de la roca. Clip alternativo de presentación: no reproducir junto al impacto ya incluido en `caida`. |
| Pulso | `animation.warland_meteor.pulso`, bucle de 4 s; cambia discretamente tres detalles, no toda la corteza. No implementa aún emisión de luz o iluminación del mundo. |
| Partículas | Humo, chispas astrales y polvo de contacto. Definiciones y disparos enlazados; comportamiento real **No probado**. |
| Exportación | [Geometría](exports/meteorito_astral.geo.json), [animaciones](exports/meteorito_astral.animation.json), partículas en `exports/particles/`, atlas en `textures/`. Son recursos artísticos sueltos, sin BP/RP desplegable. |

El presupuesto inicial de 60–100 cubos y atlas de 128² era una estimación. Esta revisión usa 106 cubos y 512² para conservar detalle de píxel en un cuerpo de nueve bloques. No equivale a rendimiento comprobado en móvil. La estructura minable será una pieza posterior: esta entidad no debe tapar agujeros de excavación.

## Comprobaciones realizadas y límites

MCP: referencias del árbol, nodos incluidos, cubos degenerados y piezas separadas: **0 errores y 0 advertencias**. Animaciones muestreadas a 30 Hz: sin huesos ausentes, claves fuera de tiempo, separación de grupos ni penetración del plano Y=0 con tolerancia de 0,25 unidades. [Informe local](exports/comprobacion_local.json). Las pruebas automáticas no son validación del usuario.

Revisión visual de seis vistas y poses a 0 / 2,3 / 4,6 / 6 s. El vídeo utiliza los keyframes del archivo editable y una cámara fija; el giro de revisión mueve la cámara. Los renders usan iluminación de estudio: no acreditan la iluminación de Minecraft. **No muestran partículas** porque el renderizador omite los locators; estos sí están presentes en la geometría exportada. No se añade humo ficticio al vídeo.

El intento de abrir automáticamente la aplicación de escritorio mediante MCP terminó con código 1; no se comprobó su interfaz. Las previsualizaciones se generaron correctamente con el motor sin interfaz gráfica. El proyecto y el acceso al editor web quedan disponibles para revisión manual.

Se detectaron dos límites del exportador MCP 1.10.1: omite las pistas de efectos y calcula la caja visible solo en reposo. [completar_exportacion.py](tools/completar_exportacion.py) transcribe los disparos existentes al JSON y amplía la caja visible a 28×32 bloques, centrada en Y=16, para incluir esta toma. Comprobados locators, archivos de efecto, textura idéntica y número de cubos; [huellas SHA-256](exports/huellas_recursos.json). La futura entidad cliente deberá declarar los alias de efectos y texturas.

El formato de `particle_effects`, `locator` y `bind_to_actor` se contrastó con [Microsoft Learn: animaciones 1.8.0](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/visualreference/actor_animation.v1.8.0?view=minecraft-bedrock-stable) y [la integración de partículas en entidades](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/particleentityintegration?view=minecraft-bedrock-stable).

## Reexportación

1. Editar el `.bbmodel` en Blockbench o por MCP, evitando editarlo a la vez en ambos.
2. Exportar geometría y animaciones mediante MCP a los dos archivos existentes de `exports/`.
3. Ejecutar `python tools/completar_exportacion.py` desde esta carpeta. Revisa coherencia y actualiza las huellas.
4. Regenerar las vistas y vídeos cuando cambie el modelo: `python tools/renderizar_secuencias.py giro` y `python tools/renderizar_secuencias.py caida`. Estos scripts usan el motor local instalado por MCP, no el servidor.

`tools/generar_base.py` documenta la autoría inicial del volumen y atlas; no es el compilador del addon y no debe ejecutarse para conservar futuras ediciones manuales del atlas. La fuente editable vigente es el `.bbmodel`.

## Pendiente de tu revisión

Silueta, cantidad/tamaño de placas, contraste de roca y grietas, proporción violeta/cian, velocidad de giro y sensación de peso. El resto del addon queda pendiente de tu aceptación visual, según tu última instrucción. Sin validaciones [PC], [móvil], [ind] ni [multi].
