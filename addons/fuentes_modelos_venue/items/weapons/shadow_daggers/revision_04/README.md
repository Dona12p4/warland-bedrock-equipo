# Dagas de Sombra · propuesta visual R4

**PROPUESTA · NO APROBADA · NO INTEGRADA.** Revisión creada el 2026-12-03 para que el usuario elija el aspecto antes de llevarlo al cliente. No modifica R1/R2/R3, generador del addon, BP/RP, estadísticas, paquetes ni servidor.

## Vistas para revisión

- [Pareja completa](propuesta_pareja.png): vista de estudio de las dos dagas.
- [Estudio conceptual FP](estudio_fp.png): ambas siluetas a los lados, centro libre. No es una captura de Minecraft ni reproduce el anclaje real de las manos.
- [Perfil y grosor](perfil.png): una daga aislada para examinar espesor y mango; la propuesta es siempre una pareja.
- [Abrir modelo en Blockbench web](abrir_blockbench.html), [editable Blockbench 5](dagas_propuesta.bbmodel) y [copia compatible con Blockbench 4](dagas_propuesta_blockbench4.bbmodel).

El render FP usa iluminación de estudio para que se distinga la textura. No añade emisión de luz ni altera el PNG. El perfil conserva el render anterior al ajuste exclusivo de UV frontal/posterior: geometría y caras laterales idénticas.

## Diseño propuesto

Pareja de la misma familia, espejada: hoja estrecha formada por tres tramos largos con curva suave y punta afilada; filo violeta fino, lomo oscuro, guardia pequeña y mango legible con cuatro bandas. No es una extrusión de cada fila dentada del sprite. Cada daga tiene 28 cubos; la pareja 56, aproximadamente 672 triángulos antes de cualquier descarte del motor.

Se conserva íntegro el atlas aprobado `../revision_01/shadow_daggers.png`. Las zonas frontales/posteriores de la hoja usan regiones multicolor opacas de ese atlas para recuperar contraste pixelado. No hay repintado, nueva textura ni cambio de colores del PNG. El resto de UV aporta filo, reflejos, guardia y empuñadura. Pivote local de agarre `[0,-2,0]`; grosor del cuerpo `0.38`, lomo `0.46`, mango de longitud `3.7` unidades de modelo.

## Qué se sabe del fallo de R3

**Pareja visible en primera persona R3: Falla [ind].** En el vídeo actualizado solo se ve una daga; el usuario confirma que la mano secundaria estaba vacía. Queda descartado que la ocultación fuese legítima por sostener otro objeto.

Por lectura, R3 condiciona la izquierda mediante `v.venue_daggers_left`, que combina contexto de slot, comprobación del ítem principal y `!c.owning_entity->q.is_item_equipped('off_hand')`. Además, usa raíces FP/TP distintas, selección por visibilidad y escala cero en la variante opuesta. La pose izquierda FP añade un desplazamiento compensado grande `[-4.843707,9.220573,12.220794]`, calculado suponiendo una matriz nativa de estudio. Ni esa matriz ni el resultado de Molang se han medido en el cliente del vídeo. **Causa exacta por confirmar:** representación/condición de visibilidad o encuadre, no inventario ocupado. No se afirma que R4 lo corrija en Minecraft.

Si se aprueba esta propuesta, recomiendo un único anclaje FP con ambas dagas como hijos en el mismo espacio y offsets laterales cortos; TP conservaría un anclaje por mano. Primero se comprobaría la visibilidad de las dos con offhand vacío y después la convivencia con escudo/mapa, sin reemplazar objetos, duplicar daño ni alterar el inventario. Esa integración no está hecha en R4.

## Fuente reproducible y comprobación

`construir_propuesta.py` produce `operaciones_mcp.json` y `diseno.json`. No exporta al addon. El modelo se creó/editó mediante MCP de Blockbench: formato Bedrock, textura R1 embebida y aplicación de esas operaciones. El clip `estudio_fp_conceptual` solo posiciona la pareja para la imagen conceptual. `dagas_propuesta.geo.json` es un export local de estudio con identificador exclusivo de propuesta, sin attachable ni bindings de cliente.

`comprobacion_mcp.json`: gates de jerarquía, nodos listados y cubos no degenerados, sin errores; self-tests detectan los defectos introducidos. `comprobacion_uv.json`: 336 caras revisadas con texeles opacos, PNG embebido idéntico a R1 y recuento de cubos. Estas comprobaciones automáticas no validan el comportamiento en Bedrock.

| Comprobación en juego tras aprobación e integración | Resultado inicial |
| --- | --- |
| Dos dagas visibles con mano secundaria vacía, FP | No probado |
| Mango bien agarrado, centro de la pantalla libre, FP | No probado |
| Una daga visual por mano, TP | No probado |
| Escudo/mapa real conservado y sin superposición incorrecta | No probado |
| Balanceo, ataque, cambio de ítem y habilidad | No probado |
