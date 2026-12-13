# Warland Sports · historial de cambios y versiones

La versión oficial de Warland Sports es la **1.10.46 de taquillas y camisetas**, aprobada por el usuario. Las dos descargas oficiales contienen el mismo paquete. El servidor ofrece la candidata 1.10.50 con el dash activo para todos en práctica y partidos. La ronda del disco con jugadores reales sigue pendiente. [Revisión individual](PRUEBA_TAQUILLAS_CAMISETAS_1.10.46.md)

| Si buscas… | Versión del addon | Dónde está |
|---|---|---|
| Usar el dash en práctica y partidos | **1.10.50 candidata** | [Paquete](../warlandMcaddon/candidatas/1.10.50-dash/warland_sports_1.10.50.mcaddon) · [Controles](warland_sports_manual.md#dash-en-práctica-y-partidos) |
| Probar los sonidos durante las jugadas | **1.10.49 candidata** | [Paquete](../warlandMcaddon/candidatas/1.10.49-sonidos/warland_sports_1.10.49.mcaddon) · [Recorrido en cancha](warland_sports_manual.md#probar-los-sonidos-en-la-11049) |
| Consultar la prueba original del dash | **1.10.48 candidata** | [Prueba del dash](VESTIDOR_Y_DASH.md#probar-el-dash-en-la-11048) |
| Revisar guías, banco y sonidos de la 1.10.47 | **1.10.47 candidata** | [Paquete y recorrido individual](PRUEBA_PRESENTACION_1.10.47.md) |
| Instalar las taquillas personales y camisetas de la versión oficial | **1.10.46 oficial** | [Paquete aprobado](../warlandMcaddon/warland_sports_1.10.46.mcaddon) |
| Probar TNT junto al estadio | **1.10.45** | [Paquete para importar](../warlandMcaddon/warland_sports_1.10.45.mcaddon) · [Prueba de explosiones](PRUEBA_PROTECCION_CANCHA.md#tnt-junto-al-estadio--regresión-observada-en-11044) |
| Probar la protección manual del estadio | **1.10.44** | [Paquete para importar](../warlandMcaddon/warland_sports_1.10.44.mcaddon) · [Guion de bloques](REVISION_ESTADIO_1.10.43.md#pruebas-antes-de-publicar) |
| Crear cancha, dos porterías, gradas y vestidor con una sola función | **1.10.43** | [Paquete para importar](../warlandMcaddon/warland_sports_1.10.43.mcaddon) |
| Instalar el estadio o repintar una cancha existente de 61 × 37 | **1.10.42** | [Paquete para importar](../warlandMcaddon/warland_sports_1.10.42.mcaddon) · [Vista superior verificada](Sport_models_inspiration/estadio_1.10.42_verificado.png) |
| Probar la sala de vestuario | **1.10.41** | [Paquete para importar](../warlandMcaddon/warland_sports_1.10.41.mcaddon) · [Plano a escala](Sport_models_inspiration/vestuario_1.10.41_plano.png) |
| Reproducir la corrección del disco en su versión original | **1.10.40** | [Paquete para importar](../warlandMcaddon/warland_sports_1.10.40.mcaddon) · [Parche sobre la fuente 1.10.39](../warlandMcaddon/revision_1.10.40/entrega-disco.patch) |
| Descargar la versión oficial vigente | **1.10.46** | [Descarga actual](../warlandMcaddon/warland_sports.mcaddon) |
| Reproducir la revisión de mecánicas e interfaces anterior | **1.10.39** | [Paquete versionado](../warlandMcaddon/warland_sports_1.10.39.mcaddon) |
| Volver a la primera entrega de Ultimate por cancha | **1.10.38** | [Paquete versionado](../warlandMcaddon/warland_sports_1.10.38.mcaddon) |

Las versiones de la tabla corresponden a los manifiestos de comportamiento y recursos que contiene cada paquete. El servidor dedicado **Bedrock 1.26.62.1** es la versión del motor usada en la prueba de reinicio.

## Cómo llegamos hasta aquí

| Versión o etapa | Qué cambió |
|---|---|
| Primeras entregas hasta 1.9.1 | Se desarrollaron fútbol y Ultimate con sus balones, discos, botas, guantes y canchas. En 1.5.3 se migró la lógica deportiva a TypeScript. Desde 1.6.0 se revisaron las cargas, las atajadas, el contacto a los pies, el deslizamiento del disco y la cancha de 61 × 37. Las siguientes rondas ajustaron el saque del portero, la vaselina y el tiro con efecto. |
| 1.10.11–1.10.21 | El menú pasó a mostrar centros registrados, fichas y una cancha personal con orientación. Ultimate incorporó sesión mundial, participantes, marcador, pivote y detección de bloqueos e intercepciones. En 1.10.21, fútbol ya guardaba un marcador por cancha. |
| 1.10.22–1.10.24 | Se ajustó la probabilidad del caño y se protegió la cancha frente a la colocación de bloques. En Ultimate, el conteo en partido pasó a ser de 10 segundos y transfiere el disco al defensor cuando vence. La práctica quedó libre de conteo. |
| 1.10.25–1.10.30 | Se añadieron dummies con uniformes y herramientas de prueba independientes. Por fases se incorporaron marcaje, bloqueo, seguimiento, patrulla y recepción simulada. El feedback de móvil llevó a acelerar el seguimiento y reunir el control del receptor en un botón. |
| 1.10.31–1.10.32 | Se protegieron la cancha y las porterías ante explosiones, y el balón y el disco frente a flechas y cañas. Se añadió la salida de la cancha al llevar objetos ajenos al deporte, conservando el inventario. La ronda de PC y móvil confirmó la corrección del cristal y la protección de los objetos deportivos. |
| 1.10.33 · Lote A | Fútbol incorporó equipos y participantes por partido, puntuación según quién tocó el balón y liberación de los jugadores al cierre. Dos personas en PC y móvil comprobaron la independencia entre canchas y detectaron casos de autoría que motivaron A1 y A2. |
| 1.10.34 · Lote A1 | Se revisaron la autoría del gol, el caño, el saque del portero y los avisos. Se añadió un selector para probar el margen de contacto. Tras probarlo se eligió **0,60 bloques**. |
| 1.10.35–1.10.36 · Lote B | Fútbol recibió selector de duración, reloj persistente, cierre automático y marcador visible por cancha. En PC y móvil se comprobaron el cierre único, la liberación de jugadores y la independencia de los relojes. Quedó pendiente una prueba aislada de cerrar y volver a abrir el mundo. |
| 1.10.37 · Lote A2 | Se corrigieron cruces cortos sobre la raya, se fijó el margen en 0,60 y quedaron activos por defecto los equipos, la puntuación de miembros y el reloj de fútbol, con sus tres controles ocultos. La ronda posterior detectó que aún se perdía un gol al conducir con la bota sobre la raya pintada. |
| 1.10.38 · Lote C | Ultimate recibió equipos, marcador, objetivo, dirección de ataque, saque, pivote y conteo por cancha. C empieza apagado. Al activarlo se cierra la sesión mundial, se conserva su marcador histórico y se pide una nueva unión. Se extrajo el contrato compartido de partidos y se eliminó la dependencia circular entre `SoccerField` y `SoccerTouch`. Pasaron 25 pruebas locales. |

Los resultados originales de los jugadores se conservan en los guiones de cada lote. En la ronda de C participaron un móvil y dos PC. Se probaron dos canchas en el mundo principal y quedó pendiente la prueba en otra dimensión. [Historial detallado](CHANGELOG_PRUEBAS.md) · [Resultados de A2](PRUEBA_LOTE_A2.md) · [Resultados de C](PRUEBA_LOTE_C.md)

## 1.10.39 · correcciones del feedback y rediseño de menús

- **Fútbol.** Al conducir con la bota, el gol se decide cuando el balón entero cruza el borde pintado. Antes se medía hasta el borde del bloque, cinco píxeles más lejos. También se ajustó la atribución del último toque en roces diagonales, manteniendo el margen de 0,60 bloques.
- **Ultimate.** Una recepción en salto puede puntuar al aterrizar aunque el disco entre en otra ranura y el jugador siga con la bota seleccionada. Durante una posesión en tierra se aplica el pivote. Tras marcar, el equipo puede colocarse para sacar desde su zona. Mientras el saque sea identificable, solo el rival afiliado puede recibirlo o recogerlo.
- **Interfaces.** Se distinguieron las acciones «Buscar partido», «Mi partido», «Salir del partido» y «Finalizar para todos». También se separaron la práctica, la sesión mundial y la cancha guardada. Se incorporaron **69 iconos** y una lista común de acciones para que cada botón ejecute lo que muestra. [Diseño de navegación](DISENO_INTERFACES.md) · [Hoja de iconos](HOJA_ICONOS_1.10.39.png)
- **Verificación.** Pasaron TypeScript y 26 pruebas locales. El mundo tiene configurados ambos packs 1.10.39. El guion de aceptación en móvil y PC sigue sin resultados anotados. [Guion de la 1.10.39](PRUEBA_1.10.39.md)

## 1.10.40 · entrega del disco tras una recarga

La revisión de la 1.10.39 reprodujo dos fallos con una causa común. Primero se escribía el disco en el inventario del receptor y luego se retiraba la entidad del suelo. Una recarga entre ambos pasos podía permitir una segunda recogida. Si desaparecía la entidad antes de confirmar la entrega, el jugador podía conservar el disco y quedar sin poder lanzarlo.

La 1.10.40 guarda un único disco en una ranura privada de la entidad y usa la transferencia de inventario de Bedrock para moverlo al receptor. Una marca persistente permite reconocer que la entidad ya entregó su disco. Si una recarga impide identificar un saque oficial, este sigue pendiente y el equipo que anotó puede repetirlo.

| Comprobación | Resultado registrado |
|---|---|
| Paquete final | Pasaron las **26 suites** contra los packs extraídos. Se verificaron los dos manifiestos y la aplicación del parche sobre la fuente 1.10.39. |
| Regresiones del addon | En simulación, volver a recoger tras una recarga dejó un solo disco, tanto con C activo como después de apagarlo. El receptor también pudo lanzar tras desaparecer la entidad original. |
| Servidor Bedrock temporal | Se transfirieron discos entre inventarios de entidades y se reinició el servidor. Los orígenes siguieron vacíos y cada destino conservó su disco identificado. |
| Partida con personas | **Pendiente.** Falta confirmar en cliente que una recepción entrega un solo disco, que el receptor puede lanzarlo y que un saque sin asociación queda disponible para repetirse. |

## 1.10.41 · vestidor individual junto a la cancha

El editor puede instalar una sala de 11 × 8 bloques en el lateral norte o sur de una cancha registrada. Tiene dos hileras de casilleros decorativos, banco central, luces de techo y un cofre de Ender personal al fondo. La instalación comprueba suelo, paso de entrada y volumen disponible, y reserva el lado antes de construir. Al reintentar tras una interrupción puede completar la sala respetando las construcciones existentes. [Diseño y vista general](VESTIDOR_Y_DASH.md)

Pasaron las **27 pruebas locales sobre los packs extraídos de la entrega**. En Bedrock dedicado 1.26.62.1 se construyó la sala en ambas orientaciones en mundos temporales, se comprobó el acceso al cofre, la señal, el rechazo de obstáculos y la recuperación tras el reinicio. El mundo habitual cargó la nueva versión y volvió a escuchar en el puerto 19132. Pendiente en cliente: revisión de la ubicación, prueba de guardar y recuperar objetos, y comprobación de privacidad con dos cuentas. El código de fútbol y Ultimate conserva las mecánicas de la 1.10.40.

## 1.10.42 · estadio y marcas del césped

Se construyen cuatro tribunas de 21 × 7 con cuatro filas de asientos por ala, escalones de acceso, remates blancos, entrada para el público, malla detrás de las porterías y cuatro postes de iluminación. El terreno mide 61 × 37 y el conjunto 73 × 59. El vestidor existente determina la orientación del estadio. La construcción se inicia desde el centro por orden del editor y comprueba el terreno, los accesos y las canchas cercanas. [Distribución y comandos](VESTIDOR_Y_DASH.md)

En la cancha de 61 × 37, cada córner enlaza sus dos líneas hacia el interior. También se completaron las interrupciones de las bandas y de la divisoria, las uniones de las áreas y el trazo del círculo central. La línea de gol conserva el ancho usado por el sistema de puntuación.

Pasaron 30 archivos de pruebas automáticas contra el paquete extraído. En Bedrock dedicado se verificaron en mundos temporales la construcción nueva, la actualización de una cancha de la 1.10.41, las dos orientaciones, el rechazo de obstáculos y la persistencia tras reiniciar. La vista superior combina los bloques medidos con las texturas del paquete. Queda pendiente la revisión visual en el cliente de Minecraft por el usuario.

**Compatibilidad con canchas antiguas.** El repintado de la 1.10.42 admite canchas registradas de 61 × 37. En las compactas de 31 × 19, los marcadores antiguos sin orientación explícita toman la dirección sureste por defecto y tres esquinas pueden quedar giradas. La revisión del estadio aprobado cubrió la cancha de 61 × 37.


## 1.10.43 · creación completa y renovación del mundo de pruebas

Como operador, sitúate sobre el bloque que será el centro de un terreno natural, llano y despejado de 73 × 59. Ejecuta `/function warland_sports/crear_estadio`. La función comprueba el espacio antes de construir la cancha de 61 × 37, las dos porterías, las cuatro gradas, los focos, el acceso sur y el vestidor norte. Si existe una construcción pendiente, vuelve a ejecutarla desde el mismo centro. En canchas compactas históricas registradas, `/function warland_sports/repintar_cancha` orienta los cuatro córneres hacia el campo.

En el mundo de pruebas se retiraron cinco canchas, incluida una superpuesta que carecía de registro. Se cerraron tres partidos de prueba conservando sus marcadores. Quedaron dos estadios con los centros en **(218, 139, 420)** y **(101, 129, 310)**. La aparición mundial está en el acceso sur del primero, en **(218, 140, 446)**. Los accesos sur enlazan con el terreno mediante pasos de tierra. Se conservaron los inventarios, la estatua de cobre y el paso hasta los dos bloques de carbón del segundo emplazamiento.

Pasaron 31 pruebas sobre el paquete y se comprobó la persistencia de los dos estadios tras reiniciar Bedrock 1.26.62.1. Un jugador simulado ejecutó el comando de creación desde el centro. Queda pendiente el recorrido visual en móvil y PC. El respaldo del mundo anterior queda en `servidor_pruebas_bedrock/respaldos/antes-renovar-canchas-20261127-221353/`.


## 1.10.44 · protección de bloques del estadio

Publicada en el servidor de pruebas el 27 de noviembre de 2026. Los dos estadios existentes reconocen la protección contra rotura y colocación manuales, incluso en creativo y con la etiqueta de editor. El recinto abarca 73 × 59 bloques, desde el suelo hasta diez bloques por encima. Las reglas de acceso al césped y el uso del cofre de Ender son los de la 1.10.43. El usuario confirmó el funcionamiento del cofre antes de esta publicación.

Pasaron 32 pruebas del paquete. En Bedrock, un jugador simulado comprobó la valla, la colocación desde fuera, el consumo de objetos en supervivencia y el borde con hierba corta. Queda abierta la ronda de bloques con jugadores. [Casos y coordenadas](REVISION_ESTADIO_1.10.43.md#pruebas-antes-de-publicar)


## 1.10.45 · explosiones junto al estadio

Por petición del usuario, la protección se aplica cerca de los estadios registrados. Si una explosión alcanza el recinto o el bloque inmediatamente contiguo a una de sus caras, conserva todos los bloques de esa detonación, incluidos los exteriores. También se reconoce una TNT que detona dentro de esa zona aunque ya falte parte de la valla. Lejos de las instalaciones el mundo conserva el daño habitual. Las canchas sueltas mantienen la protección anterior del césped y las porterías.

Pasaron las 33 pruebas del paquete. En una copia del mundo con la 1.10.45, las detonaciones junto a la valla y al foco produjeron cero cambios de bloques en las zonas medidas. La TNT lejana sí rompió los dos bloques de control. La actualización se aplicó a los dos estadios existentes. [Ensayo de TNT y resultados](PRUEBA_PROTECCION_CANCHA.md)

En el mundo de pruebas se repusieron las 28 piezas que faltaban en el vestidor del estadio principal tras el daño anterior a la 1.10.45. Se cotejaron los materiales, las orientaciones, el texto y el encerado del rótulo con el respaldo anterior al daño. La reparación se hizo con el servidor en línea.

## 1.10.46 · gabinetes del vestidor

Publicada en el servidor de pruebas el 30 de noviembre. Cada hilera muestra el frente de las puertas hacia el pasillo. Tras respaldar el mundo se comprobaron los dos cofres y los 48 paneles antiguos. Se actualizaron únicamente esas 48 mitades mediante comandos condicionados al bloque y a su pareja. Bedrock confirmó la posición y el estado final de las doce puertas de cada vestidor.

La candidata pasó las 36 suites del paquete y la prueba de recuperación en un Bedrock aislado. En esa primera ronda quedaba pendiente la revisión visual en el cliente. [Guion y vistas](PRUEBA_TAQUILLAS_CAMISETAS_1.10.46.md#migración-de-los-gabinetes-iniciales)

**Revisión final aprobada.** Las taquillas abren por separado, dan acceso al Ender personal y conservan el frontal del gabinete al cerrar. El usuario confirmó la última corrección visual y aprobó las camisetas. Se publicó el paquete exacto probado en el servidor. [Registro y huella del archivo](PRUEBA_TAQUILLAS_CAMISETAS_1.10.46.md)

## 1.10.47 · presentación en el servidor de pruebas

La candidata incluye el banco de roble del vestidor, las tres guías de «Primeros pasos», seis muestras de sonido y los sonidos en juego del lanzamiento de disco y el chute. Tras probar los iconos junto al texto, el usuario observó que se superponían. Aprobó la vuelta a los botones con iconos y la explicación del paso encima. El paquete instalado pasó 39 suites. [Paquete de prueba y recorrido individual](PRUEBA_PRESENTACION_1.10.47.md)

En la siguiente revisión de la candidata, el gol de fútbol reproduce la muestra «Punto» al anunciarse. Pasaron las 39 suites, incluida la comprobación de un único aviso sonoro y de silencio de gol en tiros fuera y cruces rechazados. El usuario confirmó que el sonido de gol se oye correctamente.

## 1.10.48 · dash de práctica

Doble pulsación de salto para impulsarse hacia delante en una cancha libre, con activación personal desde el menú de cada deporte. La primera ronda evalúa el alcance y la comodidad en solitario. [Prueba del dash](VESTIDOR_Y_DASH.md#probar-el-dash-en-la-11048).

El usuario confirmó la comodidad del doble toque en móvil. En esta misma candidata se añadió una cuenta personal con aviso «Dash listo», se acortó la recuperación a 2,30 segundos y el impulso ganó aproximadamente medio bloque en una prueba desde reposo.

## 1.10.49 · sonidos de las jugadas

La candidata reutiliza las seis señales que el usuario aprobó en Herramientas de prueba. Se amplía su uso a las jugadas de fútbol y Ultimate. El usuario también confirmó el encaje de todos los modelos equipados, incluidas las botas. La audición de las nuevas asociaciones durante una jugada queda pendiente en cliente. [Qué escuchar y cuándo](warland_sports_manual.md#probar-los-sonidos-en-la-11049)

El paquete instalado pasó las 41 suites. Bedrock cargó Warland Sports 1.10.49 y Warland Venue 0.1.1 en el mundo de pruebas. En una copia del servidor, un portero simulado con guantes retuvo un balón y Bedrock aceptó una sola llamada al sonido de captura. Sin guantes el balón siguió en juego. Con inventario lleno cayó al suelo. Ambos controles quedaron en silencio de captura.

## 1.10.50 · dash en partidos

El doble salto está disponible para todos los jugadores en cancha, desde la primera entrada y tras reconectar. Las preferencias guardadas de la 1.10.49 dejan de condicionar el movimiento. Se conservan el impulso horizontal de 0,39 y la recuperación personal de 46 ticks. El marcador cede espacio al contador y los avisos de jugada conservan prioridad.

Pasaron las 41 suites del paquete. En una copia de Bedrock, dos jugadores simulados con preferencias antiguas distintas se impulsaron simultáneamente en práctica y durante partidos de ambos deportes. Se inyectaron las pulsaciones de salto en el controlador. En las muestras del ensayo el marcador reapareció unos dos segundos después de «Dash listo».

**Dash finalizado.** El 1 de diciembre de 2026, el usuario aprobó su uso en partidos y en práctica tras probarlo en el servidor.
