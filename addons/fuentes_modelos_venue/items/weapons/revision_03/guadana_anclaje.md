# Guadaña R3: agarre y tamaño propuestos

Estado: **Por validar en cliente**. El vídeo `test.mp4`, aproximadamente 112 s, muestra una herramienta corta y el gancho orientado hacia arriba. Se conserva íntegro el PNG aprobado; esta propuesta solo transforma su geometría en mano.

## Fuente y límites

El [ejemplo oficial de attachables](https://learn.microsoft.com/en-us/minecraft/creator/documents/attachables?view=minecraft-bedrock-stable) enlaza una herramienta `wrench` a `q.item_slot_to_bone_name(context.item_slot)`, con pivote `[0.1,19,-6]` y rotación X de 125°. Se reutiliza ese anclaje, **no se afirma que sea la transformación nativa del hacha**. El componente [render_offsets](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_render_offsets?view=minecraft-bedrock-stable) está obsoleto; por ello el tamaño se controla mediante geometría propia.

`tools/scythe_presentation.mjs` convierte los 179 píxeles opacos del PNG en cubos finos con UV del mismo píxel. Cada píxel mide 0.725 unidades de modelo (base propuesta 0.5 × escala 1.45); grosor 0.5. No añade una segunda animación de ataque: el binding hereda el movimiento de la mano/brazo. No modifica el jugador ni reutiliza la pose de lanza.

## Comprobación matemática del sentido

El centro del agarre se fija en el píxel `[8.5,22.5]`; el engaste se representa por `[18.5,10.5]` y la punta curva por `[26.5,20.5]`. Se proyecta el sprite al plano YZ, con alineación X de −45° y base X de 125°. Transformaciones positivas: sin espejo de textura ni escala negativa.

Diagrama de puntos en el plano local, con una hipótesis de brazo de −18°:

```text
                       Y (arriba)
                       ↑
 agarre (-6,19) •
                                      • engaste (5.09,16.68)
                                • punta (1.41,8.16)
                       └────────────────────────→ Z
```

La punta queda debajo del engaste tanto con brazo 0° como con −18°. El engaste avanza hacia +Z respecto al agarre. Esto verifica la orientación del modelo; **no certifica encuadre de primera persona ni distancia visual en la mano del cliente**. La escala base es una calibración propuesta, no una medida exportada del renderizador vanilla. Hay que mirar reposo y golpe en primera y tercera persona antes de considerarlo validado.

Comprobaciones locales: máscara 32×32; 179 cubos; ausencia de `attack_time` y referencias a lanza; orientación de los tres puntos en ambos ángulos; SHA del PNG sin cambios: `22d6cb10322dc562abb208187a6ce3d7d860d7fc5ab43f088c31ad4a36bdc964`. No se compiló ni desplegó desde esta revisión.
