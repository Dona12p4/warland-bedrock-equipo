# Dagas R10 — gesto legible y fase visual suave

Estado: **Por validar en cliente**. Revisión para el lote 0.1.65. R9 y anteriores permanecen intactas.

El vídeo `Arma.mp4` de 63,700074 s muestra que ambas dagas se desplazan juntas, una llega a verse de canto y después bajan fuera del cuadro antes de reaparecer. Añadir muestras no resolvería ese comportamiento: R9 ya tenía 65 muestras continuas. La causa exacta del desfase visible no está demostrada.

## Cambio acotado

Se conservan exactamente la geometría, los 112 cubos, sus UV, PNG, identificadores, formatos, todos los reposos FP/TP, tamaños, agarres y prioridad de la mano secundaria real. No hay cambios de daño, durabilidad, dash, cooldown de combate ni inventario. Las dos dagas participan visualmente en **un solo ataque nativo**, no en dos golpes adicionales.

La animación ahora prepara un corte corto, cruza ambas hojas en diagonal hacia dentro y recupera el reposo. La trayectoria se eleva durante el corte para que las hojas no queden bajo el borde de la pantalla.

| Parámetro | Valor |
|---|---|
| Preparación / corte / recuperación | 20 % / 30 % / 50 % |
| Desfase visual izquierdo | 0,06 de fase |
| FP preparación, giro en marco común | `[-6,-4,-10]` grados; signos Y/Z reflejados a izquierda |
| FP corte, giro en marco común | `[8,6,48]` grados; signos Y/Z reflejados a izquierda |
| FP preparación, desplazamiento | `[0.35,1,-0.10]` unidades; X reflejada a izquierda |
| FP corte, desplazamiento | `[-1.5,4.5,0.65]` unidades; X reflejada a izquierda |
| TP preparación → corte | pitch `+14 → -24` grados, arco total 38° |
| TP desplazamiento de agarre | Ninguno |
| Ganancia de compensación FP | 0,70, conservada de R9 |

La composición FP usa matrices en el marco común y Euler continuo, no sumas arbitrarias en los huesos heredados. TP usa el canal Euler Y con el signo por mano ya demostrado en R9: representa pitch en el marco del jugador y conserva el centro del mango. Se descartó yaw TP porque su descomposición cerca de ±90° producía cambios Euler grandes entre muestras. No se controla el brazo izquierdo del avatar: el attachable mueve su propia daga alrededor del mango.

## Una fase visual y escritores separados

`reloj.mjs` exporta `makeDaggersScripts(attackSeconds)`. El generador llama esa función con **DAGGERS_ATTACK_SECONDS**, la misma constante de cooldown/swing existente. No hay una segunda constante de duración. Con el valor vigente de 0,35 s, las fases derechas equivalen aproximadamente a 0,070 / 0,105 / 0,175 s; el desfase izquierdo es 0,021 s.

La fase pública `c.owning_entity->v.attack_time` inicia y cancela el gesto. La fase visual avanza por fotograma con `q.delta_time`; un retroceso pequeño de fase pública no reinicia el corte. Cambiar a otro ítem cancela el gesto.

Ambos clips usan **`anim_time_update: v.venue_daggers_phase`**:

- `compensation` escribe únicamente `daggers_fp_pose` (rotación, posición y escala).
- `hold` escribe las cuatro hojas FP/TP y sus escalas de visibilidad.

No hay dos escritores sobre un mismo hueso/canal. El RC conserva la ausencia de `part_visibility`. La plantilla `shadow_daggers.attachable.json` no contiene `scripts`; el generador los inyecta desde `reloj.mjs`. La plantilla no se debe copiar directamente al juego fuera de ese generador.

## Evidencia y límites

La auditoría de los recursos instalados del cliente 1.26.65.1 confirmó la fórmula del factor nativo `sin((1-attack_time)*180)`, la base FP y los pivotes usados en R9. Eso **no demuestra** que la lectura de fase del attachable y la evaluación del padre ocurran en el mismo instante.

El nuevo estudio usa un encuadre ortográfico **fijo**, calibrado sólo una vez al reposo (guardas aproximadamente a 25 % / 75 % del ancho y 82 % de altura). No reproduce el FOV, bobbing, skin, mano, movimiento de cámara ni evaluación de Molang del cliente. No reencuadra las dagas en cada fotograma.

