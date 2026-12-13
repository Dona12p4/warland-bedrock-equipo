# R8 · Guadaña FP ajustada desde captura

03/12/2026. Usuario autoriza corregir la inclinación restante; animaciones/partículas de las dos armas quedan para después de cerrar este ajuste.

[Proyecto Blockbench5](guadana.bbmodel) · [copia4](guadana_blockbench4.bbmodel) · [exportación/hash](exportacion.json). Único cambio de presentación respecto aR7: FP−140→−153°X en Blockbench (+153°X Bedrock). Geometría, PNG, grosor, agarre `[0,24,0]`, escala, posición y TP idénticos. Lanza permanece enR6.

## Evidencia y estimación

El [fotograma3s](../../../../evidencias/0.1.34/feedback_usuario/guadana_fp_03s.jpg) presenta eje aproximado(1008,520)→(1055,710): inclinación13,9°. El preset anterior predecía casi verticalidad y no reprodujo ese resultado. Se sustituye esa comprobación como criterio del ajuste.

[Estimación local](../../../../evidencias/0.1.35/estimacion_captura.json) y [cálculo](../../../../evidencias/0.1.35/calibracion_afin.py). El tramo visible del mango se estima en7–8texeles; dos brillos de punta aportan la dirección transversal. La aproximación afín da corrección nominal−13,62°; se adopta−13°. Variando extremos±2px, rango estimado−10,7..−17,4°. El encuadre nominal mantiene la cabeza dentro de1280×720; no se garantiza con otros FOV, movimientos ni durante el swing.

La homografía completa inicialmente ensayada falló los puntos de control del mango y se descartó. Los brillos pueden incluir caras laterales; no se presenta la aproximación afín como reconstrucción exacta de cámara. El [player FP oficial](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/animations/player_firstperson.animation.json) contiene transformaciones y balanceo adicionales; no se identifica su valor efectivo en esta captura ni se modifica player.

## Comprobación y límites

491pruebas pasan. El test comprueba conservación TP y que la corrección reduce la inclinación en la estimación local para7–8texeles, **no que el cliente esté validado**. [Gates/bounds](../../../../evidencias/0.1.35/blockbench_validaciones.json): FP y6,232..30,6/z−7,203..9,034 dentro de la caja vigente. Suelo de estudio−1000; detachment no aplicable a padres sin cubos.

[Comparación exacta con0.1.34](../../../../evidencias/0.1.35/cambios_paquete.json): solo FP140→153 y versión. Estado **Por validar**. Pendiente comprobar reposo, balanceo y golpe antes de mejorar animaciones/partículas.
