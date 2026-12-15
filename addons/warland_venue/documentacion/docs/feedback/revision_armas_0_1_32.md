# Armas actualizado · corrección 0.1.33

Fuente: `evidencias/Armas.mp4`, actualizado03/12 a las13:54, duración12,7465s,1920×1080. [Contacto conservado](../../evidencias/0.1.33/revision_video/contacto.jpg) · [Identificación/hash](../../evidencias/0.1.33/revision_video/fuente.json). Dispositivo de este vídeo: por confirmar.

**Pasa [ind] por aceptación del usuario:** textura y grosor de Guadaña. **Falla:** inclinación FP y orientación de la cabeza TP frente a la cara; Lanza con canto deformado y huecos visibles. Los segmentos0–5,5s muestran TP,6–10s FP Guadaña,10,5–12,7s Lanza. No se deduce validación de activas, forja, móvil o PvP regional.

R6 conserva geometría/textura/agarre de Guadaña y cambia las dos poses. Lanza sustituye extrusión automática por190prismas explícitos desde el contorno de la imagen aprobada, conserva PNG y animaciones nativas. [Fuente y límites](../../models_src/items/weapons/revision_06/README.md) · [Vistas Blockbench](../../previews/armas/revision_06/index.html).

Un ayudante analiza vídeo y prepara conversión geométrica en /tmp; coordinador revisa, integra en Blockbench, exporta, renderiza ambas perspectivas y verifica paquete.491pruebas pasan. **Estado: visual Por validar, A2 En desarrollo, sin hitos Hecho.**

## Prueba única breve

Una persona, cerca de1minuto, armas existentes y recursos0.1.33 descargados. No recibir muestras ni repetir forja.

| Orden | Acción | Esperado | Resultado |
|---|---|---|---|
| 1 | Guadaña en FP, después girar cámara alrededor en TP y dar un golpe | Mango más vertical en FP; cabeza delante y orientada hacia fuera en TP; agarre conservado | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 2 | Lanza en FP/TP, mirar canto, golpear y mantener usar | Mismo dibujo; volumen continuo sin ventanas laterales ni duplicación aparente; movimientos nativos conservados | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |

Registrar dispositivo, versión, modo gráfico, skin/tipo de brazo, qué había cerca y texto exacto de cualquier aviso. No hay textos nuevos. Este recorrido no valida los casos pendientes del guion completo.
