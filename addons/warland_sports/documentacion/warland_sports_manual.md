# Warland Sports · manual del jugador

La descarga oficial es la **1.10.46**, con taquillas personales y camisetas visibles. El servidor de pruebas usa la **candidata 1.10.50**. Incluye las seis señales de jugada, el dash en práctica y partidos, «Primeros pasos» y el banco de vestidor. [Descargar la candidata](../warlandMcaddon/candidatas/1.10.50-dash/warland_sports_1.10.50.mcaddon) Para probar en el servidor, entra y acepta los recursos que solicite Bedrock. Para instalarlo en tu mundo, importa la edición que elijas y activa sus paquetes de comportamiento y recursos. [Descarga oficial](../warlandMcaddon/warland_sports.mcaddon) · [Dash en cancha](#dash-en-práctica-y-partidos)

## Del vestidor a la cancha

1. **Guarda tus pertenencias.** Entra al vestidor y toca una taquilla cerrada. Toca el cofre de abajo para abrir tu inventario personal de Ender y guardar tus objetos. Revisa también la armadura y la mano secundaria antes de entrar a la cancha. Todas las taquillas te dan acceso al mismo inventario personal. Al salir del inventario, toca la repisa de arriba para cerrar la puerta.
2. **Abre el menú deportivo.** Si necesitas el objeto y tienes permisos de comandos, usa `/give @s warland:sports_menu`. En la 1.10.47, «Primeros pasos» reúne las guías de taquilla, camiseta y partido. Toca un botón con icono para leer arriba la explicación de ese paso.
3. **Elige una camiseta de práctica.** Dentro del estadio, deja libre la ranura del pecho. Abre **Fútbol** o **Ultimate Frisbee**, entra en **Práctica y controles → Equipo global de práctica** y elige rojo o azul. Puedes verla en tercera persona y quitarla desde el mismo menú con **Quitar equipo global**. La elección de práctica es compartida entre los dos deportes.
4. **Únete a un partido.** Para jugar por cancha, entra en el deporte, abre **Buscar partido**, elige una cancha en juego, toca **Unirme** y elige allí tu equipo. Para salir usa **Mi partido → Salir del partido** y confirma. En Ultimate con el modo mundial activo, entra por **Partido mundial → Unirme** o **Abrir y unirme**. Para salir, abre **Ver mi participación → Salir del partido**. [Guion de taquillas y camisetas](PRUEBA_TAQUILLAS_CAMISETAS_1.10.46.md)

## Dash en práctica y partidos

El dash está activo para todos al entrar en una cancha registrada, en supervivencia o aventura. Funciona en fútbol y Ultimate, tanto en práctica como durante un partido. Mira hacia donde quieras ir y, desde el suelo, pulsa salto, suelta y vuelve a pulsar enseguida. Cada jugador tiene su propio contador. Al aparecer «Dash listo» puedes repetir el gesto. La recuperación es de 2,3 segundos.

Puedes usarlo para llegar a un pase o a un tiro. Guarda los discos de repuesto en la taquilla si vas a recibir en Ultimate. Llevar un disco, conducir o retener el balón o cargar un lanzamiento bloquea el impulso. Los guantes de portero funcionan en el área habilitada. Cerca del borde, apunta hacia el interior de la cancha.

## Volver a tu cancha guardada

Desde el menú de un deporte, abre **Cancha guardada**. Si aún no tienes una, toca **Buscar cancha**, abre su ficha y elige **Guardar cancha**. Cuando quieras volver, consulta **Cancha guardada → Enviar ruta al chat**. La ficha muestra las coordenadas y la dimensión del centro que guardaste. Si estás en otra dimensión, vuelve primero a la indicada. Esta referencia personal sirve para orientarte. La inscripción al partido se hace desde su propia ficha. [Prueba individual de orientación](PRUEBA_PRESENTACION_1.10.47.md#orientación-hacia-la-cancha-guardada)

## Crear un estadio en otro mundo

Con permisos de operador, colócate en el centro previsto sobre terreno llano y despejado. Reserva 36 bloques a este y oeste y 29 a norte y sur. Ejecuta `/function warland_sports/crear_estadio` para construir la cancha de 61 × 37 con porterías, gradas, focos y vestidor. En el servidor de pruebas ya hay dos estadios. [Plano e instrucciones de construcción](VESTIDOR_Y_DASH.md)

## Controles y referencias

Dentro del menú de cada deporte, abre **Práctica y controles** para consultar cómo lanzar el disco, usar la bota o jugar de portero. Para consultar las versiones y las pruebas pendientes, usa el [historial de versiones](HISTORIAL_VERSIONES.md) y el [plan de desarrollo](PLAN_DESARROLLO.md). El [manual de la 1.10.23](CHANGELOG_PRUEBAS.md#manual-histórico-de-la-11023) conserva los comandos, tablas de controles y rutas de aquella edición.

## Probar los sonidos en la 1.10.49

Puedes escuchar cada señal en **Herramientas de prueba → Muestras de sonido** antes de intentar la jugada en la cancha. El usuario ya confirmó que las seis muestras se distinguen. La siguiente ronda comprueba el momento de cada señal durante una jugada.

| Señal | Cuándo escucharla |
|---|---|
| Lanzamiento de frisbee | Suelta el disco y escucha el sonido de aire al salir. |
| Chute de balón | Chuta con la bota. Si repites el gesto lejos del balón, el chute queda en silencio. |
| Captura | Con guantes, atrapa y retén un tiro. En Ultimate, el receptor oye la captura al recibir un disco en vuelo. Si ya tiene los pies en el suelo y anota al recibir, suena el punto. Si recibe en salto, suenan la captura al atrapar y el punto al aterrizar en zona válida con el disco. |
| Desvío | Como portero, desvía un tiro y observa que el balón sigue en juego. En Ultimate, quien bloquea el pase oye la señal al desviar el disco. |
| Punto | Marca un gol válido o recibe un pase que dé punto en Ultimate. Debes oír una señal de punto al anotar. |
| Falta | En fútbol, escucha el silbato al concederse el tiro libre por contacto o fuera de juego. En Ultimate, quien lleva el disco oye el aviso al infringir el pivote. Si se agota el conteo y el disco pasa al rival, se oye la señal junto a la jugada. |

Con un compañero, alternen entre quien lanza y quien recibe. Comparen lo que se oye en un desvío, una recepción ordinaria y una jugada de punto.
