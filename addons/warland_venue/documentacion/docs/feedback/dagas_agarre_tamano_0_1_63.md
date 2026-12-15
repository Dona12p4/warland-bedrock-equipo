# Dagas · agarre y tamaño 0.1.63

**Separación R7 valorada favorablemente por el usuario. Tamaño y agarre TP de 0.1.62: Falla [ind][PC]. Corrección instalada en 0.1.63, Por validar.** El usuario precisó «Demasiado pequeñas»; se aumenta el tamaño en ambas vistas conservando las posiciones FP.

## Evidencia y diagnóstico

Se revisó «Arma.mp4», actualizado el 4/12/2026, duración 46,166761 s. En el acercamiento a los 4 s la hoja emerge delante del antebrazo y el mango queda oculto. [Acercamiento](../../evidencias/0.1.63/tp_cerca.png), [contacto](../../evidencias/0.1.63/contacto.jpg), [registro](../../evidencias/0.1.63/feedback.json). Cliente exacto y FOV no especificados. La buena valoración de colocación no se extiende al agarre ni al tamaño.

El centro geométrico del mango ya coincide con el pivote del modelo; el problema no requiere modificar cubos. Ese pivote se enlaza al anclaje nativo del ítem, situado 3 unidades sobre el extremo inferior del brazo y en Z1, mientras el centro del brazo está en Z0. A escala 0,85 el mango mide 3,145 unidades, menos que el grosor de 4 del brazo. El centro de la guarda queda dentro del volumen del brazo en el estudio.

Se contrastaron las [geometrías oficiales](https://raw.githubusercontent.com/Mojang/bedrock-samples/main/resource_pack/models/mobs.json): Steve usa brazo 4×12×4 con origen Y12/anclaje Y15; Alex usa 3×12×4 con origen Y11,5/anclaje Y14,5. La «palma» es una zona de estudio aproximada del extremo inferior del brazo, no un hueso publicado por Minecraft. Se conserva X0 para que el ajuste no dependa exclusivamente del ancho de Alex.

## Ajuste R8

| Canal | 0.1.62 / R7 | 0.1.63 / R8 |
|---|---|---|
| Escala FP, ambas | 0,65 | **0,85** (+30,8 %) |
| Escala TP, ambas | 0,85 | **1,10** (+29,4 %) |
| Posición TP, ambas | `[0, 0, 0]` | **`[0, 1.679517, -0.655152]`** |

La posición se expresa en el espacio local del hueso de pose (X0 no necesita inversión al exportar). Se calcula como `inverse(Rx(-125°)) × [0, -1.5, -1]`: baja el centro del mango 1,5 unidades y lo adelanta una respecto al anclaje, compensando el padre inclinado. El aumento de tamaño mantiene ese centro fijo; no vuelve a empotrarlo por escalar desde la punta.

Con 1,10 el mango mide 4,07 unidades. En el modelo de estudio, su centro queda dentro de la zona de palma y el centro de la guarda pasa por delante de la cara frontal del brazo: aproximadamente Z−2,059 a la derecha y Z−2,297 a la izquierda, frente a la cara Z−2. Esto **no demuestra que todos los vértices queden libres para cualquier skin, postura o armadura**, ni sustituye la revisión del cliente.

Solo cambian **seis canales**: cuatro escalas y dos posiciones TP. Se conservan separación, altura y rotaciones FP de R7; orientación TP con filo abajo/punta delante; geometría R4, UV, PNG, pivotes, bindings, clip único y visibilidad R6. Dash de 5 s, daño, forja, partículas y otras armas permanecen intactos. No se agregan manos al recurso: los volúmenes de mano/antebrazo existen únicamente en las vistas de estudio.

La referencia anterior de media espada era aproximada; esta revisión responde a la preferencia posterior explícita por un tamaño mayor. [Fuente R8, cálculos y estudios](../../models_src/items/weapons/shadow_daggers/revision_08/README.md). R7 y los paquetes previos se conservan.

## Prueba visual única

Reconectar, aceptar el recurso actualizado y usar las Dagas existentes, inicialmente con secundaria vacía. No hace falta forjarlas ni repetir todas las mecánicas.

| Caso | Esperado | Resultado |
|---|---|---|
| FP reposo y caminar | Ambas más grandes, conservando su separación y el centro libre | No probado |
| TP frontal y lateral, cerca | Mano alrededor del mango; guarda delante de la mano, sin parecer que agarra la hoja | No probado |
| Un golpe y cambio FP → TP → FP | Conserva la presentación y vuelve a su postura | No probado |
| Equipar objeto real en secundaria y retirarlo | Objeto conservado, izquierda cosmética reaparece al vaciarla | No probado |

Registrar Pasa/Falla/Rechazo conservador/No probado, dispositivo, skin/ancho de brazos, cámara y FOV si se conoce. La visibilidad general de R6 sigue aceptada; los ajustes R8 quedan Por validar. Ningún hito Hecho. Escudo, forja personal, reconexión de primera pareja e Hito 0A continúan pendientes.

## Entrega técnica

623 pruebas pasan; 4 archivos cambiados y 178 idénticos a 0.1.62. 1878 protegidos intactos. Carga aislada y compartida sin errores nuevos. [Verificación](../../evidencias/0.1.63/entrega_verificada.json). El agarre/tamaño en cliente sigue No probado.
