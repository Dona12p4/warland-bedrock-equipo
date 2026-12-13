# R6 · poses de Guadaña y Lanza de geometría explícita

03/12/2026. Tras `Armas.mp4` actualizado (12,7465s), el usuario acepta textura/grosor de Guadaña y pide enderezar FP, orientar TP hacia fuera y corregir Lanza mediante Blockbench. Revisión anterior conservada enR5.

## Fuentes y exportación

- [Guadaña Blockbench5](guadana.bbmodel) y [copia4](guadana_blockbench4.bbmodel). Misma geometría179cubos, grosor1, PNG y anclaje `[0,24,0]` deR5. Cambian únicamente las poses.
- [Lanza Blockbench5](lanza.bbmodel) y [copia4](lanza_blockbench4.bbmodel).190prismas cerrados con espesor1; misma imagen1254 incrustada y mismos PNG usados por RP. Ninguna regeneración de texturas.
- [Hashes](exportacion.json) enlazan ambos modelos y sus exports. Generador verifica estos archivos antes de compilar.
- Los modelos `estudio_*` son vistas con presets/referencia, **no se empaquetan**. [Galería](../../../../previews/armas/revision_06/index.html).

## Guadaña

Pose FP pasa de−90 a−120°X en Blockbench (Bedrock+120°): el mango queda casi vertical en la proyección del preset. Pose TP pasa de0 a`[45,0,180]` en Blockbench (Bedrock`[-45,0,180]`): inclina el mango hacia delante y gira la hoja alrededor del eje del mango, alejando el gancho del jugador. No cambia el punto de agarre ni se añade animación del brazo. Swing heredado conservado.

El estudio TP ahora incluye cabeza, torso y brazo del [preset oficial](https://raw.githubusercontent.com/JannisX11/blockbench/master/js/formats/bedrock/attachable_preview.js), para comprobar orientación respecto a la persona. La textura de referencia es la oficial de Blockbench; no representa la skin del jugador. FP usa orientación del preset con encuadre automático ortográfico: no reproduce FOV ni posición exacta de cámara del cliente.

## Lanza

La0.1.32 produjo laterales huecos/deformados en el vídeo. El cálculo previo sobre `use_pixel_depth` no acreditaba su aspecto en Minecraft. Se retira `texture_mesh`; la causa interna concreta del render del motor no está demostrada.

La conversión usa el mismo plano de la [extrusión oficial de Blockbench](https://raw.githubusercontent.com/JannisX11/blockbench/master/js/outliner/types/texture_mesh.js): X−32..0, Y−0,5..0,5, Z0..32 en coordenadas de estudio. Hijo `spear_art` rotado`[0,45,90]`, exportado a`[0,-45,90]`. La raíz `spear` conserva binding y pivote nativos. Se exporta a cubos Bedrock soportados, sin polymesh ni entidades extra.

190rectángulos cubren exactamente140407píxeles con alfa>140, sin solapes. Es el umbral de contorno del conversor de Blockbench. Los11709píxeles semitransparentes de alfa1..140 no forman geometría; **el PNG sí permanece completo y byte a byte idéntico**. Frente/dorso conservan UV espaciales; error numérico máximo medido1,14e−13píxeles. Los cantos usan un texel opaco de la misma región, evitando tiras transparentes. [Comprobación](../../../../evidencias/0.1.33/conversion_lanza.json). El test comprueba cobertura, UV, espesor y cantos sobre el export final.

Las animaciones/controladores de juego siguen siendo los nativos completos, incluido ataque cinético. Los clips `study.spear.*` del proyecto son poses estáticas de estudio y **no se exportan al RP**. Caja visible6×8 desde la fuente cubre esas poses y el recorrido; no modifica alcance/daño.

## Resultado técnico y pendiente

[Validación Blockbench](../../../../evidencias/0.1.33/blockbench_validaciones.json), [poses Guadaña](../../../../evidencias/0.1.33/poses_guadana.json). Sin errores en gates ejecutados. Suelo a−1000 por tratarse de armas sostenidas; detachment no aplica a padres sin cubos. Esto no acredita colisiones ni uso en cliente.

491pruebas pasan. PNG y BP funcional idénticos a0.1.32; cambian geometría de Lanza y dos poses de Guadaña. Apariencia final, encuadre, swing en ambas perspectivas y coste de la textura1254 en móvil: **Por validar**. Ningún hito Hecho.
