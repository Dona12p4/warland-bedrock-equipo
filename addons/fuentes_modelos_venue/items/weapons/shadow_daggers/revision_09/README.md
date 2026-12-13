# Dagas R9 — agarre FP y corte doble visual

El usuario pidió un agarre FP parecido al de una espada y que ambas dagas participen visualmente al atacar. El `Arma.mp4` actualizado (14.0465 s, 19:29) también muestra que el swing nativo gira la pareja de canto y llega a sacar una daga del encuadre. R9 modifica sólo recursos de presentación; **movimiento y encuadre finales Por validar en cliente**.

Se conservan forma R4, geometría, UV, PNG, pivotes, bindings, prioridad de la secundaria real y el único clip `hold`. TP conserva exactamente su posición/rotación/escala de reposo R8. No cambia daño, cadencia, BP, dash, partículas, inventario ni otras armas. El corte doble es **un efecto visual del mismo ataque nativo**, no dos impactos de gameplay.

## Reposo

Valores Blockbench:

| Rama | Posición | Rotación | Escala |
|---|---|---|---|
| FP derecha | `[1.5,-0.5,0]` | `[15.069291,0,23]` | `0.95` |
| FP izquierda | `[-20.5,-0.5,0]` | `[15.069291,0,-23]` | `0.95` |
| TP derecha | `[0,1.679517,-0.655152]` | `[90,-83,-90]` | `1.1` |
| TP izquierda | `[0,1.679517,-0.655152]` | `[90,65,90]` | `1.1` |

FP baja ambos mangos 1.5 unidades respecto de R8, mantiene la separación y aumenta ligeramente la escala de 0.85 a 0.95. La inclinación hacia el centro pasa de 15.62° a 23°. No se rediseña ni gira la textura.

## Un único ataque y una única fase

