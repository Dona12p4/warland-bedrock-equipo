# Guía de campo de WARLAND III

## Acceso directo y arte actualizado · 0.8.72

El botón Guía abre el índice y Volver lleva al menú principal. En Fundamentos, las instrucciones del cajero están en Warcoins y el seguro de una muerte en Tienda. Se conservan los desbloqueos de cada jugador. La guía externa permite consultar también las fichas futuras. Incluye 114 fichas, 332 relaciones y 24 recetas. Se regeneraron las siete criaturas con arte actualizado y 33 iconos de armadura de 16 × 16 píxeles. Al equipar las piezas se mantiene el modelo anterior. Ver [cambios y pruebas](EXPERIENCIA-0872.md).

## Referencias subrayadas · 0.8.69

Candidato local que incluye y amplía el cambio de la Mezcla de Luz de 0.8.68. La edición actual tiene 82 fichas principales y 32 auxiliares, todas de WARLAND. Hay 335 relaciones entre fichas. Las menciones dentro de la descripción se abren directamente. Los destinos adicionales aparecen como texto subrayado en «Ver también». Si una ficha está bloqueada se conserva el texto normal sin un control activo.

En Bedrock, `inlinePage` convierte las menciones ya filtradas en líneas para la página derecha. Usa los avances de la fuente predeterminada. El formulario reserva el índice cero para Volver. Cada fragmento conserva su índice, pero solo una referencia tiene área de selección, subrayado y destino. Los códigos de formato que preceden al texto indican la posición y la condición de enlace. El generador `build_bitacora_ui.py` los interpreta en la colección del formulario. La tipografía de otros paquetes de recursos puede cambiar los anchos de letra. En la edición de consulta se utilizan enlaces HTML.

## Crafteos visuales

Base de crafteos de 0.8.67. No instalar en paralelo a otras entregas ni importar una copia del laboratorio. Los controles solo consultan las fichas. No fabrican objetos ni modifican el inventario, el calendario o los descubrimientos.

- Al seleccionar una receta se abre un diagrama sin texto. La mesa muestra las casillas en su posición real. En el horno se separan el material superior y el combustible inferior. Para la Brasa se muestran ambas estaciones. El carbón ilustra un combustible válido.
- Toca un ingrediente del modpack para ver cómo se prepara. La mesa, los hornos, el combustible y los ingredientes de Minecraft son ilustraciones fijas. Los materiales extraídos, recogidos o procedentes de botín tienen una lámina de origen. Las fuentes de criaturas mantienen la condición de descubrimiento de la Bitácora.
- La flecha regresa un paso. El resultado permite consultar la ficha de uso cuando existe. La edición de consulta incluye todas las fichas desbloqueadas a modo de estudio. El cliente utiliza sus propias texturas vanilla y su escala de interfaz. Los dibujos de ingredientes vanilla del visor son aproximaciones.
- La Guía utiliza los 24 resultados de los paquetes, incluidos los cuatro pasos intermedios de mezcla. Los ocho fragmentos astrales siguen abriendo su origen. El fragmento de eco y la rosa de Wither se ven en el centro de sus respectivas mezclas sin abrir ninguna página. Las cantidades mayores que uno se indican con un número al pie del resultado.

El archivo `guide-recipes.js` se genera a partir de las recetas de los paquetes. Conserva los huecos y las repeticiones, además del índice de ingredientes únicos. `guide-visual.js` define los iconos fijos y las fuentes de los objetos de WARLAND. `diagram_ui.py` crea los botones de la interfaz nativa. Una casilla vacía conserva su índice en la colección y carece de botón visible. El visor HTML lee la posición y el tamaño de esos mismos controles. Para verificar un recorrido de consulta, usar `Guia.html#warland_meteor:light_ingot`.

## Lectura

El HTML funciona sin conexión. Para abrir una ficha, selecciona la imagen. **Ver en 3D** permite girar y ampliar el modelo. **Centrar** restablece la cámara. La vista animada de 20 cuadros se puede usar incluso sin WebGL. La búsqueda encuentra nombres, lugares e ingredientes. Los enlaces de botín permiten consultar el uso del material.

Las palabras subrayadas en verde abren la ficha o la receta que nombran. La flecha de regreso y Escape recuperan la búsqueda, el filtro y la posición de lectura anteriores. Para abrir directamente el ejemplo añade `#warland_meteor:fragment` al final de la dirección del archivo.

En la Bitácora, las referencias disponibles aparecen subrayadas en color dorado. Las referencias auxiliares se abren desde las fichas principales. Volver recorre las consultas de esa sesión antes de regresar al capítulo. La vista previa del administrador y las fichas desbloqueadas se comprueban en cada paso.

