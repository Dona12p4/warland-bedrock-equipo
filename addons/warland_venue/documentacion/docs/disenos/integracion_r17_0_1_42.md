# Integración R17 y bloqueo de bloques en creativo · 0.1.42

3 de diciembre de2026. El usuario aprueba el vídeoR17: «Ahora si asi me encanta». Se integra exactamente la fuente aprobada. Ante «ya tienes lo de porque rompia bloques arreglado?» se comunica el estado real: preparada pero no instalada, y se incluye la corrección nativa para creativo. La solicitud previa pide comportamiento de arma vanilla. **R17 aprobada en vídeo; integración y bloqueo Por validar en cliente.**

## Cambios

- Guadaña: tumbar durante0,210s, barrer180° en horizontal durante0,210s y levantar/recuperar durante0,280s. Duración/cooldown0,70s desde la misma constante. FP/TP usan los offsets deR17; el generador añade la fase nativa `math.clamp(c.owning_entity->v.attack_time, 0, 1)` como antes.
- BP: se añade exclusivamente `minecraft:can_destroy_in_creative: {value:false}` a `warland_meteor:void_scythe`. Antes no declaraba ese componente. La [documentación oficial](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_can_destroy_in_creative?view=minecraft-bedrock-stable) confirma que controla la destrucción en creativo y requiere formato mínimo1.20.10; se conserva1.26.20. **No bloquea minería en supervivencia.** No se presenta como corrección general para todos los modos.
- No se añade un interceptor de minería por script ni se cambia la etiqueta/encantabilidad de hacha. Daño, durabilidad, reparación, forja y habilidades mantienen su contenido previo.

[Vídeo aprobado](../../previews/armas/revision_17/revision_guadana_r17.mp4) · [Cálculo de la trayectoria](../feedback/revision_guadana_r17.md). Los avisos «no integrada» dentro del vídeo/documento de estudio describen su fecha de creación; esta entrega registra su integración posterior.

## Preservación y verificación

501 pruebas pasan. Se comprueban JSON, IDs BP/RP y hashes de exportación. La suite recompone matrices del JSON generado para comprobar que la hoja/mango se mantienen horizontales durante el cruce y que este cubre180°, sin invertir dirección. Verifica extremos cero, reposos exactos, fuenteR17 integrada sin otros ajustes, arte anterior intacto y BP igual a la propuesta excepto el nuevo componente esperado.

[Comparación exacta con0.1.41](../../evidencias/0.1.42/cambios_paquete.json): cambian solo BP de Guadaña, animación de Guadaña y tres archivos de versión. Otros151 archivos idénticos. Geometría, PNG, UV, attachables, Lanza, partículas/sonidos y todos los scripts de combate idénticos. Sigue el barrido de script dependiente del daño principal: hasta2 secundarios×4; Marchitamiento principal si estaba imbuida; selección previa intacta. No hay hitbox nueva ni selección por lado izquierdo.

La prueba de categoría personalizada de0.1.40 permanece como antecedente; no se vuelve a presentar como nueva ni acredita spam. Las pruebas automáticas no validan apariencia, bloqueo creativo en cliente ni móvil. Forja personal/Hito0A y Arco/Dagas siguen pendientes.

## Prueba breve · un jugador

Usar la guadaña existente; no hace falta repetir la forja. Registrar dispositivo, versión y modo gráfico. Si aparece un aviso, copiarlo literalmente.

| Caso | Resultado esperado | Resultado inicial |
|---|---|---|
| Creativo: tocar/mantener golpe sobre tierra, madera y cristal | Los bloques permanecen | No probado |
| Creativo: golpear un mob | Ataque y daño nativos se conservan | No probado |
| FP: un ataque al aire | Tumbar, barrer180°, recuperar reposo; comprobar combinación con brazo vanilla | No probado |
| Toques rápidos / mantener pulsado en móvil | Cadencia0,70s limita, sin reinicios ni pose colgada | No probado |
| Cambiar de ítem a mitad y volver; TP breve | Sin pose residual, reposo/agarre conservados | No probado |

No se exige supervivencia para validar el bloqueo creativo; el componente no altera ese modo. Si el usuario quiere prohibición de minería también allí, el alcance requiere una corrección adicional. Ningún hito se marca Hecho.

## Archivos

`addon/tools/equipment_assets.mjs` seleccionaR17 y añade el componente. `addon/tests/equipment_assets.test.js` adapta pruebas a la media vuelta horizontal e incorpora regresión de bloques. package.json/lock, BP/RPmanifiestos, scripts/config/Version.js y release_manifest actualizan entrega. Cambios funcionales generados: items/void_scythe.json y animations/void_scythe.animation.json. FuentesR17 y revisiones anteriores permanecen intactas. Nuevos paquete/SHA0.1.42, esta documentación y evidencias; copias de Venue de servidores sincronizadas al instalar.
