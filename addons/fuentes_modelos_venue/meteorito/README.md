# Meteorito astral · revisión visual 03

**Fuente histórica R3 conservada.** La entrega vigente 0.1.11 conserva esta geometría/animación y usa el atlas de entidad [R6 aprobado](revisiones/revision_06/README.md), proyectado a los bloques. [Mapa de fuentes](../README.md). Este documento conserva el alcance artístico original de R3.

30 de noviembre de 2026. **R3 aprobada visualmente por el usuario; ejecución en juego Por validar.** La instrucción «Ya esta super bien ya puedes empezar a agregarlo al minecraft junto con sus mecanicas» autoriza continuar. Aplica el [feedback visual 02](../../docs/feedback/feedback_visual_meteorito_02.md); texturas, estructura y jerarquía corteza/núcleo permanecen congeladas. Integración posterior en el [candidato 0.1.0](../../addon/README.md), independiente de estas fuentes artísticas.

## Revisar

- [Presentación con vídeos y controles por fotograma](../../previews/meteorito/revision_03/index.html).
- [Descenso completo con sonido provisional](../../previews/meteorito/revision_03/caida_efectos.mp4), [impacto de cerca](../../previews/meteorito/revision_03/impacto_efectos.mp4) y [lámina de poses](../../previews/meteorito/revision_03/poses_caida.png).
- [Cráter y empuje: propuesta, evidencia y guion](../../docs/disenos/diseno_crater_controlado_revision_03.md).
- [Modelo editable](meteorito_astral.bbmodel) y [Blockbench web](../../previews/meteorito/revision_03/abrir_en_blockbench.html).
- [Comparativa de bloques aprobada](../../previews/meteorito/revision_02/comparativa_bloques.png), [fuente R2 conservada](revisiones/revision_02/meteorito_astral.bbmodel) y [presentación R2](../../previews/meteorito/revision_02/index.html).

## Movimiento

Descenso desde un anclaje a **48 bloques**, diagonal de 18 × 7 bloques y contacto a **1,6 s / F32** contando desde cero a 20 fps. Curva muestreada cada 0,05 s: con `u=t/1,6`, el desplazamiento restante es `1−0,55u−0,45u²`. Velocidad vertical de la curva ideal: 16,5 bloques/s al inicio y 43,5 al final; las claves reproducen su aproximación lineal por tramos. Es animación estilizada, no física del servidor.

Después del contacto, asiento artístico de seis bloques en 0,2 s, compresión vertical máxima de 5,5 %, cabeceo máximo de 1,5° y estabilización a 2,1 s. La toma permanece estable hasta 4 s. El encaje depende del suelo de la maqueta: profundidad final, acceso y colisiones reales necesitan la estructura sólida y su adaptador.

`animation.warland_meteor.caida` dura 4 s e incluye el golpe. `impacto` dura 1,2 s como alternativa; no disparar ambos a la vez. `pulso` conserva 4 s y su anclaje de reposo: el relevo desde Y local −6 deberá trasladar el anclaje o sustituir la entidad de forma coherente, no volver a Y=0 accidentalmente.

## Materiales y recursos

106 cubos, siete huesos y tres locators. Tamaño de reposo **149 × 144 × 154 unidades**, aproximadamente 9,31 × 9 × 9,63 bloques con salientes. Geometría, grupos, árbol y texturas incrustadas son idénticos a R2. Los PNG existentes se comprobaron por SHA-256 frente a [la base congelada](tools/congelado_revision_02.json). Solo se añadieron sprites de flash y escombro.

Atlas principal de 512×512; núcleo emisivo en la vista de estudio, corteza oscura y muestras de bloques 16×16. El material de previsualización no demuestra emisión o iluminación en el RP. El candidato 0.1.0 registra los bloques minables; aspecto y extracción real siguen pendientes del guion del usuario.

[Geometría exportada](exports/meteorito_astral.geo.json), [animaciones exportadas](exports/meteorito_astral.animation.json), siete efectos en `exports/particles/` y sus sprites en `exports/textures/particle/`. [Huellas de recursos](exports/huellas_recursos.json). Los identificadores siguen bajo `warland_meteor`; R3 es revisión artística, no versión de addon.

