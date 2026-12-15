# Dagas invisibles · revisión 0.1.61

**Resultado posterior:** el usuario confirma que ambas dagas se ven y el nuevo Arma.mp4 muestra FP/TP: **Pasa [ind][PC]** para recuperación de visibilidad. [Postura y tamaño siguientes](dagas_postura_tamano_0_1_62.md). Mano secundaria ocupada y móvil no confirmados en este vídeo.

**0.1.60: Falla [ind][PC] en el vídeo «Arma.mp4». Corrección instalada en 0.1.61, Por validar en cliente.** La aprobación del diseño R4 se conserva; no equivale a validar su presentación en juego.

## Evidencia

Vídeo actualizado el 4/12/2026, duración 31,766734 s. Entre 18 y 23 s se obtiene el arma en la forja, se selecciona y aparece su HUD, pero no se ve el modelo FP. A los 27 s tampoco aparece en TP y a los 30 s sigue ausente tras volver a FP. Cliente exacto y modo gráfico no se muestran; no se infieren de grabaciones antiguas. [Contacto](../../evidencias/0.1.61/arma_contacto.jpg), [FP](../../evidencias/0.1.61/fp_invisible.png), [TP](../../evidencias/0.1.61/tp_invisible.png).

La caché local descargada contiene Venue 0.1.60. Sus cuatro JSON de Dagas y el PNG coinciden byte a byte con el compilado entregado. Esto descarta archivos antiguos en esa copia, pero no constituye una traza de render del cliente. [Hashes y observaciones](../../evidencias/0.1.61/feedback_y_cache.json).

No se encontró evidencia de errores de contenido en el log local disponible, ni un ContentLog actual que identifique la causa. No se declara una causa única demostrada.

## Corrección acotada

R5 combina dos controles de ocultación sobre cada daga: `part_visibility` según cámara y escalas cero en el clip de la otra vista. La derecha visible de R3 no tenía esa combinación. Lanza y Guadaña aceptadas usan el controlador vanilla sin `part_visibility` propio.

R6 conserva la geometría, las texturas y las poses activas de R5. Usa **un único clip `hold` siempre activo**, con un único escritor por hueso. Cámara y ocupación de secundaria se calculan una vez en `pre_animation`; solo las escalas del clip seleccionan FP/TP y la izquierda cosmética. El controlador ya no tiene un segundo filtro `part_visibility`. No cambia los objetos reales ni el inventario.

La [documentación oficial de animaciones](https://mojang.github.io/bedrock-samples/Animations.html) admite escala y expresiones Molang; indica además que el esqueleto se reinicia por cuadro. No atribuimos el fallo a una escala «pegada» entre cámaras ni a un formato inválido sin evidencia. Eliminar la ocultación redundante es una corrección dirigida a la regresión, **pendiente de confirmación visual**.

Sin cambios en dash, recarga de 5 s, ataque, forja, PNG, UV, daño, otras armas ni Sports. R4/R5 y paquetes anteriores se conservan. [Fuente R6](../../models_src/items/weapons/shadow_daggers/revision_06/README.md).

## Una prueba visual breve

Usar las Dagas existentes; no hace falta forjar otras. Reconectar y aceptar el recurso actualizado. Dejar libre la mano secundaria al comenzar.

| Caso | Esperado | Resultado |
|---|---|---|
| FP, seleccionar Dagas | Dos dagas visibles, diseño aprobado y centro libre | No probado |
| Alternar FP → TP frontal/lateral → FP | Ambas presentes, sin copias superpuestas ni desaparición | No probado |
| Un golpe y cambio de ranura | Conserva presentación; al regresar reaparece la pareja | No probado |
| Equipar objeto real en secundaria y retirarlo | Solo la izquierda cosmética se oculta y reaparece; objeto conservado | No probado |

Registrar Pasa / Falla / Rechazo conservador / No probado, dispositivo, versión de cliente, cámara y contenido de secundaria. No hace falta repetir todo el combate por esta corrección de presentación. Ningún hito Hecho.

## Entrega técnica

621 pruebas pasan; 6 archivos cambiados y 176 idénticos respecto de 0.1.60. 1831 protegidos intactos. Carga aislada y compartida sin errores nuevos de contenido/script. Geometría, PNG y mecánicas sin cambios. [Verificación de entrega](../../evidencias/0.1.61/entrega_verificada.json). Esto no confirma la recuperación visual en cliente.
