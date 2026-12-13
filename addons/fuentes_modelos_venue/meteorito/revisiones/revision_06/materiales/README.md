# Materiales R6 · tercera muestra para render

**Estado posterior: atlas `meteorito_astral.png` aprobado e integrado en 0.1.11; tiles `rock.png`/`core.png` del cuerpo comparativo rechazados.** Los párrafos siguientes registran cómo se produjo la propuesta. [Material integrado](../../../../../evidencias/0.1.11/materiales/criterio.md). [Análisis de la referencia y dirección acordada](analisis_referencia.md). Se tomó el lenguaje de materiales de `referenicas.mp4`, conservando la geometría aprobada y evitando copiar la esfera/cubo o su transformación.

El atlas principal emplea el campo de fracturas 3D de la fuente para organizar placas amplias. La segunda muestra abre los perímetros, introduce mordidas de 1–3 píxeles y bandas minerales de 4–10 píxeles en algunas placas. La rampa se neutraliza hacia carbón/pizarra, con menos azul. Los detalles interiores se agrupan y los labios se interrumpen en segmentos. La fila de muestras de salientes, situada en Y=304, usa fragmentos de 8–16 píxeles porque las UV de esas piezas solo extraen subregiones pequeñas. No se repite el tile 16×16 sobre todo el cuerpo.

La tercera muestra añade profundidad a los interiores que todavía quedaban lisos: grupos de un plano astillado grande y otro secundario, con bordes irregulares y contraste medio, separados por zonas tranquilas. Solo cambia la zona de cuerpo del atlas. La corteza 16×16, el núcleo y los mapas emisivos/MER permanecen byte a byte iguales a la segunda muestra; su estado previo se conserva en `iteracion_02/`.

La corteza del bloque se dibuja con tres fragmentos de distinto tamaño y uniones abiertas: se retira la retícula de rombos de la primera muestra. `iteracion_01/` conserva sus PNG, generador y metadatos sin sobrescribirlos. El generador archivado contiene rutas relativas de su posición original; no ejecutarlo dentro del archivo histórico.

El bloque de núcleo forma islas oscuras separadas por una red violeta con acentos cian. En las ventanas norte/este del atlas se usa esa distribución a mayor escala, conservando bordes de píxel nativos. La red se conserva; en la segunda muestra los máximos claros se reservan a nudos y el resto del cauce queda saturado, evitando una línea casi blanca completa. No se añade cambio de color temporal, halo, partículas o luz de escena.

## Archivos

- `rock.png`, `core.png`: muestras 16×16; `rock_16x.png`, `core_16x.png`: ampliaciones nearest.
- `meteorito_astral.png`: atlas 512×512 con máscara alfa R3 intacta.
- `meteorito_astral_emissive.png`, `meteorito_astral_mer.png`: mapas de estudio, sin integración al runtime.
- `comparativa_2d.png`: R5 arriba y R6 abajo; corteza izquierda, núcleo derecha.
- `mosaico_roca_3x3.png`: repetición de la muestra de corteza para revisar el patrón.
- `generar_materiales.mjs`, `materiales.json`: fuente reproducible, paleta, reglas y huellas.
- `comprobacion_local.json`: dimensiones, opacidad y conservación de fuente/alfa.

Reproducir: `node generar_materiales.mjs`. Solo escribe en esta carpeta; lee R3/R5 sin modificarlos. No cambia geometría, UV, identificadores, estados, animación, conteo de mineral, luz8, loot, addon ni servidor.

La primera muestra sobre el modelo pareció demasiado lisa y dibujada en sus límites; el cuerpo de bloques reveló rombos repetidos. La segunda corrigió esos puntos pero aún dejó caras de 20–40 píxeles casi planas. La tercera refuerza solo esos interiores. Falta comprobar si los planos se leen como roca astillada o demasiado orientados en el render. El glow e iluminación del vídeo no son una promesa de resultado en Bedrock. Requiere render y revisión del usuario antes de integración.
