# Venue 0.1.9 · caída, forma y lectura del impacto

Estado: **Por validar en cliente; 0.1.9 instalada el 02/12/2026 a las 02:40**. Formación al impacto ON y opción B con profundidad máxima 3 y 24 núcleos totales aprobados expresamente por el usuario el 02/12/2026. El respaldo OFF conserva la formación de 0.1.8. Ningún hito Hecho.

## Evidencia y alcance acordado

Feedback crater.mp4 (`Feedback crater.mp4`, original no disponible en la carpeta actual): 145,450068 s, 1920×1080 y 120 fps del archivo; no determina dispositivo ni FPS percibido. [Contacto temporal](../../evidencias/revision_0_1_9/contacto_5s.jpg). Entre aproximadamente 20 y 63 s la toma está quieta sobre los árboles. Los acercamientos posteriores muestran masa negra escalonada y copas por encima; la retirada deja la depresión.

[Documento del diseñador](../feedback/feedback_in_game_y_ajustes_v0_1_9.md) e [imagen conceptual](../../referencias/Gemini_Generated_Image_fi1zk2fi1zk2fi1z.jpeg) incorporados como requisitos de experiencia. La frase «validación positiva» pertenece al diseñador; no cierra hitos ni sustituye las confirmaciones del usuario. La imagen generada orienta color y composición; no es una captura de una implementación comprobada.

La auditoría del ayudante encontró en el servidor compartido una construcción de 42,851 s y un relevo de 0,508 s. No hay contaje de celdas/TPS de ese evento para repartir las causas de ese tiempo. El código retenía la cámara hasta la última celda. [Informe](../../evidencias/revision_0_1_9/auditoria_ayudante.md).

## Formación y cámara

La nueva variante ordena cada destino final según el paso del volumen de la entidad por esa celda. Conserva el orden descendente de cada columna para no retirar primero un apoyo superior. Empieza a escribir durante la caída, dentro de la huella y las muestras verificadas. El anillo del cráter no atravesado por el cuerpo se habilita al contacto. Un único `before` y un único destino final por coordenada: roca donde debe quedar cuerpo, aire/líquido donde debe quedar hueco.

Es un barrido geométrico aproximado, acotado al plan; no utiliza una explosión vanilla ni permiso para destruir todo lo que exista a lo largo de los 120 bloques de altura. Mantiene guardias de contenedores/datos, apoyo ocupado y 32 operaciones de mundo por tick. Una cola grande o bloqueada puede seguir formando restos después de devolver la cámara; no se finge que todo terminó.

La toma vuelve **80 ticks después del contacto**, nominalmente 4 s a 20 TPS, aunque falten bloques. Se mantiene el regreso recuperable con reintentos y sin reenganchar al jugador. Las coordenadas aproximadas se publican una sola vez al solicitar ese regreso; su marca persiste antes del anuncio. El sello y los 30 minutos comienzan cuando la formación se confirma, como antes. No se cambia la distancia aleatoria 128–256, altura, audio, daño o inventario.

Los mensajes de inicio y retorno de cámara se silencian en esta variante. Las coordenadas exactas del sitio automático requieren Diagnóstico ON y solo se envían a operadores. Avisos de fallo/recuperación y acciones administrativas conservan sus motivos. El flujo público mantiene «El firmamento se fractura…» y el anuncio aproximado.

## Volumen y opción B

La forma reutiliza los 335 vóxeles del modelo R3 con una sola traslación: caja 8×9×9. Las pendientes recortan la masa y conservan una componente conectada y apoyada; no desplazan cada columna a una altura diferente. El modelo animado, su atlas y su animación aprobados permanecen intactos.

Tres de los 24 núcleos se sitúan en caras laterales bajas expuestas cuando hay espacio; los otros 21 priorizan el interior. Si el recorte no ofrece tres posiciones seguras, no se añade mineral ni se retira terreno para inventarlas. Se conserva el sello y la herramienta requerida.

