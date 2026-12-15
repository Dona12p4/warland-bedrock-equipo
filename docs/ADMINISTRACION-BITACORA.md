# Bitácora de administración de WARLAND 3

Minecraft Bedrock · paquete unificado 0.8.80

## Primera visita y regreso al lobby

Dos personas pueden empezar el recorrido en momentos distintos. Cada una ve al Titán del puente con su propio reloj de levantamiento, gesto y salida de cámara. Acercarse al puente no inicia ni termina la escena de otro visitante. Al coincidir varios jugadores se omite la iluminación adicional que modifica bloques compartidos.

Los nombres se ocultan durante el recorrido. Mientras se reproduce la introducción y se busca la luz, cada visitante permanece invisible sin partículas para los demás. Al terminar la escena, «Sigue la luz» aparece sobre la barra rápida.

Durante la introducción solo funciona la salida de luz blanca. Puedes ir directamente hasta ella. Los portales históricos de El Pasado siguen encendidos y no transportan a quien esté en su recorrido inicial. Quienes ya lo completaron pueden seguir usando los pasillos al mismo tiempo. Al volver a conectarse desde un pasillo o una base con la guía pendiente, el jugador reaparece en las ruinas para poder continuar.

La Bitácora aparece cuando termina la bajada y se devuelve el control al jugador. Si había una, el juego intenta devolverla a su casilla anterior. Si está ocupada, busca otra disponible. Con el inventario lleno, libera una casilla y usa `/warland:menu`.

Tras la llegada, elige **Ir al lobby → Viajar** para volver desde el mundo normal, el Nether o El Pasado, incluido el Mercado Suspendido. Para completar el viaje, quédate quieto 10 segundos mientras suben los aros blancos. Puedes girar la cámara. Si caminas, saltas o te desplazan, se cancela el viaje y debes solicitarlo de nuevo. Dentro del Umbral debes encontrar la grieta. La Bitácora bloquea el viaje al lobby desde esa dimensión. Al llegar al lobby o al Umbral en Aventura, recuperas Supervivencia. Se conservan los modos Creativo y Espectador. Espera a terminar una escena, captura o reaparición antes de viajar. En la puerta dorada solo se muestra la textura de los bloques desde fuera. La transición de pantalla comienza al tocar el portal y el viaje al mercado requiere dos segundos de contacto continuo.

## Apertura de la Bitácora

El bastón de WARLAND y el comando `/warland:menu` comparten interfaz. Al abrirla, Bedrock puede preparar también los controles ocultos de la Guía. Por eso cada enlace recibe el ancho de su subrayado ya medido al preparar la página. Los estados de reposo, enfoque y pulsación usan un origen fijo y cambian el color del texto.

Al modificar estos botones, evita que una imagen de ancho relativo al botón determine a su vez el ancho de ese botón. Las pruebas de `tests/test_guide_links.py` reproducen los tres casos de la versión anterior. La sonda de Bedrock verifica la petición del formulario y simula la respuesta. Para verificar el dibujo de la pantalla hace falta un cliente gráfico.

## Nombre y color del equipo

Al hablar, el mensaje lleva tu equipo entre corchetes con los colores elegidos. La etiqueta del chat se actualiza al cambiar de equipo o de nombre y desaparece al salir. Se conserva el nombre de la cuenta como remitente.

Al elegir **Equipos → Crear equipo** se abre el editor de WARLAND. Escribe de 3 a 20 caracteres y pulsa **Continuar**. En la vista previa, toca uno de los 16 cuadros para cambiar el tono del nombre entero o usa **Colores** para añadir un fragmento de otro color. Revisa el resultado y pulsa **Guardar**. Al renombrar, se conserva el formato mientras no elijas un tono diferente.

El editor de nombre, el cambio de nombre y los fragmentos de color llevan la marca interna `WL_TEAM|`. El panel de la Bitácora quita esa marca al mostrar el título. El cajero y el formulario de programación de eventos están en la otra rama de la interfaz. El diagnóstico del editor tiene que revisar tanto el teclado y el botón **Continuar** como la ausencia del recuadro gris en el cliente.

## Guía de objetos

En **Guía → Objetos** puedes abrir Armaduras, Armas, Materiales, Exploración del Umbral, Accesorios o Utilidades y decoración. Hay 36 fichas al desbloquearlas todas. Las de Forja astral siguen disponibles desde su apartado. Los enlaces abren la misma ficha y Volver devuelve al último listado. Los requisitos de temporada y descubrimiento se mantienen.