El attachable lee `c.owning_entity->v.attack_time`, declarado público por [el recurso oficial de player](https://raw.githubusercontent.com/Mojang/bedrock-samples/main/resource_pack/entity/player.entity.json), y lo limita a `[0,1]`. `hold.anim_time_update` utiliza esa fase directamente. **No hay reloj propio, acumulador de delta_time, alternancia ni cooldown nuevo.**

Las curvas se generan con smoothstep, se hornean en 65 muestras y vuelven exactamente a sus poses de reposo en p=0 y p=1. El editor usa snapping 64 para no reducir las muestras a 21 claves. Bedrock interpola las muestras; la duración real sigue siendo la del swing nativo, actualmente 0.35 s.

| Fase derecha | Fracción del ciclo | A 0.35 s, aproximadamente |
|---|---|---|
| Preparación | 0–20% | 0.070 s |
| Corte | 20–55% | 0.123 s |
| Recuperación | 55–100% | 0.158 s |

La izquierda empieza visualmente 8% del ciclo después (unos 28 ms) y comprime el movimiento restante para terminar también en p=1. Ese desfase no cambia el momento ni la cantidad de daño.

- FP: las hojas preparan el corte abriéndose ligeramente y convergen hacia el centro; traslación local máxima de ataque por daga de aproximadamente 1.8 unidades lateral, 0.45 vertical y 0.7 de avance. Se compone la rotación en el marco común, no sumando ejes de huesos heredados a ciegas.
- TP: ambas dagas oscilan alrededor del centro del mango, de +18° en preparación a −4° en el corte, y regresan. La posición de cada mango permanece exactamente R8 durante todo el ciclo. El brazo del avatar conserva su animación nativa; el attachable no sustituye el esqueleto de player.
- Un objeto real en la secundaria sigue ocultando la copia izquierda. No se transfiere a otra daga una animación o un golpe adicional.

## Atenuación FP estimada

Añadir sólo rotación local no abordaba el giro y desplazamiento del padre común observados en el vídeo. Por eso se atenúa parte del swing heredado únicamente en el marco FP de estas dagas.

La [animación oficial de primera persona](https://raw.githubusercontent.com/Mojang/bedrock-samples/main/resource_pack/animations/player_firstperson.animation.json) define sus transformaciones usando `first_person_item_rotation_factor`, que es privado. **No se consulta esa variable privada.** Para el estudio y la compensación se supone `f = sin(180 × attack_time)`; no se ha demostrado que ese factor coincida exactamente con el cliente del usuario. Es una aproximación verificable mediante la siguiente prueba en Bedrock, no una cancelación exacta garantizada.

Se reconstruye el padre estimado desde sus fórmulas oficiales. Se retiene el 30% de su movimiento de ataque, con una única intensidad de compensación `GAIN = 0.70` en `calcular_ataque.py`. No se retira el bob de caminar ni se cambia player globalmente.

Con matrices Blockbench `Rz × Ry × Rx`:

- `G`: agarre Rx(−125°).
- `R(p)`: padre FP base `[-95,45,115]` más el swing estimado.
- `Rres(p)`: la misma base más 30% del swing estimado; no se escala la pose base completa.
- `d(p)`: traslación del ataque, excluyendo la constante privada de brazo corto.
- `h=[1,-7,0]`: distancia del pivote del brazo al locator, después de la pose FP vanilla.
- `C0`, `q0`: rotación y posición de reposo del marco común.

```text
C(p) = inverse(G) × inverse(R(p)) × Rres(p) × G × C0
q(p) = inverse(G) × (inverse(R(p)) × (−GAIN*d(p) + Rres(p)*(h+G*q0)) − h)
```

El cálculo compensa orientación **y** desplazamiento del locator alrededor del brazo. Euler se desenvuelve respecto de la muestra anterior para evitar saltos ±180°. En los extremos se asigna el reposo literal, sin depender del error numérico de sin(180°).

Los límites de seguridad de generación son 75° por componente y 12 unidades por componente; ninguna muestra alcanza esos límites. Máximos calculados del marco compensador: rotación ≈`[4.86,46.13,14.05]°`, posición ≈`[7.33,6.51,3.77]` unidades. Son correcciones en el marco heredado, no desplazamientos de esas magnitudes en pantalla.

## Estudios de Blockbench

Todos son renders de MCP Blockbench de la fuente, con cámara ortográfica y encuadre automático; **no son capturas del cliente ni demuestran que ambas dagas queden dentro del FOV real**.

| Archivo | Contenido |
|---|---|
| `fp_reposo.png`, `fp_final.png` | Reposo y final; PNG idénticos byte a byte. |
| `fp_antes_preparacion.png`, `fp_despues_preparacion.png` | p=0.20, antes/después con el mismo padre nativo supuesto. |
| `fp_antes_corte.png`, `fp_despues_corte.png` | p=0.55, giro heredado frente al corte doble atenuado. |
| `tp_preparacion.png`, `tp_corte.png`, `tp_final.png` | Corte de ambas dagas alrededor de sus mangos, con mano/antebrazo aproximados. |

FP incluye la animación del padre estimado; así el estudio no elimina silenciosamente el movimiento que originó el problema. TP muestra el movimiento local de las dagas con manos de referencia, sin simular toda la animación nativa del avatar. Los volúmenes y materiales de referencia no se empaquetan.

## Fuente y reproducción

- `calcular_ataque.py`: parámetros, matrices, curvas y muestras; genera `presentacion.json`, `muestras_ataque.json` y `operaciones_mcp.json`.
- `dagas.bbmodel`: copia R8 con cambios aplicados mediante MCP real. `dagas_blockbench4.bbmodel`: copia compatible con Blockbench 4.x.
- `preparar_metadatos_bb.py`: configura snapping64 y `anim_time_update` en la fuente, campos no expuestos por la operación de edición MCP usada.
- `blockbench.geo.json`, `blockbench.animation.json`: exportación directa MCP. La geometría sigue siendo byte idéntica a R8.
- `finalizar_exportacion.py`: mantiene formato de animación 1.10.0 y copia explícitamente `anim_time_update` desde `.bbmodel` al recurso final, porque el exportador MCP lo omite. No inventa otro reloj.
- `shadow_daggers.*.json`: recursos fuente del generador; sólo cambian animación y attachable frente a R8. Geometría/controlador/PNG intactos.
- `preservacion_r8.json`, `fidelidad_r4.json`, `validacion_mcp.json`, `reproducibilidad.json`, `exportacion.json`: preservación, comprobaciones y hashes.
- `preparar_estudios.py`, `operaciones_estudios_mcp.json`, `estudio_*.bbmodel`: reproducción de los estudios.

Secuencia sobre una revisión nueva: copiar R8; ejecutar `calcular_ataque.py` y `preparar_metadatos_bb.py`; aplicar las 527 operaciones MCP en dos lotes (máximo 500 por llamada); exportar geometría y animación con MCP; ejecutar `finalizar_exportacion.py`. Para estudios, ejecutar su preparador y aplicar sus operaciones antes de renderizar `hold` en las fases indicadas.

La segunda exportación MCP de geometría/animación es idéntica byte a byte. Después de aplicar el puente explícito de fase, también coincide exactamente la animación final del RP.

## Comprobaciones y prueba pendiente

Pruebas específicas: **15/15**, incluyendo fase pública única, reposo TP exacto R8, offsets nulos en extremos, participación de ambas dagas, selección de cámara/secundaria, conservación de geometría/UV y continuidad entre muestras. La reconstrucción dinámica del padre estimado se contrastó además en una auditoría matemática independiente. MCP: **0 errores / 0 avisos**. Estos resultados no validan el comportamiento del cliente ni la hipótesis sobre el factor privado.

| Prueba breve | Esperado | Estado |
|---|---|---|
| FP en reposo | Mangos inclinados hacia las esquinas, aumento moderado, centro libre. | No probado |
| Un golpe y spam normal | Ambas dagas hacen el corte y regresan; no giran de canto ni salen persistentemente del encuadre. | No probado |
| Cambiar ítem a mitad | Sin animación ni fase colgadas al volver. | No probado |
| TP frontal/lateral | Participan ambas dagas y conservan el centro del agarre. | No probado |
| Secundaria vacía/ocupada | Prioridad del objeto real sin regresión. | No probado |

Registrar dispositivo, cliente, cámara/FOV y resultado exacto. Estado final: **Por validar**.