Hasta 24 piezas de basalto/pizarra vanilla sustituyen suelo seco ya expuesto a 1–2 columnas del cuerpo. No añaden excavación, relleno, fuego, minerales especiales ni otra recompensa de evento. Se omiten donde hay líquido, datos o contenedores. Tras confirmar, el anillo permanece como parte de la cicatriz; al cancelar antes, se restaura su suelo original. En agua/lava permanece la variante inundada, sin fabricar un borde seco.

La corteza del bloque recibe textura procedural 16×16 propia: biseles discontinuos gris pizarra y cinco texelas de fisura violeta tenue, ocho colores opacos. [Muestra ampliada](../../evidencias/revision_0_1_9/corteza_ampliada.png). No se cambia el atlas de la entidad R3. Su lectura de noche necesita prueba en cliente.

## Copas y seguridad

Si el plan corta troncos/hojas, realiza un sondeo adicional acotado: radio horizontal 2 y hasta 8 bloques por encima del material cortado, con halo de protección. Retira solo una componente conectada de la misma especie con hojas no persistentes. **En ese barrido adicional** conserva hojas colocadas/persistentes, madera pelada y construcciones reconocibles contiguas. La huella original sigue permitiendo destruir esos obstáculos por la autorización vigente. Inventarios, datos y bloques custom mantienen sus protecciones.

Los destinos adicionales se limitan a X/Z ±10 y Y hasta +20 respecto del centro; el halo se lee hasta ±11/+21. No amplía recursivamente la limpieza por todo el bosque. Un tronco vanilla colocado no revela su autoría: exigir hojas naturales conectadas reduce la ambigüedad, pero no demuestra origen. Copas fuera de estos límites o junto a datos protegidos pueden permanecer.

## Persistencia y coste

El diario anterior reenviaba el plan completo antes de cada bloque. La ruta nueva mantiene la base y guarda progreso pequeño en dos bancos: cursor, intención pendiente y cambios observados de hojas/huecos. El mismo puntero enlaza base y progreso; solo se muta mundo después de confirmar la intención. Cambios de fase consolidan un snapshot completo. La lectura verifica hashes, aplica el progreso y valida el estado; corrupción no adopta una base atrasada.

El esquema 2 se usa mientras existe un evento de esta variante para que un lector 0.1.8 se detenga en vez de ignorar el progreso nuevo. Sin evento vuelve a esquema 1. Eventos guardados anteriores conservan su forma, orden y políticas. El respaldo es el interruptor OFF en la entrega actual; no se debe sustituir el código por una versión antigua con una formación pendiente.

La reducción de bytes del diario está cubierta por prueba; no permite atribuir toda la espera anterior a persistencia ni garantiza TPS. El sondeo base sigue en 5.292 lecturas; árboles requieren muestras adicionales. La [API oficial de World](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/world?view=minecraft-bedrock-stable) admite propiedades persistentes, sin prometer un vaciado físico a disco por cada llamada. La [API de Dimension](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/dimension?view=minecraft-bedrock-stable) permite cambiar bloques y puede fallar con chunks descargados; se conserva la comprobación de lectura tras escritura.

## Comprobación y siguiente paso

Esfuerzo alto por la combinación de formación anticipada, recuperación incremental y vegetación. MVP del lote: una caída con cuerpo redondeado, cráter y retorno breve, cancelable antes del contacto y limpiable después.

259 pruebas automáticas y diez escenarios BDS aislados pasan en el compilado final. Incluyen cortes de guardado, corrupción, hoja que cambia y se pausa, escritura con lectura interrumpida, retorno con cola, forma rígida, anillo y copas. BDS comprobó cancelación/reinicio durante caída con escrituras reales, árbol alto, pendiente, acantilado, agua, lava, contenedor y cancelación/reinicio en construcción. Se conserva el primer fallo de recuperación de hojas y su corrección. [Evidencia y límites](../../evidencias/0.1.9/README.md).

Los 97 archivos coinciden entre compilado, paquete, servidor aislado e instalación compartida; Sports y R3 conservan sus huellas. [Entrega](../../evidencias/0.1.9/entrega_verificada.json). Cliente y rendimiento móvil siguen pendientes. [Guion único](../pruebas/PRUEBA_FORMACION_0_1_9.md).