Para probar armas, abre **Equipo** en el inventario creativo y busca Lanza Astral, Arco de Horizonte, Guadaña del Vacío, Dagas de Sombra, Martillo Telúrico o Báculo de Quitina. La Espada espectral mantiene su propia ficha y su restricción de objetivos. El acceso en creativo no cambia las recetas de supervivencia.

Los 16 iconos de las cuatro armaduras de forja usan siete tonos y transparencia a 16 × 16. Para regenerarlos sin modificar las demás piezas ejecuta `node tools/armor_icons.cjs --forge`. Para comprobar la separación entre superficies de los ocho conjuntos ejecuta `node tools/armor-clearance.mjs`.

## Gestión de OP

Los dueños son **DanielGamerSC** y **Hatsudemiku**. Usa el bastón de la Bitácora o abre `/warland:menu`. Entra en **Administración → Administrar OP**, elige al jugador y confirma. Los dos dueños tienen el mismo acceso y son permanentes. Para retirar una delegación, vuelve a la misma lista. Se puede retirar aunque el jugador se haya desconectado.

| Acción | Dueños | Administradores de WARLAND | Otros jugadores |
| --- | --- | --- | --- |
| Dar o quitar OP de WARLAND | Sí | No | No |
| Consultar inventarios conectados y retirar pilas | Sí | Sí | No |
| Usar las herramientas de administración de la Bitácora | Sí | Sí | No |
| Reiniciar el recorrido de un jugador conectado | Sí | Sí | No |
| Reanudar la música propia en el Umbral | Sí | Sí | Sí |
| Abrir la Bitácora personal | Sí | Sí | Sí |

La delegación se guarda con el identificador de Bedrock en una propiedad del mundo. El nombre de equipo, el rótulo sobre el personaje y los marcadores no conceden el rol. El juego revisa de nuevo el acceso al abrir el formulario y al confirmar. El alta requiere al jugador conectado. El registro de la partida conserva quién nombró o retiró a cada administrador y quién abrió la consulta.

El OP de WARLAND habilita órdenes de juego con el nivel `GameDirectors` y el menú de administración. No se ejecuta `/op` ni se concede el nivel nativo `Admin`. El anfitrión, la consola y los permisos externos de Minecraft se gestionan aparte. Si alguien ya tiene permisos nativos de administrador, primero hay que revisarlos desde el mundo o servidor. La retirada revoca lo que concedió WARLAND. Si el sistema elevó los permisos de alguien que estaba en Supervivencia o Aventura y sigue en Creativo, lo devuelve a su modo previo al retirar OP. Si está desconectado, se aplica en la siguiente entrada.

## Repetir la primera llegada

En el bastón o en `/warland:menu`, abre **Administración → El Pasado y llegadas → Reiniciar ciclo**. Selecciona tu nombre o el de otra persona conectada. Revisa el nombre antes de confirmar.

Solo la persona elegida vuelve al inicio de la película. Después recupera el control en El Pasado, recibe «Sigue la luz» y puede repetir el encuentro del puente y el viaje al lobby. Conserva su equipo, inventario, permisos, monedas y misiones. El calendario del mundo sigue igual. Si hay una escena en curso, espera a que termine. Si el jugador se desconecta o cambian tus permisos mientras decides, abre de nuevo la lista.

### Entrada de Hatsudemiku en la beta

Cada vez que **Hatsudemiku** vuelve a conectarse, repite la introducción de El Pasado desde el principio, incluso si había llegado al lobby o estaba siguiendo la luz. Se comprueba el nombre de la cuenta de Bedrock. Cambiar el nombre visible de otro personaje no activa la repetición.

La cuenta conserva los permisos de dueño, el inventario, el equipo, las misiones y el saldo. El reinicio automático solo afecta al recorrido de esa cuenta al conectarse. Morir, cambiar de dimensión y volver a cargar los scripts durante la sesión mantienen el recorrido en curso. Los demás jugadores conservan su punto de avance.

## Recuperar la vista al salir de la introducción

