# Warland Sports · próximos módulos

El 27 de noviembre de 2026, sobre la base 1.10.40, se acordó construir primero el vestidor y reservar el dash para después de la pausa de mecánicas. El vestidor ya está disponible. El usuario autorizó probar el dash primero en solitario y después con un compañero. El servidor de pruebas lo incluye desde la candidata 1.10.48. [Plan del proyecto](PLAN_DESARROLLO.md)

## Vestidor individual · disponible en 1.10.41

**Objetivo.** Una persona llega con sus objetos de supervivencia, los guarda antes de cruzar el límite protegido, juega y los recupera al salir. Puede hacer todo el recorrido en solitario. La regla de acceso también revisa la armadura y la mano secundaria, así que la ayuda debe mencionar ambas además del inventario.

**Uso en la 1.10.41.** El editor con la etiqueta `warland_field_editor` se coloca sobre el centro de la cancha registrada y ejecuta `/function warland_sports/vestidor_norte` o `/function warland_sports/vestidor_sur`. Se construye una sala con cofre de Ender y señalización en el exterior de la cancha. Dos personas pueden usar el mismo punto físico y cada una ve sus propias pertenencias. La señal debe explicar que se abre el inventario de Ender habitual del jugador, accesible también desde otros cofres de Ender del mundo. Los objetos se mueven manualmente en la interfaz nativa. Esto permite almacenar un objeto encantado, dañado o con nombre sin reconstruirlo en un script. [Almacenamiento personal de Ender en Minecraft](https://www.minecraft.net/en-us/article/ender-chest)

**Aspecto aprobado.** Construir una sala con entrada frontal abierta hacia la cancha, dos hileras laterales de casilleros claros con remates de madera y un banco central bajo. Dejar pasillos a ambos lados del banco. La imagen combina suelo claro, columnas grises y dos franjas luminosas en el techo. En la pared del fondo se puede usar un detalle de color deportivo. El cofre de Ender real debe distinguirse de los frentes decorativos, llevar un rótulo legible y tener espacio para abrir la tapa. La imagen sirve de referencia de construcción y se conserva con el diseño. [Imagen aportada por el usuario](Sport_models_inspiration/vestuario_referencia.png)

**Vista de ubicación.** En la cancha de 61 × 37, la sala mide 11 × 8 bloques y la fachada queda a cuatro bloques de la línea de banda, centrada a la altura del medio campo. La imagen generada muestra el lado norte. El plano usa los bloques medidos en un servidor temporal. El editor puede instalar la misma distribución al sur. [Vista conceptual del conjunto](Sport_models_inspiration/vestuario_1.10.41_vista.png) · [Plano de ubicación e interior a escala](Sport_models_inspiration/vestuario_1.10.41_plano.png)

**Integración.** Ofrecer al editor una instalación explícita tanto para canchas existentes como nuevas. Comprobar suelo, espacio de apertura, acceso a pie y que la sala completa quede fuera de la zona de expulsión por inventario. Revisar toda la huella, la altura y el acceso antes de colocar el primer bloque. Ante bloques ocupados o una instalación repetida, indicar el problema o reconocer el vestidor existente. Conservar las construcciones y los inventarios del mundo. Añadir una indicación breve desde la ayuda o el aviso de acceso para que el jugador encuentre el vestidor. Usar el mismo punto de entrada desde PC y móvil. El módulo pertenece al equipamiento de cancha y puede reutilizar la consulta de límites existente.

**Aceptación.** Colocar el vestidor dos veces en una cancha de prueba y comprobar que queda uno. Repetir con la ubicación ocupada. Guardar y retirar un objeto personalizado y una pieza de armadura, atravesar el acceso con equipamiento deportivo, reconectar y recuperar el contenido. Comprobar la respuesta con el cofre lleno. Registrar por separado la comprobación con dos cuentas de que cada una ve solo sus objetos.

Al revisar la 1.10.43, el usuario pidió una puerta continua por gabinete y un banco central más reconocible. El 30 de noviembre confirmó el aspecto general del vestuario y dio prioridad a los gabinetes. La candidata 1.10.47 incorpora el nuevo banco de tres bloques. [Feedback del interior y referencias](REVISION_ESTADIO_1.10.43.md#feedback-visual-reservado-para-otra-entrega)

## Crear un estadio completo desde la 1.10.43

El operador se coloca sobre el centro del futuro campo, con 36 bloques disponibles hacia el este y oeste y 29 hacia el norte y sur. En terreno llano y despejado, `/function warland_sports/crear_estadio` construye el terreno de juego, las porterías, las gradas, los focos y el vestidor del plano. El vestidor queda al norte al construir desde cero. La entrada pública queda al sur. Las funciones por lado siguen disponibles para canchas existentes. Las compactas registradas de 31 × 19 también admiten la corrección de sus cuatro córneres con `/function warland_sports/repintar_cancha`.

## Estadio 1.10.42 para la cancha de 61 × 37

El video de Zediaph distribuye las gradas en los dos laterales, usa asientos turquesa con remates blancos escalonados y abre un paso en mitad de cada tribuna. La adaptación de Warland integra el vestidor que ya existe en ese paso central. El plano muestra la variante con vestidor al norte. Si una cancha tiene el vestidor al sur, se refleja toda la distribución. [Video de referencia](https://www.pinterest.com/pin/1073475261426526228/) · [Vista conceptual](Sport_models_inspiration/estadio_gradas_propuesta_vista.png) · [Plano a escala](Sport_models_inspiration/estadio_gradas_propuesta_plano.png)

| Elemento del estadio | Medidas y ubicación respecto al bloque central |
|---|---|
| Gradas | Dos alas por banda, cada una de 21 × 7 bloques con cuatro filas turquesa. Ocupan X de −28 a −8 y de +8 a +28. La primera fila queda en Z ±22 y el remate posterior en ±28. Las escaleras de acceso y los laterales blancos permiten distinguir cada ala. |
| Acceso de jugadores | El vestidor de 11 × 8 ocupa X de −5 a +5 y Z de −29 a −22. Su entrada da al medio campo. Los dos bloques libres a cada costado conectan el exterior con su puerta para quien llega con objetos personales. El cofre de Ender, el banco, los casilleros y las luces conservan la distribución aprobada. |
| Acceso del público | En el lateral opuesto, el hueco de 15 bloques entre las alas desemboca en un acceso con dos pilares y piso a ras del terreno. Termina en Z +29. Desde ahí se puede ir a cualquiera de las dos gradas por fuera de la línea de banda. |
| Fondos e iluminación | Malla baja detrás de las porterías en X ±36, con paso por los extremos. Cuatro focos en las esquinas exteriores, con postes en X ±35 y Z ±22. |

La huella construida ocupa **73 × 59 bloques**, medida de extremo a extremo. El terreno de juego mide **61 × 37** y conserva sus marcas y porterías. El editor instala el estadio desde el bloque central con `/function warland_sports/estadio_norte` o `/function warland_sports/estadio_sur`. El lado indica el vestidor. Si ya hay uno, el estadio respeta su posición. En canchas existentes de **61 × 37**, `/function warland_sports/repintar_cancha` permite actualizar solamente el césped marcado. Las tres funciones requieren la etiqueta `warland_field_editor`. [Vista superior de la construcción verificada](Sport_models_inspiration/estadio_1.10.42_verificado.png) · [Perspectiva de los bloques instalados](Sport_models_inspiration/estadio_1.10.42_perspectiva.png)

## Dash en partidos desde la 1.10.50

**Pasa · Dash finalizado.** El 1 de diciembre de 2026, el usuario confirmó que el dash se siente cómodo en práctica y en partidos. Queda aprobado con activación automática para todos y recuperación personal de 2,3 segundos. [Controles y condiciones](warland_sports_manual.md#dash-en-práctica-y-partidos)

## Probar el dash en la 1.10.48

El interruptor es personal y empieza apagado. La preferencia se guarda al cambiarla. [Descargar la candidata de práctica](../warlandMcaddon/candidatas/1.10.48-dash/warland_sports_1.10.48.mcaddon)

1. Entra en supervivencia o aventura a una cancha registrada y libre. Para la primera prueba, guarda todos tus discos en la taquilla y deja una ranura vacía en la barra. Si sigues inscrito en un partido, sal mediante **Mi partido**. En modo mundial de Ultimate la práctica del dash requiere que la sesión mundial esté cerrada.
2. Abre **Menú deportivo → Fútbol o Ultimate Frisbee → Práctica y controles → Activar dash de práctica**. Selecciona la ranura vacía y ponte cerca del centro, mirando a lo largo de una línea del campo.
3. Haz un salto normal desde parado. Vuelve al mismo punto, pulsa **salto, suelta y pulsa otra vez** enseguida. Al activarse verás la cuenta personal sobre la barra rápida: **2,3 s → 2 s → 1 s → Dash listo**. Compara el alcance, la altura y si puedes elegir la dirección con comodidad.
4. Cuando veas «Dash listo», repite caminando. La recuperación dura 46 ticks (2,30 s a 20 ticks por segundo). Los avisos de juego, como el de una atajada, tienen prioridad en la barra. Desde cerca de la banda, prueba orientar el impulso hacia dentro y luego hacia fuera. Para volver a la prueba de control, usa **Desactivar dash de práctica** en el mismo menú.

Los guantes permiten ensayar la estirada en el área habilitada, con las manos libres de balón. Llevar un disco en el inventario, retener o conducir un balón, cargar un lanzamiento o estar en un partido bloquea el impulso. En los ensayos de recepción con un compañero, ambos pueden conservar sus preferencias personales y usar la cancha en práctica.

**Prueba con dos jugadores en la 1.10.49.** Cada uno debe activar el dash en su propio menú. Para probarlo juntos, ambos deben estar fuera de los partidos y la cancha debe estar libre. Salir de un partido solo retira a ese jugador. Si el partido sigue activo, pueden elegir otra cancha libre. En una copia de Bedrock con entradas de salto inyectadas, activar solo un perfil reprodujo la diferencia entre jugadores. Con ambos perfiles activos en práctica, los dos recibieron el impulso al mismo tiempo y cada uno vio su propio contador.

En la primera revisión pasaron 41 suites del paquete. En Bedrock dedicado 1.26.62.1, un jugador simulado desde reposo recibió el impulso horizontal de 0,32 cuatro ticks después de iniciar un salto. Avanzó 2,22 bloques adicionales con la misma altura y el mismo tick de aterrizaje que el salto de control. Una valla detuvo su cuerpo. En una copia del mundo se ejecutó el controlador en ambos estadios con un jugador simulado. Se le enviaron los cambios de estado del botón y se ejecutó el salto nativo. El jugador avanzó unos 2,34 bloques y recibió un solo impulso, incluso al repetir la secuencia durante la recuperación. El segundo toque también funcionó cuando ambos eventos llegaron antes de que el servidor observara el despegue. El usuario confirmó que la doble pulsación se siente cómoda en el celular y pidió más alcance y una recuperación más corta.

**Ajuste de la misma candidata.** El impulso pasó de 0,32 a 0,39 y la recuperación de 80 a 46 ticks. En una comparación desde reposo, aplicando el impulso cuatro ticks después de saltar, el recorrido horizontal pasó de 2,215 a 2,700 bloques. Las 30 muestras de altura y apoyo coincidieron. La diferencia de alcance depende del momento del segundo toque y de la velocidad inicial. En un segundo ensayo con el controlador de la candidata, el contador se actualizó a los ticks 0, 6, 26 y 46. Un gesto iniciado durante la recuperación quedó bloqueado y el siguiente doble toque iniciado después de «Dash listo» produjo otro impulso. Pasaron las 41 suites sobre el paquete ajustado. La lectura del contador no se calificó por separado.

**Pasa · comodidad individual en celular y PC.** El usuario probó el dash ajustado de Warland Sports 1.10.48 en Minecraft Bedrock 1.26.66 y confirmó que le resulta cómodo en ambos dispositivos. Para la siguiente ronda se propuso probar con un compañero en una cancha libre de práctica. En fútbol, comparar un tiro lateral al arquero con y sin dash. En Ultimate, repetir un pase largo y observar el alcance del receptor.

### Diseño del movimiento

**Objetivo de juego.** Permitir que un arquero llegue a un balón lateral o que un receptor alcance un pase que se queda un poco largo. El jugador elige el momento y la dirección. La atajada, el control de balón y la captura de frisbee siguen dependiendo de la trayectoria y de las reglas existentes.

| Situación | Primera propuesta para probar |
|---|---|
| Arquero en fútbol | Estirada en la dirección que mira el arquero al segundo toque, con guantes, en su área y sin balón retenido. Para cubrir un lado, gira hacia ese lado antes del segundo toque. El sistema de portero decide si llega a atajar o desviar. |
| Recepción de fútbol | Segundo escenario de calibración. Permitir el impulso al intentar llegar a un pase sin conducir el balón ni cargar una patada. Comparar cuánto facilita recibir y cuánto afecta a la defensa antes de abrirlo a todos en partido. |
| Ultimate | Permitir el impulso sin posesión para llegar al disco. Al recibir se corta la asistencia del dash y entra el pivote existente. Una recepción en el aire conserva la comprobación al aterrizar. Respetar equipo receptor, saque pendiente y cambios de modo. |

### Control y movimiento propuestos

En móvil, toca **salto, suelta y vuelve a tocar**. En PC se usa la misma secuencia con la tecla de salto configurada. El primer toque conserva el salto habitual desde el suelo. Si el segundo llega durante ese mismo salto, el jugador recibe un único impulso corto **hacia donde mira en ese instante**. Se toma el rumbo horizontal de la cámara, incluso al apuntar arriba o abajo. La altura la aporta el salto normal. La ventana entre pulsaciones es de 8 ticks (unos 400 ms a 20 ticks/s). El impulso horizontal de 0,39 y la recuperación de 46 ticks son los valores actuales de práctica.

La API instalada `@minecraft/server` 1.18.0 expone `world.afterEvents.playerButtonInput`, `InputButton.Jump` y los estados de pulsación y liberación. Un módulo compartido puede reconocer la secuencia por jugador. Para atribuirla a un salto desde el suelo, comprobar el apoyo justo antes del despegue y su transición al aire. Esperar una muestra fiable de apoyo después de reaparecer. Exigir la liberación intermedia, consumir la secuencia una vez y descartarla al aterrizar, caducar, salir o cambiar de dimensión. Comprobar de nuevo las condiciones deportivas al segundo toque. El primer ensayo se hará en práctica y supervivencia o aventura. Excluir creativo, espectador, vuelo, planeo, agua y monturas. En creativo la doble pulsación ya controla el vuelo. [Entrada de salto](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/inputbutton?view=minecraft-bedrock-stable) · [Evento de entrada](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/playerbuttoninputafterevent?view=minecraft-bedrock-stable) · [Controles de Minecraft](https://www.minecraft.net/en-us/article/minecraft-controls)

Aplicar un impulso horizontal con la física de Bedrock, conservando la velocidad vertical del salto. Medir posición y velocidad con la API 1.18 instalada al andar y al esprintar. Comprobar también que el impulso residual al atrapar el disco respeta el pivote. Las paredes, las vallas y el límite de la cancha deben respetarse durante todo el movimiento. Al recibir el balón o el disco, dejar de asistir el movimiento y aplicar la regla deportiva correspondiente, incluido el pivote de Ultimate.

**Prueba de comodidad.** En PC y móvil comparar un salto normal y uno con dash desde el mismo lugar. Probar también mantener salto, el salto automático del móvil ante un escalón, caer de un borde, un tercer toque en el aire, el tiempo de recuperación, mirar arriba, saltar contra una valla y cruzar el límite. Comprobar el vuelo normal en creativo. En práctica deportiva probar balón retenido, patada en carga y recepción de disco seguida de pivote. Con dos jugadores comprobar si una estirada fallida deja una oportunidad al rival. Este fue el guion de prueba del prototipo de práctica anterior a la aprobación de la 1.10.50.

## Después del vestidor

Las taquillas personales y las camisetas visibles se entregaron en la oficial 1.10.46. La candidata 1.10.47 incorpora el banco, las tres guías de «Primeros pasos» y seis muestras de sonido. El lanzamiento de frisbee y el chute de fútbol ya tienen sonido en juego. La muestra «Punto» también suena al marcar un gol en fútbol. La 1.10.49 incorpora captura, desvío y falta a las jugadas correspondientes. [Prueba en cancha](warland_sports_manual.md#probar-los-sonidos-en-la-11049) [Prueba de presentación](PRUEBA_PRESENTACION_1.10.47.md)

La orientación entre estadios y la reconexión pasaron en móvil. El usuario confirmó que las botas y los demás modelos se ven bien sujetos al cuerpo. La 1.10.48 abre la prueba individual del movimiento. La 1.10.50 extiende el movimiento a los partidos. [Plan de desarrollo](PLAN_DESARROLLO.md) · [Revisión visual del equipamiento](DIRECCION_GRAFICA.md)
