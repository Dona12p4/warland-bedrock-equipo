# R7 · Guadaña en primera persona

03/12/2026. Usuario acepta Lanza y Guadaña TP de0.1.33; solicita completar Guadaña FP. [Vídeo y prueba breve](../../../../docs/feedback/revision_armas_0_1_33.md).

[Proyecto Blockbench5](guadana.bbmodel) · [copia4](guadana_blockbench4.bbmodel) · [exportación/hash](exportacion.json). Geometría179cubos, espesor, PNG, agarre y TP son idénticos aR6. Único cambio de presentación: pose FP−120→−140°X en Blockbench, exportada como+140°X en Bedrock. Lanza sigue usando los archivos R6.

La vista ortográfica anterior no representaba la inclinación aparente en perspectiva. Se revisa con el [preset oficial de attachables de Blockbench](https://raw.githubusercontent.com/JannisX11/blockbench/master/js/formats/bedrock/attachable_preview.js): transformación ZYX(−95,45,115), posición(−20,21,0), cámara(0,19,−40) hacia(0,16,0). Proyectando dos puntos del eje del mango resulta inclinación anterior−16,07° y nueva−0,10° respecto a vertical. Es un cálculo del preset, **no una medición ni garantía del cliente**; FOV, balanceo y ataque deben observarse en juego.

El test reproduce inclinación anterior>10° y exige nueva<2°, manteniendo la pose TP idéntica. [Muestreo/gates](../../../../evidencias/0.1.34/blockbench_validaciones.json): bounds FP y6,125..30,639/z−9,665..5,943 dentro de la caja vigente. Suelo de estudio−1000 y detachment no aplicable a padres vacíos; no se atribuyen al agarre del cliente.

Estado **Por validar**;491pruebas automáticas pasan. Sin nuevas mecánicas, texturas ni interruptores.