Cuando apareces en la cueva, la cámara ya sigue a tu personaje. Si la imagen se queda fija al empezar a caminar, escribe `/warland:camara` o elige **Recuperar cámara** en `/warland:pasado`. Puede usarlo cualquier jugador que ya esté explorando El Pasado. Solo actúa sobre su propia cámara. Conserva la posición, el sonido, los objetos y el avance del recorrido. Durante otra escena hay que esperar a que termine.

## Música en un mundo compartido

Al entrar en el Umbral, la pista espera a que la llegada se estabilice. La espera habitual es de unos tres a cuatro segundos tras la preparación del terreno. Si Bedrock rechaza el inicio, el juego vuelve a intentarlo. Cada jugador escucha una pista independiente. Si en tu dispositivo sigue sin sonar, dentro del Umbral usa **`/warland:umbral` → Reanudar música**. Comprueba los volúmenes general y de ambiente del dispositivo que se quedó en silencio. El botón funciona sin OP y solo reinicia tu propia pista.

## Inventarios

Entra en **Administración → Inventarios** y selecciona un jugador conectado. La lista incluye al propio administrador. Elige un objeto del otro jugador y después una casilla libre de tu mochila o de la barra rápida. Se traslada la pila completa. Puedes volver sin mover nada o consultar Detalles. En tu propio inventario, en el cursor y en las casillas con objetos bloqueados solo puedes ver información.

| Fila | Contenido |
| --- | --- |
| 1 a 3 | 27 casillas de la mochila o del cofre de Ender |
| 4 | Barra rápida en el orden del jugador |
| 5 | Casco, pecho, piernas, pies, mano secundaria y cursor |

Los tres controles de la izquierda sirven para volver, actualizar y cambiar entre la mochila y el cofre de Ender. Selecciona una casilla ocupada para ver el nombre, el identificador, la cantidad, la durabilidad y los encantamientos disponibles. El visor vuelve a leer el inventario al regresar del detalle. Si falta la textura, el icono de reserva permite abrir la ficha. El dibujo identifica el tipo de objeto. Las variantes por color y los acabados pueden tener un icono común.

Antes de mover un objeto se vuelven a validar permisos, jugador, ranura, atributos y hueco de destino. El registro WARLAND_AUDIT anota cada traslado completado, con los dos jugadores, el objeto, la cantidad y las casillas. El inspector no coloca cofres en el mundo. No se abre el interior de cajas de shulker o sacos guardados dentro de otro inventario. En el laboratorio de esta versión el acceso al contenedor de un objeto separado provocó un cierre del proceso. Se excluyó esa operación del código del juego.

## Verificación en una copia de pruebas

- `node tests/admin_inspection.mjs` comprueba los dos dueños, una delegación, la retirada sin conexión, los cambios de nombre, las casillas y los formularios abiertos.
- `node tests/past_admin_menu.mjs` comprueba la navegación de la Bitácora y sus imágenes.
- `tools/verify_unified_native.py --admin-probe` usa cuatro jugadores simulados en un laboratorio desechable. Requiere los argumentos del verificador para el paquete, laboratorio, puerto, versión y escenario de prueba cerrado. Nunca se debe usar la DB de la partida para esta sonda.
- La sonda del servidor valida ranuras, cantidades y navegación. La presentación gráfica requiere un cliente Bedrock con el RP activo.

## Uso de la Bitácora

Las listas comparten una columna desplazable. La primera opción permite volver. En Equipos, el campo de nombre conserva el teclado nativo en el marco del libro. Se puede escribir con & seguido del código de color o usar la paleta para colorear un tramo.

Al asegurar la parcela, cada jugador ve su contorno y recupera la casilla anterior. El borde permanece aproximadamente cinco segundos. Guardar el delimitador o usarlo agachado cancela la selección pendiente. Se conserva la separación entre equipos sin dibujar un perímetro exterior.

Las fichas desbloqueadas de las 14 criaturas usan 24 cuadros de 72 × 72 en una tira horizontal por criatura. El menú de lista solo usa retratos estáticos. El sensor y el chillador tienen iconos propios para las recetas. Al señalar o mantener pulsado un ingrediente, se muestra el nombre. La máquina de garra sigue en el mundo, fuera del listado de objetos de la Guía.

Cada criatura tiene un sonido de daño asociado al evento hurt. Se mantienen los seis sonidos de creepers existentes y los pasos, las voces y los efectos especiales previos. Las pulsaciones usan random.click.
