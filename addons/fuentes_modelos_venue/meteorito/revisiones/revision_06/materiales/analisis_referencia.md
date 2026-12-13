# R6 · lectura de materiales de `referenicas.mp4`

**Solo dirección de materiales; no aprobación ni validación.** Se conserva la forma aprobada del meteorito. No se copiarán la esfera, el cubo, sus proporciones, la animación de transformación ni el cambio global de violeta a cian del vídeo.

## Hechos observados

Archivo: `venue/referencias/referenicas.mp4`. Duración 10,026667 s, resolución 1280×720 y 24 fps declarados. Se revisó contacto de un fotograma por segundo y vistas ampliadas de 1, 4 y 6 s. Es una referencia visual, no una captura verificada de Bedrock.

- **0–3 s:** superficies carbón/pizarra fría. Fragmentos grandes con interiores oscuros relativamente tranquilos, bordes angulosos grises y algunas grietas violetas estrechas. El brillo no cubre toda la corteza.
- **4 s:** se aprecia grano mineral en las caras superiores y una red de separaciones violetas. La iluminación de estudio acentúa los labios; no puede atribuirse todo el relieve a textura plana.
- **5–9 s:** canales cian irregulares delimitan varias islas oscuras. Los canales presentan borde saturado, eje claro y variación de anchura. Hay halos, destellos y reflejos de luz; estos efectos exceden el alcance de cambiar texturas.

## Comparación con R5

R5 recuperó grano y contraste frente a R4, pero distribuye fragmentos pequeños con frecuencia casi uniforme. Sobre las caras grandes del modelo, el detalle compite con las grietas principales y revela el tile repetido. La referencia usa una jerarquía más clara: grandes placas, fracturas principales y grano subordinado.

El núcleo R5 se lee como un trazo ramificado tipo Y. La referencia se parece más a canales que separan islas minerales; ese principio puede reinterpretarse sin copiar su diseño ni cambiar la forma.

## Dirección acordada con coordinación

1. **Corteza:** carbón/pizarra fría; caras interiores tranquilas y labios quebrados de gris medio. Grano agrupado secundario de bajo contraste, con zonas de descanso. Evitar tanto planos totalmente lisos como ruido homogéneo.
2. **Atlas:** conservar las proyecciones y UV; aprovechar el campo de fracturas 3D existente para distribuir placas de escala mayor, que atraviesen varias celdas. No repetir el tile 16×16 como sello en toda la entidad. Grano y biseles comparten paleta con el bloque.
3. **Grietas de corteza:** oscuras con vena violeta tenue selectiva; sin convertirlas en material emisivo ni bordear todas las placas con luz.
4. **Núcleo:** red irregular que delimite 2–3 islas oscuras. Violeta dominante, cian como acento secundario y puntos claros limitados. No otro trazo Y central ni inversión de color con el tiempo.
5. **Escala:** bloque 16×16 y atlas 512×512; densidad de píxel intacta. La adaptación al tamaño requiere un dibujo propio, no reducir un fotograma del vídeo.

Paleta inicial interpretada, sujeta a la muestra: sombras carbón `#171922`/`#252832`, cuerpo pizarra `#343945`/`#424855`, labios `#59606D`; violeta apagado `#493158`, núcleo `#8B43C4`/`#D9A8F5`; acentos cian `#087D7D`/`#57E8D4`. No son colores medidos del vídeo ni una decisión final del usuario.

## Límites de esta revisión

No se cambia geometría, animación, número de núcleos, estados, identificadores, luz emitida, loot ni runtime. El atlas, el núcleo y la corteza propuestos vivirán solo en `revision_06/materiales/`. R3/R4/R5 y el addon instalado se conservarán.

El sombreado y glow de la referencia no garantizan el mismo resultado en Minecraft. Antes de aplicar nada al juego se requiere muestra, render sobre la forma aprobada, moodboard y minivídeo para que el usuario decida. El vídeo no justifica partículas nuevas ni reflejos dinámicos.
