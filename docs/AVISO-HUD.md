# Antes de empezar · HUD 0.8.109

En WARLAND 3 BETA cada cuenta inicia el aviso y el recorrido de El Pasado en su primera conexión desde la 0.8.107. Funciona también para quienes entren días después. Solo se reinicia el punto de la historia. Se conservan el terreno, la economía, los inventarios, los permisos, el calendario y los equipos.

El indicador personal de esta ronda es `warland:welcome_hud_107`. Si se pierde la conexión durante el aviso, al volver se ofrece de nuevo. Después de aceptar, las siguientes entradas normales reanudan la película o el paseo, o respetan el recorrido completado. Se mantiene la repetición particular de la introducción que ya tenía Hatsudemiku. Una reaparición ordinaria no inicia otra bienvenida.

## Ver de nuevo

En Bitácora → Administración → Ver aviso inicial se muestra el aviso animado con la pista personal. Al elegir cualquiera de las dos opciones o cerrar el aviso termina la vista previa. No cambia el modo de juego, la ubicación, la cámara ni la historia. El reinicio de otro jugador sigue separado en Dimensiones → El Pasado y llegadas → Reiniciar ciclo.

## Reloj visual

- La primera luz abre el fondo. El nombre WARLAND aparece en la tipografía de píxeles dorados del aviso.
- Entre 1,96 y 3,38 s una sola capa cambia de tamaño y asciende al encabezado. El subtítulo «Antes de empezar» se ilumina a partir de 3,40 s.
- Siguen el sol, el sonido, la advertencia, la recomendación y los botones. A los 15 s el aviso permanece abierto hasta que el jugador decida.
- Al volver desde «Ajustar primero» se presenta la vista completa. La respuesta de un cliente ocupado mantiene el intento de entrada. El estado de revisión pertenece a la sesión de cada jugador.
- La música privada continúa en el mismo canal y usa el fundido previo de cuatro segundos al confirmar. La amplitud de las cinco barras procede de 1800 muestras a 30 Hz de la pista de la propuesta. Es una secuencia precalculada de 60 s. Sigue el reloj de la interfaz aunque el sonido esté silenciado o llegue tarde. No hay acceso al volumen instantáneo del cliente.
- Las letras entran del centro hacia fuera. El reflejo recorre la palabra cada 7,7 s. Las tres columnas aparecen con movimiento propio a los 3,43, 7,12 y 10,12 s. Cada renglón entra por separado.
- A los 13,13 s se presenta el par de botones con una subida y un fundido. A los 14,69 s pasan a los dos controles de formulario. Al volver de ajustes se muestran directamente los controles y las imágenes de reposo.

## Vista previa real y corrección de la 0.8.109

En Windows a 1920 × 1080, la 0.8.107 mostró franjas en los iconos. La vista de Administración de la 0.8.108 ya dibujaba los iconos, pero volvía a formarlos después de mostrar los botones. Solo se veía una L tenue en el logotipo, incluso arriba. Los textos, marco y botones sí se leían. Esto es compatible con un cliente que repite la primera fila de la textura en vez de seguir la secuencia prevista.

El título de la 0.8.109 usa siete recortes fijos con una animación propia de entrada y reflejo. El tamaño y la posición se animan en el panel que los contiene. El sol, los audífonos y el triángulo solo se forman una vez con recortes de la segunda fila. El bucle usa exclusivamente la primera, con todas las poses completas. Las barras de nivel conservan las 1800 muestras. En un cliente que ignore los cambios de fila puede repetirse solo el primer tramo de las barras.

La simulación de esta entrega prueba también ese caso. Para comprobar el resultado en Windows hay que mirar el ascenso, la cabecera y los iconos después de aparecer los botones. La simulación y el servidor de pruebas no verifican el renderizado del cliente.

## Alcance de la verificación

El render de comparación interpreta las texturas, recortes, posiciones y tiempos de la compilación unificada fuera del juego. La adaptación usa secuencias de fotogramas para los iconos y ráfagas, dos grupos de polvo y franjas de luz con movimiento compartido. El dibujo de la propuesta calculaba cada partícula de manera independiente. El muestreo, la sincronización del audio y los controles de entrada quedan sujetos al cliente. No deducir equivalencia visual a partir de las pruebas del servidor.

## Archivos y comprobaciones

- La interfaz animada vive en el formulario personal de bienvenida. No se instala un reproductor de video ni se envían imágenes por tick desde el servidor. El formulario estándar conserva el texto completo para el caso sin interfaz personalizada.
- Las capas están en WARLAND_Cajero_RP/textures/ui/bitacora/aviso y el fondo en journey.png. Para regenerarlas opcionalmente se usa Node con @napi-rs/canvas 0.1.80 accesible en NODE_PATH y `node tools/notice-art/render.cjs`. Las capas finales forman parte del repositorio. Cada secuencia guarda su tamaño, tramo inicial, bucle y postura de reposo en tools/notice-art/atlas.json. El atlas se vuelve a generar con el dibujo. El archivo levels.json solo contiene amplitudes normalizadas.
- El generador de JSON UI es tools/journey_notice_ui.py y se llama desde tools/build_bitacora_ui.py. El panel exterior se extiende a toda la pantalla. El plano interior mantiene la proporción 16:9 y deja fondo en el margen de las pantallas más anchas o cuadradas.
- Ejecutar `node --test tests/journey_notice.test.mjs`. Usar la grabación local verificada por tools/prepare_journey_audio.py al compilar el complemento privado. Conservar los dos UUID.
- La prueba de bienvenida usa WARLAND_WELCOME_PROBE=1 con --menu-probe en una copia de laboratorio. Comprueba los 15 s de reproducción, la revisión, el arranque de la película y la devolución del control. Los jugadores y el envío de formularios se simulan. Comprobar gráficos, área táctil y sonido en cliente antes de dar por validado el aspecto.

La definición de pistas y las unidades de tamaño siguen las referencias de [animaciones](https://wiki.bedrock.dev/json-ui/json-ui-intro) y [propiedades de JSON UI](https://wiki.bedrock.dev/json-ui/json-ui-documentation).