- `estudio_fijo_comparativa.mp4`: ciclo ralentizado, cuatro escenarios en el mismo marco.
- `estudio_fijo_fase_00.png`, `_12.png`, `_30.png`, `_60.png`: reposo, preparación, corte y final.
- `estudio_fijo_metricas.json`: medidas por fotograma, incluidos desfases hipotéticos de ±1 tick.
- `estudio_fijo_resumen.json`: recorridos, orientación de caras y recorte.

El estudio evalúa **60 intervalos por ciclo** (`p=i/60`), no 60 fps físicos medidos: con duración vigente 0,35 s, cada muestra representa `dt_sim=0,35/60` s y el reloj avanza `dt_sim/0,35=1/60`. `max_frame_step_uv` es el paso entre muestras del estudio, no un salto medido a 60 fps. El MP4 reproduce esas muestras a 30 fps (un ciclo de unos 2 s, ralentizado).

Se simularon padre continuo y fase pública escalonada a 20 Hz **como hipótesis**, no como frecuencia medida en el cliente. Suavizar también la compensación, además del gesto, redujo el recorrido acumulado de las guardas de 1,86 a 0,83 derecha y 1,86 a 0,69 izquierda en coordenadas de pantalla. El peor salto de inicio de ese escenario sigue en 0,174 / 0,222 porque la primera fase positiva puede llegar tarde; no se oculta ese límite. Los escenarios con desfase fijo de ±1 tick siguen siendo un riesgo abierto.

En el caso continuo/continuo, el paso máximo por muestra es 0,020 / 0,016 y el coseno mínimo de la cara respecto a cámara es 0,750 / 0,955. En los escenarios del estudio ninguna hoja queda completamente fuera de cuadro, aunque una guarda puede salir parcialmente. Estas medidas no validan la animación real en Bedrock.

## Fuente y reproducción

1. Ejecutar `python calcular_ataque.py` dentro de esta carpeta. Copia de nuevo el BB de R9 y genera 65 muestras y operaciones; no ejecutar durante una edición manual del BB.
2. Leer el BB con `bbmodel_info` y aplicar `operaciones_mcp.json` mediante `bbmodel_edit`, en lotes de hasta 400 operaciones y encadenando `expected_revision`.
3. Ejecutar `python preparar_metadatos_bb.py`: añade los metadatos de fase no expuestos por la operación de edición.
4. Exportar con MCP a `blockbench.geo.json` y `blockbench.animation.json`.
5. Ejecutar `python finalizar_exportacion.py`. Exige geo idéntica a R9, copia `anim_time_update` desde BB (el codec MCP lo omite), conserva formato final 1.10.0 y actualiza hashes. `reloj.mjs` está incluido en `exportacion.files`.
6. Para reproducir el estudio fijo: `python renderizar_estudio.py` y `python componer_estudio.py`. Los fotogramas intermedios se guardan en `/tmp/venue65/render`; las imágenes, vídeo y métricas finales quedan aquí. El estudio usa el motor instalado de MCP, Three.js y las mismas muestras del modelo.

`reproducibilidad.json` acredita una segunda exportación MCP idéntica. `preservacion_r9.json` acredita los campos estructurales BB y los recursos geo/RC intactos. `fidelidad_r4.json` conserva la comprobación de las 28 piezas normalizadas por cada una de las cuatro copias.

`validacion_mcp.json` usa umbral geométrico fino 0,005 con self-test: cero errores/avisos y los tres fallos sembrados se detectan. El chequeo genérico de 0,2 avisó de 36 adornos delgados que ya existían en R4; se conserva en `validacion_mcp_umbral_generico.json`. No se engrosó la geometría para silenciarlo. Los avisos de suelo del chequeo animado no representan un suelo real: es un ítem sostenido y los clips se muestrearon por separado; las condiciones Molang de escala no las interpreta esa herramienta.

Los tests automáticos comprueban reposos exactos, continuidad, escritores, visibilidad, exportación, fidelidad y reloj. La validación FP/TP durante clics reales y en móvil sigue **No probado** hasta la prueba del usuario.
