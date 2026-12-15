# Venue · revisión visual R4 / entrega 0.1.10

2 de diciembre de 2026. **0.1.10 instalada a las 13:55 del 02/12/2026; Por validar visualmente.** El usuario pidió centrarse en el aspecto del meteorito y dejó en espera inventario, PvP y compatibilidad de partido. Esta revisión desarrolla ese encargo sobre el diseño existente; no abre nuevas mecánicas, equipamiento ni lore.

## Referencias leídas

- [Moodboard](../../referencias/moodboard.jpeg): placas de pizarra, fracturas de distinta escala, contraste entre corteza apagada y mineral violeta/cian, humo pixelado y chispas.
- [Vídeo Gemini nuevo](../../referencias/gemini_generated_video_b1998c8c.mp4): 10,0267 s, 1280×720, 24 fps del archivo. [Contacto temporal](../../previews/meteorito/revision_04/analisis_referencia/video_contacto.jpg). Masa compacta, grietas principales legibles, estela concentrada y polvo que permite reconocer pronto los restos. La imagen es generada; no demuestra render, iluminación ni rendimiento de Bedrock.
- Las revisiones visuales 01/02 y el modelo R3 conservan su historia y archivos. El encargo actual autoriza revisar sus materiales. Las decisiones posteriores de daño, cráter, cámara y distancia siguen vigentes.

## Dirección de arte

La prioridad es compartir lenguaje de materiales entre entidad y cuerpo minable. En 0.1.9 la entidad usa el atlas R3 y el bloque de corteza tiene otra textura: esa discontinuidad existe en los archivos. La nueva corteza tendrá placas amplias, sombras en las fracturas y aristas fragmentadas; el núcleo concentrará violeta con ramas cian. Mantener píxeles nítidos, resolución 16×16 de bloques y atlas 512×512, sin filtros suaves ni brillo uniforme en toda la roca.

La primera prueba de textura produjo demasiado patrón repetido sobre el cuerpo. Se conserva como iteración de trabajo; la segunda redujo contraste y detalle antes de la entrega. Comparaciones con igual cámara y luz, tanto en entidad como en las 335 celdas reales del ensayo de pendiente de 0.1.9.

La geometría, UV, siete huesos, 106 cubos, animaciones y trayectoria se conservan. El paso a bloques pierde los salientes menores de una celda: compartir material reduce el salto, pero no demuestra una sustitución invisible. La grieta única del vídeo tampoco puede atravesar arbitrariamente todos los bloques finales con una sola textura repetida; no se añaden variantes de estado ni mineral para fingir esa continuidad.

El anillo seco de basalto/pizarra conserva su distribución y profundidad máxima 3. La referencia incluye fuego naranja; se mantiene la paleta fría acordada y no se añaden fuego real, objetos ni recompensa.

## Partículas

Cuatro efectos derivados reciben ajustes de tamaño, vida, color y forma de emisión: estela más estrecha, chispas violeta/cian, polvo de relevo en anillo bajo y cobertura final más breve. Se conservan cantidades, momentos de invocación, velocidades y dinámica. [Valores y procedencia](../../models_src/meteorito/revisiones/revision_04/particulas/README.md).

Hecho de código: V3 emite hasta 30 tandas de estela en 3 s, con siete partículas de humo y cinco chispas cada una. El polvo de relevo actual puede permanecer nominalmente hasta impacto +4,8 s; la propuesta limita su última emisión a +3,85 s. Es una cuenta del calendario ideal, no una medición en cliente. Se conserva el regreso de cámara de la 0.1.9.

Las máscaras de humo y estrella existentes ya son pixeladas. El visor histórico usa la animación R3 de 1,6 s y no acredita V3. La nueva comparación de efectos deberá usar los JSON y calendario actuales y rotularse como aproximación local; no simula toda la iluminación/transparencia de Bedrock.

## Alcance técnico y entrega

Esfuerzo **medio**. MVP visual: materiales coherentes y polvo que despeja la silueta. Fuente R4 separada; R3 y paquetes anteriores permanecen inmutables. Se verificará igualdad de lógica compilada salvo versión, ShapeData, TrajectoryData, geometría, animaciones, audio, BP de bloques/entidades/loot y UUID. Núcleo total 24, emisión de luz 8, minado, daño, cámara, selección y persistencia conservan sus definiciones.

No se añade interruptor de mecánica: los cambios son recursos visuales y la referencia anterior queda archivada. La entrega se compiló, empaquetó e instaló completa, con 97 archivos idénticos en las tres copias. [Verificación](../../evidencias/0.1.10/entrega_verificada.json). Los resultados BDS de terreno de 0.1.9 se citan como antecedentes, no como pruebas ejecutadas de nuevo. Tipos, 259 pruebas existentes, vínculos de recursos y auditoría de diferencias acotadas pasan. Solo tres PNG, cuatro efectos y archivos de versión cambian; aspecto y FPS requieren revisión humana.

## Revisión humana única

Un operador, con otro observador opcional, graba una caída, el relevo y un acercamiento a los restos; si puede, compara luz diurna y nocturna. Revisar lectura de las placas a distancia, fuerza violeta/cian, estela, polvo que deja ver el cuerpo y continuidad al pasar a bloques. No hace falta repetir los lotes de inventario/PvP para juzgar estos materiales. Resultado inicial **No probado**; registrar Pasa / Falla / Rechazo conservador / No probado, dispositivo, versión y avisos exactos si aparecen. Los textos del juego no cambian.

Pendientes: aceptación estética del usuario y comportamiento en cliente, especialmente material emisivo de la entidad (por hueso) frente al render de estudio (por cara). Mapas emisivo/MER de autoría no implican un pipeline PBR nuevo en Bedrock. Ningún hito Hecho.