La tabla cuenta las fichas principales. En el juego se mantienen los permisos y los desbloqueos. La Agenda y el Bestiario originales siguen funcionando. Los nuevos capítulos informativos de deportes, eventos y forja astral se pueden leer desde el inicio. Abrir una página no activa eventos ni modifica el calendario.

| Sección | Fichas | Contenido |
| --- | ---: | --- |
| Criaturas | 25 | 14 anteriores, cinco colosos errantes y seis atacantes de las grietas |
| Eventos | 9 | Agenda, Bestiario, meteorito, herrero, colosos, defensa, reparación y botín |
| Forja astral | 19 | Materiales, costes de equipo, cuatro conjuntos y accesorios |
| Deportes | 6 | Entrada, fútbol, bota, portería, Ultimate y lanzamientos |
| Objetos | 17 | Materiales, armaduras, herramientas, pociones y recetas |
| Mundos | 2 | El Pasado y El Umbral |
| Fundamentos | 4 | Warcoins, parcelas, equipos y cajero |

## Decisiones

- Los nombres, hábitats, oleadas, materiales y costes se contrastaron con Sports y Venue. Se usa la nota ya registrada por el Bestiario para revelar cada coloso. Las seis fichas de la grieta son temporales, disponibles durante las fases de apertura y reparto. El jugador conserva las notas permanentes de colosos.
- La lectura del estado solo ocurre al consultar la guía. Se mantienen la vista previa de administración, los bloqueos de las demás criaturas y el día 8 para la forja de Raíz, Brasa, Eco y Corona. El Atlas incluye las criaturas del evento aunque no tengan huevo de invocación.
- Las 24 recetas salen de los JSON de los paquetes. 19 usan mesa, incluidas las de mezcla, y cinco usan horno o alto horno. La forja con el Herrero se describe aparte. La cuadrícula externa usa pictogramas. El juego resuelve las texturas del cliente.
- Las fichas se renderizan desde geometría, textura y clips del paquete. La marcha del ciempiés contiene seis posiciones extremas de rodillas. Solo el visor y el render de la ficha interpolan las claves próximas. El recurso del juego se conserva. El visor 3D interpreta canales numéricos. Las expresiones Molang, las capas del renderizador y el brillo dependen del motor. Para los creepers controlados por consultas se conserva el movimiento en la vista de ficha y la geometría en la vista 3D.

## Referencias

`guide-links.js` define las fichas auxiliares, las menciones en singular y plural, las relaciones por contexto y las condiciones de desbloqueo. `guide-recipes.js` se genera con los identificadores de los ingredientes y resultados de los paquetes. Los enlaces de texto y las ilustraciones seleccionables comparten esos destinos. Los capítulos principales siguen en el orden original.

La prueba del lector necesita Playwright y Edge. La sonda `WARLAND_GUIDE_PROBE=1` junto con `--menu-probe` recorre los destinos y simula las selecciones de un jugador en un laboratorio Bedrock. El dibujo de los controles de la Bitácora requiere una comprobación adicional en el cliente de Minecraft.

## Volver a generar

Con Python y Node, ejecutar desde el checkout los siguientes comandos. El render de Venue solo es necesario al cambiar geometría, texturas o clips y requiere NumPy, SciPy y Pillow.

```powershell
python tools/venue_portraits.py
python tools/build_guide_recipes.py
node tools/diagram_art.cjs
python -c "import sys;sys.path.insert(0,'tools');import build_bitacora_ui as ui;ui.build()"
python tools/catalog.py
node tools/guide_export.cjs .local/guia-html
node tests/guide_diagrams.cjs .local/guia-html
node tests/book_flow.mjs
node tests/menu_input.mjs
node tests/guide_browser.cjs .local/guia-html
python -m unittest discover -s tests -v
python tools/team.py check
```

El generador de formularios contiene las cuadrículas y los emblemas. No sustituir los formularios de otros módulos al actualizar sus controles. El laboratorio 52a se cerró tras un error de sintaxis en el ensayo y 52b descartó un puerto diferente del configurado. En 52c pasaron las comprobaciones de guía y falló una señal simultánea de redstone en el ensayo de sirenas. En 52d se separó la colocación de la alarma y la señal por cinco ticks comprobando antes su estado de reposo. Pasaron todas las pruebas con el mismo paquete. El informe de ese ensayo corresponde a native.json. El único contenido instrumentado del candidato fue el manifiesto y el arranque del BP en la copia de laboratorio.