| Efecto | Presupuesto artístico |
|---|---|
| Humo de caída | 72/s durante 1,6 s; límite 180; vida 2,4 s. |
| Chispas de estela | 48/s durante 1,6 s; límite 96; vida 1,5 s. |
| Polvo de impacto | 88 partículas, vida 1,6 s. |
| Onda astral | 80 partículas, vida 0,8 s. |
| Flash | Una partícula, vida 0,18 s. |
| Humo de explosión | 64 partículas, vida 1,5 s. |
| Escombros | 44 partículas, vida 1,2 s; movimiento y giro visuales. |

No son entidades de objetos ni producen daño por sí mismos. La superposición de transparencias y este presupuesto **no están medidos en móvil**; el modo reducido se ensayará antes del paquete.

## Qué muestran los vídeos

La toma general contiene **80 fotogramas a 20 fps / 4 s**; se conserva además el fotograma final a 4,00 s. El detalle contiene 60 fotogramas / 3 s, empezando en t=1,30 s de la misma animación; su impacto está a 0,30 s. [Comprobación de codificación](../../previews/meteorito/revision_03/comprobacion_videos.json).

El modelo y sus poses son reales. La vista de partículas lee los JSON y aproxima sus trayectorias; no evalúa Molang completo ni reproduce exactamente el motor Bedrock. El terreno de radio 6,5 y fondo escalonado es una maqueta local que cambia de estado en T0, sin demostrar escrituras del mundo, accesos o recuperación.

Audio original sintetizado para la maqueta, con ataque a 1,6 s. No copia el vídeo de referencia ni reproduce muestras vanilla. La integración prevista usará `random.explode` y `beacon.deactivate`, verificados en las definiciones oficiales; volumen, alcance y sincronía siguen pendientes de juego. No hay pistas sonoras nativas exportadas ni entidad cliente que las enlace.

## Comprobaciones y límites

[Informe local R3](exports/comprobacion_local.json): 0 errores y 0 advertencias en árbol, nodos incluidos, cubos degenerados/piezas separadas, huesos animados, tiempos y separación durante animación. Muestreo a 60 Hz con suelo de referencia **−96 unidades / −6 bloques**, tolerancia 1,5 unidades. Mínimo de la pose a 1,8 s: −97,129 unidades; el pequeño sobrepaso es la compresión/cabeceo visual, no una prueba de colisión con el cráter.

Revisadas poses numéricas a 0; 0,8; 1,55; 1,6; 1,8; 2,1 y 4 s y fotogramas de vuelo/estallido/reposo. Atlas incrustados idénticos al PNG externo, 106 cubos exportados, locators y siete archivos de partículas resueltos. **Las comprobaciones locales no equivalen a validación del usuario.**

El exportador MCP omite las pistas de efectos y limita la caja visible al reposo. [completar_exportacion.py](tools/completar_exportacion.py) transcribe los efectos de la fuente y amplía la caja a **56×80 bloques, centro Y=28**, para la nueva trayectoria. Las convenciones de exportación Bedrock reflejan X; la selección de dirección del adaptador deberá tenerlo en cuenta.

No probado en Bedrock: partículas, audio, cámara, estructura minable, excavación, empuje/protección, inventario, limpieza, compatibilidad y FPS. No hay BP/RP desplegable ni `.mcaddon`, ni confirmaciones [PC], [móvil], [ind] o [multi]. No se ha vuelto a lanzar Blockbench de escritorio tras el fallo de R1; se entregan vistas locales y el editor web.

## Reproducir la entrega

1. Mantener intactos los materiales y geometría aprobados. Editar animaciones por MCP o Blockbench, sin escrituras simultáneas.
2. Exportar geometría y animación a `exports/` con MCP; ejecutar `python tools/completar_exportacion.py`.
3. Ejecutar `python tools/renderizar_secuencias.py caida_efectos` y `python tools/renderizar_secuencias.py impacto_efectos`.
4. Ejecutar `python tools/entregar_revision_03.py` para lámina, vídeos y audio de maqueta. El render usa la caché instalada de Blockbench MCP; no es una herramienta de runtime del addon.
5. Regenerar el informe local y el enlace del editor si cambia la fuente. No ejecutar los generadores R1/R2: son históricos y sobrescribirían materiales aprobados.

La fuente y herramientas R2 están archivadas en `revisiones/revision_02/`. El resto del addon espera tu aceptación del descenso, estallido y encaje de esta revisión.
