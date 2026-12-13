# Dagas R8 — tamaño y centro del agarre TP

En el `Arma.mp4` posterior a la 0.1.62 el usuario aceptó la mejora de posiciones, pero vio las dagas demasiado pequeñas y el mango oculto en el antebrazo. R8 conserva posiciones y rotaciones FP, orientación TP con filo abajo, forma R4 y selección de visibilidad R6. Sólo cambian **cuatro escalas y dos posiciones TP**. **Estado: Por validar en cliente.**

## Valores finales

| Ajuste | R7 | R8 |
|---|---|---|
| Escala FP, ambas dagas | 0.65 | **0.85** (+30.77%) |
| Escala TP, ambas dagas | 0.85 | **1.1** (+29.41%) |
| Posición TP, ambas dagas (Blockbench y Bedrock) | `[0,0,0]` | **`[0,1.679517,-0.655152]`** |

La posición tiene X cero, por lo que no cambia al convertirla al formato Bedrock. El resto de las poses permanece byte a byte en los canales correspondientes. Longitud del modelo transformado por la escala: FP **10.109248200** y TP **13.082556494** unidades. Se corrige el tamaño observado; no se afirma una proporción exacta respecto de la espada vanilla, cuya escala equipada nativa no está expuesta en los recursos consultados.

## Por qué se traslada el agarre

La geometría ya contiene un mango centrado en el pivote `[0,24,0]`; no era necesario mover cubos. El locator nativo de ítem no coincide con el centro de una palma aproximada: dejar el pivote allí colocaba el mango más alto y atrás, con la guarda dentro de la silueta del brazo.

Datos del [modelo oficial de jugadores](https://raw.githubusercontent.com/Mojang/bedrock-samples/main/resource_pack/models/entity/mobs.json), convertidos a Blockbench y relativos al locator:

| Volumen de brazo | Mínimo | Máximo |
|---|---|---|
| Alex/Slim derecha | `[-2,-3,-3]` | `[1,9,1]` |
| Alex/Slim izquierda | `[-1,-3,-3]` | `[2,9,1]` |
| Steve, ambos lados | `[-2,-3,-3]` | `[2,9,1]` |

Para estudiar el agarre se toma como **palma aproximada** el tramo inferior de tres unidades, Y `[-3,0]`. No es un hueso ni un volumen oficial separado. Su centro Y/Z es `[-1.5,-1]`. Se conserva X=0: centrado en Steve y descentrado sólo 0.5 unidades en Alex, dentro de ambas manos.

La traslación deseada, en ejes del brazo, es `[0,-1.5,-1]`. Como el hueso de pose hereda el agarre rotado `-125°` en X, se calcula:

```text
posición de pose = inverse(Rx(-125°)) × [0,-1.5,-1]
                 ≈ [0,1.679517,-0.655152]
```

La traslación se compensa contra el padre del hueso, sin aplicarle la rotación final de la hoja. Tras redondear, el centro del mango queda en `[0,-1.50000048,-1.00000003]` respecto al locator.

Con escala 1.1, el centro de la guarda queda frente al plano frontal de la mano (Z=-3): derecha Z≈**-3.059034**, izquierda Z≈**-3.296572**. La guarda se distingue fuera del agarre. Algunos vértices de la base de la hoja derecha quedan detrás de ese plano pero por debajo del borde de la palma, no dentro del volumen aproximado. Esta comprobación de vértices no equivale a una prueba volumétrica completa ni valida el binding real del cliente.

## Estudio antes/después

- `estudio_tp_antes.png`: pose/escala R7 con referencia de mano y antebrazo.
- `estudio_tp_despues.png`: R8 sobre la misma referencia.
- Palma beige: tres unidades inferiores del brazo. Antebrazo gris azulado: continuación de referencia. Son volúmenes aproximados para observar el agarre, no modelos de manos añadidos al addon.
- Se aplica la pose nativa de brazo de reposo usada en R7: 18° derecha y 0° izquierda. El movimiento real y el tipo de skin requieren prueba en Bedrock.
- Las vistas son ortográficas y con encuadre automático; no garantizan la escala final en pantalla.

`preparar_estudios.py` crea copias de R7 y R8 y materiales planos únicamente para estos volúmenes de estudio. `operaciones_estudios_mcp.json` contiene las operaciones MCP realmente aplicadas. **Los cubos y materiales de mano/antebrazo no existen en `dagas.bbmodel`, no se exportan al RP y no modifican el PNG de las dagas.**

## Archivos y reproducción

- `dagas.bbmodel`: fuente R7 copiada y editada con MCP Blockbench real. `dagas_blockbench4.bbmodel`: copia compatible con Blockbench 4.x.
- `preparar_revision.py`: constantes de escala y posición, metadatos y seis operaciones en `operaciones_mcp.json`.
- `blockbench.geo.json` / `blockbench.animation.json`: exportaciones MCP. `shadow_daggers.*.json`: recursos fuente para el generador.
- `finalizar_exportacion.py`: conserva geometría, attachable y render controller byte a byte desde R7; adapta sólo el formato de animación exportado a 1.10.0 como en las revisiones previas.
- `preservacion_r7.json`, `fidelidad_r4.json`, `validacion_mcp.json`, `reproducibilidad.json`, `exportacion.json`: evidencia de preservación y hashes.

Para reproducir: copiar R7 a otra revisión, ejecutar `preparar_revision.py`, aplicar sus operaciones con MCP `bbmodel_edit`, exportar geo y animación por MCP y ejecutar `finalizar_exportacion.py`. Para estudios, ejecutar `preparar_estudios.py`, aplicar sus operaciones y renderizar `hold` a t=0, three-quarter, ortográfico, studio.

Se conservan formatos 1.16.0 de geometría y 1.10.0 de animación/attachable/controller. No cambia BP, estadísticas, cooldown, dash, efectos, inventario ni otras armas. R1–R7 permanecen intactas.

## Comprobaciones

`node --test venue/addon/tests/daggers_assets.test.js`: **13/13**. Incluye los seis canales autorizados, geometría y recursos invariantes, visibilidad heredada, forma/UV/PNG R4, orientación del filo R7 y compensación del agarre. Comprueba el centro del mango dentro de los proxies Alex/Steve, centro de guarda delante de la mano y **104 vértices de hoja por lado fuera del proxy de palma**. No es una comprobación de intersección volumétrica completa ni un intérprete Molang.

MCP: **0 errores / 0 avisos**, autoensayos que discriminan defectos. La segunda exportación de geometría y animación es idéntica byte a byte.

| Prueba breve | Esperado | Estado |
|---|---|---|
| FP, reposo/moverse/atacar | Tamaño mayor, mismas posiciones y centro despejado. | No probado |
| TP frontal/lateral/cercana | Se reconoce la guarda fuera de la mano y el mango sujeto; la hoja no emerge del antebrazo. | No probado |
| FP→TP→FP, secundaria vacía/ocupada | Visibilidad y prioridad del objeto real sin regresión. | No probado |

Registrar dispositivo, skin, cámara y resultado Pasa/Falla/Rechazo conservador/No probado. El estado sigue **Por validar** hasta prueba del usuario.
