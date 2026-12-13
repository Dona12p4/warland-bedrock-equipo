# Historial de pruebas y revisiones

Se conserva la secuencia original; las horas y versiones se indican solo cuando constaban. Los estados antiguos reflejan el momento del registro.

## Revisión visual del 30 de noviembre de 2026

**Pasa · aspecto de la cancha.** El usuario confirma que las líneas ya se ven bien, que las texturas del terreno mejoraron y que le gusta cómo queda la cancha con los vestuarios. Señala dos prioridades para la siguiente etapa visual, los gabinetes del vestidor y las camisetas de equipo visibles en los jugadores. [Plan vigente](PLAN_DESARROLLO.md)

**Pasa · aspecto de las camisetas.** El usuario aprueba las camisetas y señala que, con la taquilla abierta, se ve un panel gris encima del cofre. La primera revisión añadió una puerta lateral y un cajón. En la siguiente prueba móvil, abrir una taquilla dejó visible un solo cofre y desapareció la hilera.

**Candidata 1.10.46 · taquillas individuales.** El interior abierto usa un bloque propio sobre el cofre y su geometría cabe en una sola celda. En Bedrock se comprobaron las 24 puertas y el cierre independiente de dos vecinas. El aspecto de la hilera queda pendiente de confirmación en móvil. [Vista del acabado](Sport_models_inspiration/gabinetes_1.10.46/taquilla_abierta.png) · [Prueba individual](PRUEBA_TAQUILLAS_CAMISETAS_1.10.46.md)

**Candidata 1.10.46 · base del cofre.** La captura móvil muestra la repisa y las puertas vecinas visibles. El usuario pidió que la carcasa llegara hasta el suelo. Se instaló una base permanente en las 24 taquillas del servidor. El frontal metálico y los largueros rodean el cofre personal. En Bedrock se comprobó la apertura al apuntar al frontal desde el pasillo en ambas orientaciones. [Vista del modelo](Sport_models_inspiration/gabinetes_1.10.46/taquilla_abierta.png)

**Candidata 1.10.46 · puertas cerradas.** El usuario aprueba el aspecto general y comunica un parpadeo al pie de algunas puertas. El modelo tenía una placa dorada a 1/16 de píxel de la cara de la puerta. El paquete ahora oculta los dos grupos de piezas metálicas del pedestal cuando el panel inferior cerrado las cubre. Pasaron las 37 suites y el ensayo de apertura, cierre y conservación del Ender personal en Bedrock dedicado. Pendiente de confirmar en móvil al desplazarse frente a la fila. [Guion de prueba](PRUEBA_TAQUILLAS_CAMISETAS_1.10.46.md) · [Reglas de ocultación de Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/definitions/blockculling?view=minecraft-bedrock-stable)

**Aprobación final · 1.10.46.** El usuario confirmó que todo está correcto tras el ajuste del frontal de las taquillas. El paquete del servidor pasó a ser la descarga oficial. [Versión publicada](HISTORIAL_VERSIONES.md)

## Último feedback de pruebas individuales

- [x] El 1 de diciembre, el usuario confirmó que distingue las seis muestras y que las botas y todos los modelos se ven correctamente sujetos al cuerpo.
- [ ] Escuchar en las jugadas de la 1.10.49 el momento de cada nueva señal y su claridad para quienes están cerca. [Guion en cancha](warland_sports_manual.md#probar-los-sonidos-en-la-11049)

- [x] **Pasa · Dash en práctica y partidos (1.10.50).** El usuario confirmó el 1 de diciembre que se siente cómodo con el movimiento y dio la función por finalizada. [Cierre de la prueba](VESTIDOR_Y_DASH.md#dash-en-partidos-desde-la-11050)
- [x] Dash de práctica ajustado en Warland Sports 1.10.48. El usuario confirmó que se siente cómodo en celular y PC con Bedrock 1.26.66. [Prueba de comodidad y siguiente ronda](VESTIDOR_Y_DASH.md#probar-el-dash-en-la-11048)
- [x] Fútbol: conducción y aviso de control, patadas, acciones del portero y límites del portero confirmados por el usuario.
- [x] Ultimate: lanzamiento confirmado; aspecto general confirmado.
- [x] Confirmado por el usuario: consulta de coordenadas y centro de cancha; aviso opcional de desplazamiento.
- [x] Confirmado por el usuario: el balón retenido no se coloca ni lanza en el área contraria. Sigue pendiente validar todos los casos multijugador.
- [x] Confirmado por el usuario: funcionan correctamente los cambios probados de 1.10.15, incluidos la colocación del portero, el aviso del disco y el menú reorganizado.
- [ ] **En proceso:** comprobar en juego los nuevos iconos de interfaz de 1.10.16.
- [x] La ruta a la cancha guardada y su persistencia tras reconectar pasaron en móvil con Minecraft 1.26.66 y el addon 1.10.47. [Resultado de la prueba](PRUEBA_PRESENTACION_1.10.47.md#orientación-hacia-la-cancha-guardada).
- [ ] Quedan pendientes otra dimensión, la comprobación en PC y las zonas de ataque de Ultimate.
- [x] Confirmado por el usuario en prueba individual: entrenamiento sin restricción, bloqueo de lanzamiento por desplazamiento, regreso al pivote, cambio de ranura y salida del partido.
- [ ] **En proceso:** validar la regla de desplazamiento en multijugador, en otras plataformas y después de recargar el mundo.
- [ ] **En proceso:** probar en juego el bloqueo de un rival cercano y las recepciones e intercepciones en trayectorias rápidas de Ultimate añadidos en 1.10.19, con pases rectos, curvos y altos, tanto en móvil como en PC.
- [ ] **En proceso:** probar el marcador global en la pantalla de partido, la lista de participantes conectados y el anuncio de cierre de Ultimate de 1.10.20.
- [ ] **En proceso:** probar la primera integración de partidos de fútbol por cancha de 1.10.21: iniciar, anotar en dos canchas, cerrar y recuperar el marcador tras recargar. Equipos y Ultimate aún no están aislados.
- [ ] **Pendiente:** pruebas multijugador y comprobaciones en otras plataformas.

## Prioridad 1: controles, físicas y pruebas reales

### Base existente

- [x] Implementado: carga y barra de potencia para ambos deportes, con soporte de lanzamiento o patada al máximo y reintentos ante fallos temporales.
- [x] Implementado: componente compartido para registrar el giro de cámara y aplicar efecto en frisbee y fútbol, con físicas propias para cada deporte.
- [x] Implementado: reserva y restauración del objeto al crear un lanzamiento, compartidas por el frisbee y el balón; la trayectoria y las reglas permanecen en cada deporte. Pendiente validar ambos en juego tras la refactorización.
- [x] Implementado: caño para un tiro bajo y centrado ante un rival cercano, con probabilidad según la fuerza y bloqueo normal cuando no se cumple o falla.
- [x] Implementado: colocación del balón y saque con carga del portero dentro del área; mapeo de las áreas para la cancha automática registrada.
- [x] Realizado en 1.8.0: comprobaciones locales de compilación, regresiones, recursos y paquete. Las simulaciones no garantizan el resultado en Bedrock.
- [x] Revisado: vídeo e imágenes móviles del 10 de noviembre. El vídeo muestra rechazo de recogida en cancha, recogida junto a la portería y el balón sostenido desplazado; el usuario confirmó que no puede colocar ni lanzar dentro del área y que no ve guantes ni botas. Queda pendiente confirmar las causas y la corrección en Bedrock.
- [x] Implementado para prueba: mensajes de recogida específicos y jerarquía de equipables con huesos del jugador; no se ha verificado su resultado visual o táctil en juego.
- [x] Revisados tres vídeos nuevos: el usuario confirma que el lanzamiento del portero funciona, pero colocar y cargar se solapan; también se observa un tiro muy alto y se muestra el frisbee como referencia de curva.
- [x] Implementado para prueba: el portero elige colocar o lanzar por la dirección de la mirada al iniciar el uso; el tiro con efecto conserva la gravedad del motor y reduce progresivamente velocidad y elevación. Falta medir el recorrido real en Bedrock.
- [x] Revisado el vídeo de las 2:13: el usuario confirma una regresión del saque, guantes desalineados, textura del balón deficiente y tiros con efecto demasiado cortos.
- [x] Implementado para prueba en 1.9.1: alternativa de inicio de saque por `itemUse`, sin repetir la acción si también llega `itemStartUse`; guantes recolocados, atlas del balón separado y patada curva con más velocidad y elevación mínima. Falta validación en juego; el orden de eventos real puede variar según plataforma.
- [x] Confirmado por el usuario en juego: el portero vuelve a colocar y lanzar el balón y los guantes se ven bien. Quedan por comprobar los demás casos, dispositivos y movimientos indicados abajo.
- [x] Confirmado por el usuario: la interfaz inicial y los avisos de banda se muestran correctamente. También informa que el saque del portero siempre sale al 100 %; se ha ajustado el manejo de eventos para volver a probar cargas cortas, medias y máximas.
- [x] Nuevo feedback: la potencia del portero aún llega sola al 100 %. Implementado para prueba un segundo toque que confirma la potencia cuando no llega el evento de suelta; la barra queda al máximo esperando confirmación si tampoco llega el evento de finalización.
- [x] Feedback de la prueba: recogida en ambas áreas, acción según mirada, aviso de guantes, menú, caño, guantes y botas funcionan. El saque se dispara sobre 22 %, el tiro curvo necesita más fuerza y curva, el aviso de disco falla ocasionalmente y el balón 3D necesita mejora. La conducción sigue pendiente de mejorar y probar.
- [x] Implementado para nueva prueba: ignorar el primer evento de uso retrasado del saque, añadir salida al menú y aumentar ligeramente la curva y velocidad del tiro. Textura del balón ajustada; geometría y aspecto requieren más trabajo y revisión en juego.
- [x] Implementado para prueba: nuevo balón voxel inspirado en `Gemini_Generated_Image_c8l1w7c8l1w7c8l1.jpeg`, con silueta de esquinas recortadas y paneles en todas las variantes; revisado en vistas frontal y oblicua de Blockbench. Pendiente validar en movimiento y en la mano dentro de Bedrock.
- [x] Revisados los vídeos de las 22:13: se observa el saque activándose cerca del 22 % y tiros que recorren gran distancia y ganan altura. El usuario confirma el resto de funcionalidades. Ajustados para prueba la protección ante eventos tempranos y los valores del remate; queda pendiente validar en Bedrock.
- [x] Por solicitud del usuario: saque de portero alineado con el frisbee, inicia al mantener y finaliza al soltar o al máximo; se eliminó el segundo toque y la espera mínima. Pendiente confirmar los eventos táctiles en Bedrock.
- [x] Confirmado por el usuario: el saque del portero funciona correctamente.
- [x] Modelo de balón entregado por el usuario, preservando piezas y UV y escalado a la caja física: aspecto aprobado por el usuario.
- [x] Posición y tamaño de balón y frisbee en la mano aprobados por el usuario.
- [x] Confirmado por el usuario: se ve la mano al sostener los objetos deportivos.
- [x] Confirmado por el usuario: el giro visual reducido del balón se ve bien.
- [x] Confirmado por el usuario: la conducción se siente mejor en su prueba individual.
- [x] Confirmado por el usuario: el aviso de control aparece; el video muestra que seguía visible tras perder el balón.
- [x] Confirmado por el usuario en prueba individual: conducción y desaparición del aviso al perder el control, tras el ajuste. La disputa y los avisos entre jugadores siguen pendientes de validar.
- [ ] **En proceso:** validar en multijugador que el portero solo use las manos en su área, que el balón retenido se saque desde el área de origen y que un lanzamiento directo con la mano no marque gol.


## Copia íntegra del plan anterior a la reorganización

Esta copia conserva todos los ítems, prioridades, versiones y referencias para evitar perder información histórica. El estado vigente está en [PLAN_DESARROLLO.md](PLAN_DESARROLLO.md).

# Warland Sports: plan y seguimiento

Estado inicial: 10 de noviembre de 2026. Referencia actual: Warland Sports **1.10.21**. El objetivo es que fútbol y Ultimate sean divertidos, fiables y fáciles de organizar en Bedrock para PC y móvil, compartiendo sistemas cuando sea útil sin perder las reglas propias de cada deporte.

## Cómo usar esta lista

- `[x]` significa que el elemento descrito está implementado o realizado. Si dice «implementado», no implica que esté validado en el juego.
- `[ ]` significa que queda trabajo. Cada elemento pendiente lleva **En proceso** o **Pendiente** para distinguir su estado.
- Una función pasa a terminada cuando se cumplan sus criterios y se actualice esta lista. Registrar dispositivo, versión, resultado y, si es posible, vídeo en los documentos de feedback del deporte.
- La prioridad indica un orden recomendado; se puede cambiar según las pruebas y decisiones del proyecto.

## Último feedback de pruebas individuales

- [x] Fútbol: conducción y aviso de control, patadas, acciones del portero y límites del portero confirmados por el usuario.
- [x] Ultimate: lanzamiento confirmado; aspecto general confirmado.
- [x] Confirmado por el usuario: consulta de coordenadas y centro de cancha; aviso opcional de desplazamiento.
- [x] Confirmado por el usuario: el balón retenido no se coloca ni lanza en el área contraria. Sigue pendiente validar todos los casos multijugador.
- [x] Confirmado por el usuario: funcionan correctamente los cambios probados de 1.10.15, incluidos la colocación del portero, el aviso del disco y el menú reorganizado.
- [ ] **En proceso:** comprobar en juego los nuevos iconos de interfaz de 1.10.16.
- [ ] **En proceso:** probar en juego la referencia personal de cancha, sus indicaciones y las zonas de ataque de Ultimate de 1.10.17, incluida su persistencia tras salir del mundo.
- [x] Confirmado por el usuario en prueba individual: entrenamiento sin restricción, bloqueo de lanzamiento por desplazamiento, regreso al pivote, cambio de ranura y salida del partido.
- [ ] **En proceso:** validar la regla de desplazamiento en multijugador, en otras plataformas y después de recargar el mundo.
- [ ] **En proceso:** probar en juego el bloqueo de un rival cercano y las recepciones e intercepciones en trayectorias rápidas de Ultimate añadidos en 1.10.19, con pases rectos, curvos y altos, tanto en móvil como en PC.
- [ ] **En proceso:** probar el marcador global en la pantalla de partido, la lista de participantes conectados y el anuncio de cierre de Ultimate de 1.10.20.
- [ ] **En proceso:** probar la primera integración de partidos de fútbol por cancha de 1.10.21: iniciar, anotar en dos canchas, cerrar y recuperar el marcador tras recargar. Equipos y Ultimate aún no están aislados.
- [ ] **Pendiente:** pruebas multijugador y comprobaciones en otras plataformas.

## Prioridad 1: controles, físicas y pruebas reales

### Base existente

- [x] Implementado: carga y barra de potencia para ambos deportes, con soporte de lanzamiento o patada al máximo y reintentos ante fallos temporales.
- [x] Implementado: componente compartido para registrar el giro de cámara y aplicar efecto en frisbee y fútbol, con físicas propias para cada deporte.
- [x] Implementado: reserva y restauración del objeto al crear un lanzamiento, compartidas por el frisbee y el balón; la trayectoria y las reglas permanecen en cada deporte. Pendiente validar ambos en juego tras la refactorización.
- [x] Implementado: caño para un tiro bajo y centrado ante un rival cercano, con probabilidad según la fuerza y bloqueo normal cuando no se cumple o falla.
- [x] Implementado: colocación del balón y saque con carga del portero dentro del área; mapeo de las áreas para la cancha automática registrada.
- [x] Realizado en 1.8.0: comprobaciones locales de compilación, regresiones, recursos y paquete. Las simulaciones no garantizan el resultado en Bedrock.
- [x] Revisado: vídeo e imágenes móviles del 10 de noviembre. El vídeo muestra rechazo de recogida en cancha, recogida junto a la portería y el balón sostenido desplazado; el usuario confirmó que no puede colocar ni lanzar dentro del área y que no ve guantes ni botas. Queda pendiente confirmar las causas y la corrección en Bedrock.
- [x] Implementado para prueba: mensajes de recogida específicos y jerarquía de equipables con huesos del jugador; no se ha verificado su resultado visual o táctil en juego.
- [x] Revisados tres vídeos nuevos: el usuario confirma que el lanzamiento del portero funciona, pero colocar y cargar se solapan; también se observa un tiro muy alto y se muestra el frisbee como referencia de curva.
- [x] Implementado para prueba: el portero elige colocar o lanzar por la dirección de la mirada al iniciar el uso; el tiro con efecto conserva la gravedad del motor y reduce progresivamente velocidad y elevación. Falta medir el recorrido real en Bedrock.
- [x] Revisado el vídeo de las 2:13: el usuario confirma una regresión del saque, guantes desalineados, textura del balón deficiente y tiros con efecto demasiado cortos.
- [x] Implementado para prueba en 1.9.1: alternativa de inicio de saque por `itemUse`, sin repetir la acción si también llega `itemStartUse`; guantes recolocados, atlas del balón separado y patada curva con más velocidad y elevación mínima. Falta validación en juego; el orden de eventos real puede variar según plataforma.
- [x] Confirmado por el usuario en juego: el portero vuelve a colocar y lanzar el balón y los guantes se ven bien. Quedan por comprobar los demás casos, dispositivos y movimientos indicados abajo.
- [x] Confirmado por el usuario: la interfaz inicial y los avisos de banda se muestran correctamente. También informa que el saque del portero siempre sale al 100 %; se ha ajustado el manejo de eventos para volver a probar cargas cortas, medias y máximas.
- [x] Nuevo feedback: la potencia del portero aún llega sola al 100 %. Implementado para prueba un segundo toque que confirma la potencia cuando no llega el evento de suelta; la barra queda al máximo esperando confirmación si tampoco llega el evento de finalización.
- [x] Feedback de la prueba: recogida en ambas áreas, acción según mirada, aviso de guantes, menú, caño, guantes y botas funcionan. El saque se dispara sobre 22 %, el tiro curvo necesita más fuerza y curva, el aviso de disco falla ocasionalmente y el balón 3D necesita mejora. La conducción sigue pendiente de mejorar y probar.
- [x] Implementado para nueva prueba: ignorar el primer evento de uso retrasado del saque, añadir salida al menú y aumentar ligeramente la curva y velocidad del tiro. Textura del balón ajustada; geometría y aspecto requieren más trabajo y revisión en juego.
- [x] Implementado para prueba: nuevo balón voxel inspirado en `Gemini_Generated_Image_c8l1w7c8l1w7c8l1.jpeg`, con silueta de esquinas recortadas y paneles en todas las variantes; revisado en vistas frontal y oblicua de Blockbench. Pendiente validar en movimiento y en la mano dentro de Bedrock.
- [x] Revisados los vídeos de las 22:13: se observa el saque activándose cerca del 22 % y tiros que recorren gran distancia y ganan altura. El usuario confirma el resto de funcionalidades. Ajustados para prueba la protección ante eventos tempranos y los valores del remate; queda pendiente validar en Bedrock.
- [x] Por solicitud del usuario: saque de portero alineado con el frisbee, inicia al mantener y finaliza al soltar o al máximo; se eliminó el segundo toque y la espera mínima. Pendiente confirmar los eventos táctiles en Bedrock.
- [x] Confirmado por el usuario: el saque del portero funciona correctamente.
- [x] Modelo de balón entregado por el usuario, preservando piezas y UV y escalado a la caja física: aspecto aprobado por el usuario.
- [x] Posición y tamaño de balón y frisbee en la mano aprobados por el usuario.
- [x] Confirmado por el usuario: se ve la mano al sostener los objetos deportivos.
- [x] Confirmado por el usuario: el giro visual reducido del balón se ve bien.
- [x] Confirmado por el usuario: la conducción se siente mejor en su prueba individual.
- [x] Confirmado por el usuario: el aviso de control aparece; el video muestra que seguía visible tras perder el balón.
- [x] Confirmado por el usuario en prueba individual: conducción y desaparición del aviso al perder el control, tras el ajuste. La disputa y los avisos entre jugadores siguen pendientes de validar.
- [ ] **En proceso:** validar en multijugador que el portero solo use las manos en su área, que el balón retenido se saque desde el área de origen y que un lanzamiento directo con la mano no marque gol.

### Falta validar y ajustar

- [ ] **En proceso:** el usuario confirma en prueba individual las cargas y tiros del balón y frisbee; faltan pruebas en ambas plataformas y confirmar ausencia de objetos perdidos o duplicados en otros escenarios.
- [ ] **En proceso:** comprobar que mantener usar y girar la cámara a la vez sea cómodo en móvil; ajustar sensibilidad y curva en ambos sentidos sin perjudicar el tiro recto.
- [ ] **En proceso:** el usuario confirma en prueba individual recogida, colocación, saque con distintas potencias y restricciones del portero. Falta validar en multijugador, con salto y balón sobre la línea de meta.
- [ ] **En proceso:** probar la nueva conducción y disputa con varios jugadores, incluido un robo durante la carga; validar bloqueos, rebotes, efecto y caños, compañeros, obstáculos y tacto. Ajustar según resultados.
- [ ] **En proceso:** probar trayectorias y colisiones en terreno plano, desniveles y bloques de altura parcial, sin romper las canchas existentes.
- [ ] **En proceso:** observar guantes y botas sobre un personaje real, de pie y caminando, en primera y tercera persona y en PC y móvil; corregir anclajes y posiciones que fallen.
- [ ] **En proceso:** revisar balón y disco sostenidos y en movimiento en ambas plataformas; ajustar escala, textura y legibilidad cuando sea necesario.
- [ ] **Pendiente:** documentar los problemas reproducidos y volver a probar las correcciones antes de incorporar más reglas complejas.

## Prioridad 2: organizador de partidos compartido

### Lo que ya existe

- [x] Implementado: equipos rojo y azul mediante etiquetas, marcadores, funciones de reinicio y modo de práctica de Ultimate sin etiquetas.
- [x] Implementado: guía breve dentro del juego mediante `/function warland_sports/help`.
- [x] Implementado para prueba: menú para PC y móvil con guías de ambos deportes y selección de equipo o práctica, accesible con `warland:sports_menu`. Cambia las etiquetas compartidas sin reiniciar marcadores.
- [x] Implementado para prueba: iconos, texto de botones legible y navegación a la pantalla anterior en las guías y equipos.
- [x] Implementado para prueba: la guía de Ultimate muestra su marcador global, los extremos que atacan y el saque pendiente, si lo hay.
- [x] Implementado para prueba: camisetas de equipo en la interfaz y marcador global de fútbol en su guía.
- [x] Implementado para prueba en 1.10.11: consulta paginada de centros de fútbol registrados en la dimensión actual, ordenada por distancia y con estado de comprobación; el marcador sigue siendo global.
- [x] Implementado para prueba en 1.10.12: abrir la ficha de cada centro y guardar sus coordenadas en el chat; se aclara que la comprobación del centro no verifica la cancha completa.
- [x] Confirmado por el usuario: la consulta del registro muestra la ubicación y el centro de la cancha.
- [x] Implementado para prueba en 1.10.15: controles en pantallas separadas por deporte y un único botón de regreso al final de cada pantalla.
- [x] Implementado para prueba en 1.10.17: elegir o quitar una cancha registrada como referencia personal persistente desde cualquiera de los deportes, con estado del centro y sin alterar marcadores o equipos.
- [x] Implementado para prueba en 1.10.17: orientación privada bajo demanda hacia esa referencia, con distancia horizontal, altura y aviso de dimensión distinta.
- [x] Implementado para prueba en 1.10.17: consulta privada de zonas de ataque actuales de Ultimate para ambos equipos, con recordatorio opcional en el chat.
- [x] Implementado para prueba en 1.10.18: sesión mundial de Ultimate que se abre y cierra desde el menú y a la que cada jugador se une o sale voluntariamente. Es una base para la regla de desplazamiento, sin partidos aislados por cancha ni reinicio de marcadores.
- [x] Implementado para prueba en 1.10.20: marcador global visible en la sesión de Ultimate, lista de participantes conectados por equipo y anuncio del marcador global al cerrarla sin reiniciarlo.
- [x] Implementado para prueba en 1.10.21: estado persistente por deporte, dimensión y centro; inicio y fin de partidos de fútbol desde la ficha, con goles y marcador propios de la cancha. La práctica sin partido conserva el comportamiento anterior.
- [x] Diseñados el registro, la selección y la migración progresiva de partidos por cancha: [diseño](diseno_partidos_por_cancha.md). La integración ha comenzado por fútbol; Ultimate y la migración explícita siguen pendientes.

### Por hacer

- [ ] **En proceso:** completar el organizador de partidos; el menú inicial de guías y equipos requiere validación en ratón y tacto.
- [ ] **En proceso:** validar la selección de equipo en ambos deportes; elegir deporte en el menú muestra su guía, aún no crea ni selecciona un partido.
- [ ] **Pendiente:** configurar duración del partido de fútbol o puntos objetivo de Ultimate.
- [ ] **Pendiente:** mostrar marcador y tiempo o puntos objetivo, junto con el estado del partido, sin saturar la pantalla.
- [ ] **Pendiente:** añadir inicio, pausa, reinicio y final de partido, con resultado claramente anunciado.
- [ ] **Pendiente:** conservar un modo práctica que no obligue a crear equipos o iniciar un partido.
- [ ] **En proceso:** validar la consulta, las fichas y la referencia personal de cancha en móvil y PC; quedan pendientes la selección para un partido y el aislamiento de su marcador y equipos, con migración explícita antes de cambiar el marcador global actual.
- [ ] **Pendiente:** probar partidas simultáneas, desconexiones, recarga del mundo y recuperación del estado.

## Prioridad 3: fútbol

### Lo que ya existe

- [x] Implementado: conducción, patadas con carga, vaselina, cabezazo, efecto y caño.
- [x] Implementado: atajadas, captura y desvío del portero; recogida y saque del balón.
- [x] Implementado para prueba: aviso distinto al desviar y aviso con equipo y coordenadas del balón en las reanudaciones.
- [x] Implementado para prueba: aviso discreto al equipar guantes fuera del área o salir de ella; no se repite continuamente.
- [x] Implementado: detección de gol y anuncio de reanudaciones de banda, córner y saque de meta; fuera de juego y faltas simplificados. Estas reglas siguen requiriendo validación y no cubren todas las infracciones.

### Por hacer

- [x] Implementado y probado individualmente por el usuario: conducción con toques espaciados en la dirección del movimiento; la entidad conserva su inercia. Añadido para prueba un aviso discreto mientras se controla el balón.
- [x] Implementado para prueba: disputa automática basada en cercanía sostenida, con protección frente a cambios repetidos y sin robo entre compañeros identificados. Pendiente validación multijugador en juego.
- [ ] **En proceso:** validar en juego los sonidos y avisos de captura y desvío del portero.
- [ ] **En proceso:** el usuario confirma el aviso al entrar y salir del área en su prueba individual; falta validar en ambas plataformas y con equipos en multijugador.
- [ ] **En proceso:** validar en juego los avisos de equipo y lugar de reanudación; evaluar una marca temporal que no tape la cancha.
- [ ] **Pendiente:** diseñar e implementar una tanda de penaltis opcional para dos o más jugadores: turnos, cinco tiros iniciales y desempate.
- [ ] **Pendiente:** revisar el equilibrio del caño y el efecto tras las pruebas reales antes de ampliar sus reglas o añadir más tipos de tiro.

## Prioridad 4: Ultimate Frisbee

### Lo que ya existe

- [x] Implementado: lanzamiento, curva, martillo, recepción, puntuación en zonas y cambio de dirección tras un punto.
- [x] Implementado: saque manual tras un punto y bloqueo del siguiente punto hasta que el equipo contrario recibe o recoge el disco.
- [x] Implementado para prueba: aviso breve al interceptar que identifica al equipo que recibe el disco.
- [x] Implementado para prueba: extremos de ataque al recibir y después de cada punto; aviso próximo con coordenadas cuando cae un disco lanzado por un equipo.
- [x] Implementado para prueba en 1.10.19: el rival cercano que marca puede desviar el disco al salir; los demás jugadores se detectan a lo largo de cada tramo de vuelo, incluso en pases cortos y rápidos. Una recepción posterior al desvío sigue siendo posible antes de que el disco toque el suelo.

### Por hacer

- [ ] **En proceso:** validar avisos de recepción y extremos de ataque en ambos equipos, especialmente tras cambiar de lado. La posesión global aún no se rastrea de forma completa.
- [ ] **En proceso:** validar el aviso de disco caído e intercepción; sigue pendiente identificar las salidas y determinar qué equipo continúa conforme a las reglas.
- [ ] **En proceso:** conteo opcional de Ultimate implementado para prueba en 1.10.13: 8, 10 o 15 segundos; defensor rival a 3 bloques; avisos privados por chat. Se desactiva por defecto y para jugadores sin equipo. Es orientativo, requiere disco seleccionado y no cambia la posesión automáticamente; validar en multijugador antes de ampliar las reglas.
- [ ] **En proceso:** la regla de desplazamiento reemplaza el antiguo aviso en 1.10.18. Solo afecta a quienes se unan a un partido abierto; después de alejarse más de 3 bloques con un disco, bloquea el lanzamiento hasta volver a 2,5 bloques del pivote, conservando el disco. El conteo opcional se pausa durante la infracción. Es una adaptación aproximada: aún no identifica un disco oficial único ni determina automáticamente pérdidas de posesión; validar antes de ampliar las reglas.
- [ ] **Pendiente:** comprobar puntos, saques, intercepciones y aterrizajes en zona con dos equipos y jugadores en PC y móvil.

## Prioridad 5: presentación y experiencia de usuario

- [x] Implementado: portada suministrada por el usuario como icono de los paquetes de recursos y comportamiento; pendiente comprobar su aparición en Minecraft.

- [x] Implementado: barra de potencia y confirmaciones básicas compartidas entre los dos deportes.
- [x] Implementado: texturas ajustadas para algunos objetos y eliminación del marco blanco repetido de los bloques interiores del área penal.
- [x] Implementado para prueba: iconos y texturas del frisbee, balón, guantes y botas basados en las cuatro imágenes de referencia; modelos `.bbmodel` sincronizados y vistas estáticas revisadas en Blockbench. Ver [dirección gráfica](DIRECCION_GRAFICA.md).
- [ ] **Pendiente:** definir un lenguaje visual coherente: rojo y azul para equipos; mensajes cortos y legibles para posesión, punto, faltas y reanudaciones.
- [ ] **Pendiente:** diferenciar sonidos de punto, captura, desvío y falta sin resultar invasivos.
- [ ] **Pendiente:** revisar el indicador de efecto y las barras en pantallas móviles pequeñas y en PC.
- [ ] **Pendiente:** ampliar y revisar las guías consultables dentro del juego sin mostrar instrucciones largas continuamente durante la partida.
- [ ] **Pendiente:** mejorar el aspecto de la cancha con césped discreto, líneas legibles y zonas reconocibles que encajen con Minecraft vanilla.
- [ ] **En proceso:** evaluar el recordatorio privado y bajo demanda de las zonas de ataque de Ultimate; no pinta ni modifica la cancha.
- [ ] **En proceso:** el usuario confirma el aspecto general en su prueba individual; faltan las demás plataformas, variantes y situaciones multijugador.

## Referencias del proyecto

- [Manual y estado implementado](warland_sports_manual.md).
- [Revisión técnica](#archivo-revision-tecnica-inicial).
- [Arquitectura y limitaciones conocidas](#archivo-arquitectura-inicial).
- [Guía de prueba de Ultimate](frisbee_ultimate/ultimate_field_test_guide.md).
- [Guía de cancha de fútbol](soccer/soccer_field_guide.md) y [pruebas anteriores](#archivo-prueba-feedback4).


## Copia del plan inmediatamente anterior a la actualización de decisiones D1–D8

Esta copia conserva el plan vigente antes de los cambios documentales; para el estado actual consultar [PLAN_DESARROLLO.md](PLAN_DESARROLLO.md).

# Warland Sports: plan y seguimiento

Referencia: **1.10.21**. Historial íntegro y feedback: [CHANGELOG_PRUEBAS.md](CHANGELOG_PRUEBAS.md).

**Congelación de reglas nuevas:** no añadir reglas complejas hasta completar la [ronda multijugador](PLAN_PRUEBA_MULTIJUGADOR.md). El análisis de posesión es únicamente una propuesta.

Estados: **Por hacer** (sin implementar); **En desarrollo** (implementación abierta); **Por validar** (implementada con comprobaciones pendientes); **Hecho** (confirmada en juego y sin validaciones pendientes). «Versión no documentada» indica que el historial no especifica la versión inicial.

## Prioridad 1: controles, físicas y pruebas reales

- **Por validar** — Carga y barra de potencia de ambos deportes; versión inicial no documentada. Confirmadas individualmente. Aceptación: cargas corta, media y máxima en PC y móvil, con dos jugadores, sin pérdida ni duplicación.
- **Por validar** — Curvatura compartida, recto y martillo; versión inicial no documentada. Confirmados individualmente; aceptación: ambos sentidos, fuerza y comodidad móvil/PC sin perjudicar el tiro recto.
- **Por validar** — Reserva y restauración del objeto al lanzar; versión inicial no documentada. Aceptación: fallos y reintentos sin duplicar ni perder balón o disco, en ambas plataformas.
- **Por validar** — Caño, bloqueos y rebotes de fútbol; versión inicial no documentada. Caño confirmado individualmente; aceptación: rival presente, distintas potencias, con y sin efecto, sin atravesar cuando no corresponde.
- **Por validar** — Portero: recoger en ambas áreas, colocar mirando al suelo y lanzar con carga; mapeo para cancha automática, versiones 1.8.0–1.9.1 y ajustes posteriores. Confirmado individualmente; aceptación: cargas corta/media/máxima, dos jugadores, PC y móvil, balón sobre línea y salto, sin duplicados.
- **Por validar** — Restricciones del portero y origen del balón retenido; versión inicial no documentada. Confirmadas individualmente; aceptación: manos solo en área propia, sin colocar/lanzar en otra área y sin gol directo de mano, con rival.
- **Por validar** — Conducción y aviso de control de fútbol; mejora posterior a 1.9.1, versión exacta no documentada. Confirmados individualmente, incluida desaparición del aviso; aceptación: disputa, pérdida y recuperación del balón con dos jugadores en PC/móvil.
- **Por validar** — Disputa automática y robo durante la carga; versión inicial no documentada. Aceptación: rivales, compañeros, cambio de posesión, carga interrumpida y obstáculos sin teletransportes ni bloqueos.
- **Por validar** — Trayectorias y colisiones en terreno plano, desniveles y bloques parciales; versión no documentada. Aceptación: aterrizaje y recogida coherentes sin modificar la cancha en PC y móvil.
- **Por validar** — Guantes, botas, mano visible y objetos sostenidos; versiones de los modelos no documentadas. Aspecto individual aprobado; aceptación: primera/tercera persona, quieto y caminando, ambas plataformas y variantes.
- **Por validar** — Balón 3D suministrado y giro reducido; versión no documentada. Diseño y movimiento aprobados individualmente; aceptación: escala, textura y giro en ambas plataformas y durante multijugador.
- **Por hacer** — Registrar problemas reproducidos y repetir las pruebas tras corregirlos antes de ampliar reglas; aceptación: resultado, versión, dispositivo y vídeo cuando exista.

## Prioridad 2: organizador de partidos compartido

- **Por validar** — Equipos por etiquetas, práctica, guías, iconos y navegación del menú; versiones iniciales no documentadas y controles separados en 1.10.15, iconos nuevos en 1.10.16. Menú anterior y camisetas confirmados parcialmente; falta ratón/tacto, selección en ambos deportes e iconos nuevos.
- **Por validar** — Consulta de centros registrados, fichas y coordenadas; 1.10.11–1.10.12. Consulta del centro confirmada; falta PC/móvil y zonas descargadas.
- **Por validar** — Referencia personal de cancha, orientación y zonas de ataque; 1.10.17. Falta comprobar dimensiones, persistencia, cambios de lado y PC/móvil.
- **Por validar** — Sesión global Ultimate, lista de participantes y marcador/anuncio global; 1.10.18–1.10.20. Falta comprobar participación, salida, cierre, desconexión y recarga. El marcador puede incluir jugadas ajenas a la sesión.
- **En desarrollo** — Partidos de fútbol por cancha y estado compartido por dimensión, centro y deporte; 1.10.21. Aceptación: dos canchas simultáneas con goles independientes, inicio/cierre, desconexión y recarga, sin modificar marcadores históricos; pendiente aislamiento de equipos y pruebas reales.
- **En desarrollo** — Aislamiento de Ultimate, saques, posesión y equipos por partido; base 1.10.21. Aceptación: dos partidos no comparten equipo, puntos, dirección ni saque y sobreviven a recarga; preservar práctica y datos anteriores.
- **Por hacer** — Migración explícita y reversible de marcadores históricos, y resolución de canchas solapadas; diseño documentado, implementación pendiente. Aceptación: ninguna asignación automática ambigua y recuperación del estado anterior.
- **Por hacer** — Configurar duración de fútbol o puntos objetivo de Ultimate; versión no aplicable. Aceptación: valor visible y aplicado solo al partido elegido.
- **Por hacer** — Marcador y tiempo u objetivo visibles sin saturar; versión no aplicable. Aceptación: información legible en móvil y PC, aislada por cancha.
- **En desarrollo** — Ciclo completo de partido: pausa, reinicio y resultado aislados; inicio y fin parciales en 1.10.18/1.10.21. Aceptación: cada acción afecta solo al partido elegido y no interrumpe la práctica exterior.
- **Por validar** — Modo práctica sin iniciar partido; versión inicial no documentada. Confirmada individualmente para desplazamiento; falta coexistencia con partidos y canchas simultáneas.

## Prioridad 3: fútbol

- **Por validar** — Patadas con carga, vaselina, cabezazo y efecto; versión inicial no documentada. Tiros individuales confirmados; faltan colisiones y equilibrio multijugador.
- **Por validar** — Atajadas, desvíos, sonidos y mensajes de portero; versiones iniciales no documentadas. Guantes, recogida y aviso de área confirmados individualmente; faltan desvíos, salto, sonidos y PC/móvil.
- **Por validar** — Goles, bandas, córners, saque de meta, fuera de juego y faltas simplificados; versión inicial no documentada. Los avisos de banda se confirmaron; faltan destinatario, coordenadas y multijugador.
- **Por hacer** — Evaluar una marca temporal discreta de reanudación; versión no aplicable.
- **Por hacer** — Tanda opcional de penaltis para dos o más jugadores, cinco tiros y desempate; versión no aplicable.
- **Por hacer** — Revisar el equilibrio del caño y efecto después de pruebas reales; versión no aplicable.

## Prioridad 4: Ultimate Frisbee

- **Por validar** — Lanzamiento, recepción, curva y martillo; versión inicial no documentada. Lanzamiento individual y aspecto general confirmados; faltan pases multijugador y PC/móvil.
- **Por validar** — Puntos, extremos de ataque, saque manual tras punto y bloqueo hasta recibir/recoger; versión inicial no documentada. Falta validar ambos equipos, cambios de lado, zonas, saques y recarga.
- **Por validar** — Intercepción, bloqueo de rival y detección continua de trayectoria; 1.10.19. Falta probar con dos o tres jugadores, pases rápidos, cortos, curvos y altos en ambas plataformas.
- **Por validar** — Aviso y recogida de disco caído; versiones iniciales no documentadas, práctica añadida en 1.10.15. Usuario confirmó correcciones de 1.10.15; faltan intercepción, salidas, equipo que continúa y casos multijugador.
- **Por validar** — Conteo opcional de posesión de 8/10/15 segundos; 1.10.13. Aviso orientativo con disco seleccionado y rival a 3 bloques; falta comprobar marcaje, cambio de defensor, pausa y vencimiento multijugador.
- **Por validar** — Desplazamiento como regla solo para participantes; 1.10.18. Confirmados individualmente entrenamiento libre, bloqueo, regreso, cambio de ranura y salida; faltan otros dispositivos, recarga y multijugador.
- **Por hacer** — Identificar salidas y determinar equipo que continúa; versión no aplicable. Pendiente de la ronda y del modelo de posesión.

## Prioridad 5: presentación y experiencia de usuario

- **Por validar** — Portada suministrada como icono BP/RP; versión no documentada. Comprobar aparición en Minecraft.
- **Por validar** — Barra compartida y confirmaciones; versión inicial no documentada. Revisar indicador de efecto y legibilidad en PC/móvil.
- **Por validar** — Texturas de cancha y equipamiento inspiradas en referencias, modelos y vistas de Blockbench; versiones iniciales no documentadas. Aspecto general aprobado individualmente; faltan plataformas, variantes y situaciones multijugador. Ver [dirección gráfica](DIRECCION_GRAFICA.md).
- **Por validar** — Recordatorio privado de zonas de ataque; 1.10.17. Comprobar claridad y cambios de lado sin modificar la cancha.
- **Por hacer** — Lenguaje visual coherente de equipos, posesión, puntos y reanudaciones; versión no aplicable.
- **Por hacer** — Diferenciar sonidos de punto, captura, desvío y falta sin resultar invasivos; versión no aplicable.
- **Por hacer** — Ampliar y revisar guías dentro del juego; versión no aplicable.
- **Por hacer** — Mejorar césped, líneas y zonas de la cancha con estilo vanilla; versión no aplicable.

## Referencias del proyecto

- [Manual y estado implementado](warland_sports_manual.md); [revisión técnica](#archivo-revision-tecnica-inicial); [arquitectura y limitaciones](#archivo-arquitectura-inicial).
- [Diseño de partidos por cancha](diseno_partidos_por_cancha.md); [análisis de posesión Ultimate](diseno_posesion_ultimate.md); [guion multijugador](PLAN_PRUEBA_MULTIJUGADOR.md).
- [Guía Ultimate](frisbee_ultimate/ultimate_field_test_guide.md); [cancha de fútbol](soccer/soccer_field_guide.md); [pruebas anteriores](#archivo-prueba-feedback4).

## Ítems ambiguos

- **Alcance de «posesión» en Ultimate:** el plan propone disco de partido único, pero desplazamiento cuenta cualquier disco del inventario y el conteo exige uno seleccionado. ¿Qué disco define la posesión oficial cuando hay varios? Ver análisis.
- **Partido frente a práctica:** en fútbol la cancha activa suma goles sin verificar afiliación al partido; Ultimate permite puntuar con equipos globales sin unirse a la sesión. ¿Qué jugadores y jugadas deben contar para cada partido?
- **Canchas solapadas o superpuestas:** el diseño pide selección explícita, pero `nearestCenter` elige por distancia horizontal. ¿Cómo debe resolverse la cancha del balón si las áreas coinciden o tienen distinta altura?
- **Marcadores históricos:** se solicita migración explícita y reversible, pero no se define si trasladar, copiar o conservar como archivo los datos globales y cómo resolver conflictos.
- **Sesión Ultimate antigua:** la versión 1.10.20 es global, mientras el objetivo posterior exige partidos por cancha. ¿Qué ocurre con una sesión global activa o sus participantes durante la migración?
- **Estado del modo práctica:** el plan anterior lo enumera como existente y también pendiente de conservar. Se deja como «Por validar» por confirmación individual parcial; falta precisar qué debe ocurrir al coexistir con partidos aislados.
- **Aviso de disco caído:** el usuario confirmó los cambios de 1.10.15, pero no se detalló si la prueba incluyó tanto práctica como equipo y repeticiones; no se infiere esa cobertura.
- **Referencia solicitada:** el archivo encontrado se llama [archivo histórico de Plam_Desarrollo_update.md](#archivo-reorganizacion-inicial), no `Plan_Desarrollo_update.md`; contiene instrucciones de reorganización, pero no un glosario ni una sección de limitaciones de Bedrock. ¿Existe otro documento que deba consultarse como referencia?


## Confirmación posterior del usuario: cargas y terreno irregular

- El usuario confirma que las cargas al 20 %, 60 % y 100 % funcionan en fútbol, tanto con el balón como con el portero, y en Ultimate con el disco, en una prueba de dos jugadores: uno en PC y otro en móvil.
- También confirma que funcionaban correctamente en montañas, planicies y bioma nevado, con los mismos jugadores y dispositivos. En la nieve observó que el frisbee se esconde bajo la capa; considera realista el efecto. La facilidad para localizarlo y recogerlo queda por comprobar.
- El informe relacionado [Feedback_1.md](Feedback_1.md) registra Minecraft 1.26.62 y addon 1.10.21. Falta comprobar cómo afectan al aterrizaje y la recogida los bloques parciales, incluida la capa de nieve.


## Ronda multijugador y levantamiento de la congelación — 12 de noviembre de 2026

- El usuario levantó expresamente la congelación para continuar el desarrollo. Quedan escenarios y casos sin registrar; no se consideran superados por esta decisión.
- [Feedback del usuario](Feedback_1.md): Minecraft 1.26.62, addon 1.10.21, jugadores en PC y móvil. Se probaron control, disputa, interrupción de carga, bloqueo con el cuerpo, vaselina y cabezazo. El usuario observa que el caño funciona con poca frecuencia.
- Se reportan dos partidos simultáneos de fútbol con marcadores independientes. Los equipos siguen siendo globales.
- Fallo conocido reportado: en la cancha se pueden colocar bloques y luego no se pueden quitar. El código cancela la rotura en la zona protegida; la corrección está pendiente de validar.
- Ultimate: el usuario reporta un pivote en el área que desapareció tras rehacer el partido y dudas sobre puntos y cambio de extremos; queda pendiente investigarlos. El conteo sigue siendo orientativo según la decisión vigente.
- Resultado individual de cada caso y vídeo: [feedback](Feedback_1.md), vídeo mencionado como `feedback_video.mp4`.


## Versión 1.10.22 para prueba

- Ajustada la probabilidad de caño cuando se cumplen sus condiciones: de 8 % + 47 % de la carga a 10 % + 55 % de la carga. La probabilidad máxima pasa de 55 % a 65 %; siguen vigentes las condiciones de dirección, altura, rival y bloqueo. Pendiente comprobar equilibrio y frecuencia en Bedrock con jugadores de PC y móvil.
- Comprobaciones locales: compilación TypeScript, comprobación de tipos y regresiones de fútbol superadas. No equivalen a una prueba en juego.
- El fallo de bloques colocados en cancha permanece pendiente.


## Versión 1.10.23 para prueba: protección de cancha

- Se intercepta la interacción antes de colocar bloques reconocidos en la zona protegida, así como letreros, camas, puertas, estandartes y cubos de agua/lava identificados por su nombre. No se rellenan ni eliminan bloques. La protección de rotura y la excepción `warland_field_editor` se conservan.
- Para retirar bloques ya colocados, un editor autorizado puede usar `/tag @s add warland_field_editor`, retirarlos y después ejecutar `/tag @s remove warland_field_editor`. No se cambian automáticamente construcciones existentes.
- Comprobaciones locales: compilación TypeScript, tipos, regresiones de fútbol y recursos de cancha superados. Pendiente probar en Bedrock PC/móvil con bloques, objetos deportivos, acceso del editor, bordes y objetos colocables especiales; la API local no dispone de un evento cancelable específico de colocación.


## Versión 1.10.24 para prueba

- El usuario confirma en móvil que la construcción despejó los bloques sobre la cancha y que pudo recoger el disco oculto por nieve. El feedback anota 1.10.21, aunque el servidor estaba configurado para una versión posterior; queda pendiente verificar la versión exacta probada.
- Conteo obligatorio de 10 segundos para participantes de Ultimate, visible para portador y defensor, con transferencia al defensor y reintento si su inventario está lleno. Sin conteo en práctica. Se eliminó el ajuste. Pendiente validar en Bedrock.
- Añadidos avisos de zona defensiva y de saque pendiente para explicar por qué una recepción no suma punto. Pendiente validar; la anotación sigue usando el estado global existente.
- Pruebas locales: compilación, conteo, menú, frisbee, movimiento y recursos de cancha.


## Versión 1.10.25 — dummy, fase 1

- Añadidas tres entidades con huevos y recursos suministrados. No participan en reglas deportivas; las etiquetas de equipo y la sincronización de apariencia quedan pendientes. Validación exclusivamente estática; falta la prueba móvil.


## Dummy: resultados de fase 1 y versión 1.10.26

- Usuario confirma que los tres huevos generan sus uniformes correctos; los modelos se ven bien y persistieron al alejarse más de mil bloques y tras salir y volver a entrar al servidor. No consta el dispositivo ni una confirmación específica de los demás criterios.
- Fase 2 implementada para prueba: menú de creación, etiquetas para dummies creados desde el menú, interruptor global y eliminación de entidades disponibles. Los dummies en zonas descargadas pueden permanecer; las reglas aún no usan el interruptor. Sin validación en Bedrock.


## Feedback móvil: fases 1 y 2 del dummy

- **Fase 1 — Pasa**, Minecraft 1.26.62, addon 1.10.25, móvil: usuario confirma tres huevos y uniformes, modelos, persistencia tras alejarse más de mil bloques y reconectar, resistencia a golpes, ausencia de empuje, eliminación por comandos y ausencia de errores de consola. Reporta que el jugador puede atravesar el dummy. Fuente: [prueba de fase 1](dummy/PRUEBA_FASE1.md).
- **Fase 2 — Pasa**, Minecraft 1.26.62, addon 1.10.26, móvil: usuario confirma creación y eliminación desde menú, ajuste desactivado inicialmente y persistencia del valor tras reconectar. Reporta que los dummies aparecen mirando a la derecha y pide que las herramientas de desarrollo tengan un menú separado. Fuente: [prueba de fase 2](dummy/PRUEBA_FASE2.md).
- No se considera que estas pruebas confirmen reconocimiento del dummy en reglas deportivas; esa funcionalidad corresponde a la fase 3.


## Versión 1.10.27 — revisión previa a fase 3

- Se agregó el objeto independiente `warland:development_tools`, también entregado por `/function warland_sports/test_tools`; ya no se accede desde el menú deportivo.
- Los dummies creados con herramientas se orientan hacia el jugador; pendiente de comprobar en Bedrock.
- La colisión sigue pendiente: el usuario atraviesa el dummy. El componente moderno de empuje requiere revisar la compatibilidad con versiones anteriores; no se considera corregido.


## Feedback actualizado y alcance de colisión del dummy

- El usuario confirma que las herramientas están en el nuevo menú y los dummies aparecen mirando al jugador. El dato se añadió a [prueba de fase 2](dummy/PRUEBA_FASE2.md), cuyo encabezado conserva la versión 1.10.26; la actualización no registra por separado versión ni dispositivo.
- El usuario acepta descartar la colisión física entre jugador y dummy si no es necesaria para las mecánicas de prueba. Según lectura de código, caño, bloqueo de disco y marcaje pueden adaptarse mediante distancias y trayectorias, pero hoy consultan jugadores: la detección de dummy aún no está implementada ni probada. Esto no demuestra que una colisión física sea imposible.

## Versión 1.10.28 — dummy, fase 3 para validar

- Con el interruptor activo, un dummy de equipo contrario creado desde el menú puede actuar como marcador pasivo en Ultimate y bloquear un lanzamiento cercano; también puede intervenir en el contacto bajo del balón y en un intento de caño. No recibe discos, no es jugador ni se incorpora a una sesión. Con el interruptor apagado no se consulta a los dummies desde estos sistemas.
- Cuando vence el conteo ante un dummy, se comunica el vencimiento como prueba y el jugador conserva su disco. No se simula ni se valida una transferencia. La disputa activa, el robo y la recepción necesitan personas; los huevos no asignan etiquetas de equipo.
- Pruebas automáticas de tipos, conteo, contacto de disco, fútbol y regresiones aprobadas; falta la [validación en Bedrock](dummy/PRUEBA_FASE3.md). Las pruebas automáticas no demuestran comportamiento físico ni presentación en móvil.

## Feedback de fase 3 y versión 1.10.29

- **Fase 3 — Pasa**, addon 1.10.28, Minecraft 1.26.62, móvil y PC, según [feedback](dummy/PRUEBA_FASE3.md): el usuario confirma conteo y aviso, bloqueo del disco, ausencia de reconocimiento al desactivar el interruptor, bloqueo y caño de fútbol y exclusión de los dummies de los participantes. No sustituye una ronda con varias personas.
- Fase 4 para validar: el menú configura el dummy más cercano para quietud, seguimiento o patrulla y permite activar su receptor. El movimiento está limitado a pequeños pasos en suelo llano, se detiene ante obstáculos y depende del interruptor. Usa los huesos existentes para una animación de marcha.
- El receptor del mismo equipo o neutro en práctica detiene el disco o el balón; el disco continúa como entidad existente y cae para ser recogido. No se llama a la puntuación de una recepción de jugador, ni se asigna posesión al dummy. La recepción simulada no verifica un punto ni un saque real.
- Comprobados tipos y regresiones automáticas, incluidos movimiento, menú, recepción de prueba y conservación del disco; pendiente [prueba en Bedrock](dummy/PRUEBA_FASE4.md).

## Feedback de fase 4 y versión 1.10.30

- **Fase 4 — Pasa**, addon 1.10.29, Minecraft 1.26.62, PC y móvil: el usuario informa que el dummy sigue, bloquea, recibe pases, patrulla y se configura correctamente. Considera el seguimiento demasiado lento y solicita reunir activación y desactivación del receptor en un solo botón. Fuente: [prueba y feedback](dummy/PRUEBA_FASE4.md); vídeo indicado allí.
- Versión 1.10.30 para validar: seguimiento más rápido con pasos de 0,35 bloques cada dos ticks; la patrulla mantiene su velocidad anterior con pasos de 0,1 bloques cada dos ticks. El menú muestra un botón para activar o desactivar el receptor del dummy seleccionado al abrir la pantalla, con su estado actual. Se conserva el control de obstáculos y distancia de configuración.
- Pruebas automáticas aprobadas para movimiento, interruptor, menú, contacto y regresiones deportivas; falta comprobar velocidad, animación y menú actualizado en Bedrock.

## Revisión del dummy 1.10.30 y reanudación del desarrollo

- **Revisión 1.10.30 — Pasa**, Minecraft 1.26.62, móvil: el usuario informa que la velocidad de seguimiento es cómoda, la interfaz con un solo botón se ve más limpia y el dummy se queda quieto al desactivar las reglas. Fuente: [prueba de fase 4](dummy/PRUEBA_FASE4.md). La revisión no registra PC.
- El usuario levanta expresamente la pausa del desarrollo general y anuncia nuevos errores que desea comunicar. Las pruebas deportivas pendientes no se consideran aprobadas por esta decisión.

## Versión 1.10.31 — protección de cancha y objetos deportivos

- El usuario reporta explosiones que dañan la cancha e interferencia de flechas y cañas en balón y disco; solicita expulsar de la cancha a quien lleve o recoja objetos ajenos al deporte sin eliminar su inventario.
- Para prueba, las baldosas deportivas son resistentes a explosiones y el evento de explosión conserva también bloques en la zona protegida de la cancha registrada, incluidas las porterías. La explosión puede afectar bloques fuera de esa zona.
- Una comprobación por tick revisa inventario y equipo de jugadores dentro de la zona protegida. Solo permite las botas, los guantes, los balones y discos del addon, y los menús deportivo y de pruebas; si hay otro objeto intenta mover al jugador a suelo seguro fuera de la zona. No elimina ni traslada objetos. Si no se puede leer el inventario o no se encuentra una salida segura, reintenta; no se promete expulsión hasta que pueda hacerlo.
- Ante impactos notificados por Bedrock de flechas o anzuelos, se intenta restaurar la última velocidad deportiva. Los anzuelos cercanos a un balón o disco se retiran como entidades; la caña permanece en el inventario del jugador. El efecto real y el orden de eventos están pendientes de prueba; no se asegura inmunidad absoluta.
- Pruebas de tipos, protección, impactos y regresiones de ambos deportes aprobadas en simulación. Falta la [prueba en Bedrock](PRUEBA_PROTECCION_CANCHA.md), especialmente TNT junto a porterías, objetos adquiridos dentro y flechas/cañas desde fuera.

## Feedback de protección 1.10.31 y corrección 1.10.32

- El usuario marca **Pasa** en Minecraft 1.26.62, PC y móvil, con una incidencia: la TNT no destruye la cancha, pero el cristal de la portería se rompe con la mano y con TNT. Confirma la expulsión por objetos ajenos al entrar, recogerlos dentro y volver a conectarse para caer en la cancha. Indica que las cañas ya no afectan al balón ni al disco; el texto «ni las cañas ni los frisbee» no confirma de forma inequívoca las flechas. Fuente: [feedback](PRUEBA_PROTECCION_CANCHA.md).
- La estructura trasera de una portería quedaba fuera de la zona protegida porque el cálculo combinaba el centro del bloque central con las coordenadas de esquina de los bloques. La versión 1.10.32 amplía el límite; pruebas automáticas recorren el cristal y marco de ambas porterías, así como el cristal de la cancha compacta. Pendiente comprobar golpes y TNT en Bedrock en los dos lados.

## Revisión de protección 1.10.32

- **Pasa**, Minecraft 1.26.62, PC y móvil: el usuario indica que el cristal ya no se rompe y que las flechas y la caña no afectan al balón ni al disco. La lista pedía probar mano y TNT en ambos lados; el feedback no desglosa esos casos por separado. Fuente: [prueba de protección](PRUEBA_PROTECCION_CANCHA.md).

## Confirmación de partidos y Ultimate

- Usuario informa **Pasa**, Minecraft 1.26.62, addon **1.10.32**, PC y móvil; posteriormente precisa que utilizó la última versión. En Ultimate, el conteo aparece a atacante y defensor, y al agotarse el disco pasa al rival. También confirma lanzamientos, aviso de disco caído, aviso del cambio de lado, espera del saque contrario, conservación del marcador al finalizar y bloqueo con posterior recogida del disco.
- En fútbol confirma que puede anotar en una cancha y después en otra manteniendo su equipo rojo, que cada gol suma en la cancha donde se produjo y que cada resultado permanece al finalizar. Esto confirma marcadores por cancha, no equipos independientes por partido.
- Sin resultados expresos para cambio de defensor, pausa del conteo, inventario lleno, práctica, intercepciones concretas y persistencia tras recargar; siguen pendientes.

## Antecedentes trasladados de ítems ambiguos

- **Lote A — equivalencia y D2/D6:** la base 1.10.32 puede sumar goles de práctica al marcador global, mientras el lote exige que la práctica nunca puntúe; además se solicita un control nuevo y equivalencia exacta al apagarlo. ¿Se acepta conservar la ruta antigua con el interruptor apagado, aplicar D2/D6 al activarlo y exceptuar únicamente la nueva interfaz de desarrollo? Ver [diseño propuesto](diseno_jugadores_por_partido.md).
- **Lote A — equipo de práctica:** el diseño anterior mantiene etiquetas globales para práctica, mientras el nuevo equipo oficial de fútbol se deriva de la pertenencia al partido. ¿Se acepta usar las etiquetas solo para relaciones de práctica, sin afiliación ni puntos, y reservar el equipo del partido para jugadas oficiales? Ver [diseño propuesto](diseno_jugadores_por_partido.md).
- **Lote A — autoría y gol:** el código 1.10.32 asigna el gol por la portería sin guardar un último jugador verificable en todos los contactos. ¿Se acepta invalidar un gol con autoría incierta o toque de dummy hasta otro contacto verificable, permitiendo autogoles de miembros? Ver [diseño propuesto](diseno_jugadores_por_partido.md).
- **Dummy atravesable:** el usuario acepta descartar el bloqueo físico del jugador. Confirma en 1.10.28 el caño, bloqueo del disco y marcaje mediante el reconocimiento de prueba; no se ha demostrado que una colisión física sea imposible.
- **Orientación y menú del dummy:** el usuario informó que los dummies creados desde el menú miraban hacia la derecha y pidió un menú de desarrollo separado. El usuario confirma en su feedback actualizado que el menú de herramientas está separado y los dummies miran hacia el jugador; el registro no especifica por separado versión y dispositivo de esta actualización.
- **Dummy y versión base:** resuelta por el usuario: 1.10.24 es la base de equivalencia; se conserva el registro anterior en la auditoría.
- **Dummy y conteo:** el usuario confirma el diagnóstico de vencimiento de 1.10.28 sin transferencia al dummy. El traspaso real sigue requiriendo un defensor jugador. Ver [auditoría](dummy/AUDITORIA_DUMMY.md).
- **Dummy y recepción de fase 4:** el usuario confirma pases y configuración en 1.10.29, y considera cómoda la nueva velocidad y más limpia la interfaz de 1.10.30 en móvil. La recepción sigue siendo simulada y no equivale a un punto o saque de un jugador; la revisión 1.10.30 no registra PC.
- **Guion de Ultimate:** actualizado al conteo fijo de 1.10.24 por solicitud del usuario; la referencia histórica todavía lo describe como orientativo.
- **Nueva decisión del usuario sobre Ultimate:** el conteo pasa a ser obligatorio en partido, de 10 segundos, visible para atacante y defensor y con consecuencias; se elimina su ajuste. En práctica no será obligatorio. Esta decisión sustituye el conteo orientativo descrito en la referencia. Implementado desde 1.10.24 mediante transferencia del disco seleccionado; el usuario confirma el caso normal, pero aún no hay disco oficial único y faltan casos límite. También confirma el aviso de cambio de lado y la espera del saque contrario; quedan pruebas de zonas y ambos equipos.
- **Protección de cancha:** en móvil el usuario confirma que, tras quitar la etiqueta de editor, no pudo colocar bloques; falta comprobar límites, objetos especiales y PC. El usuario reportó que puede colocar bloques que después no puede quitar. En 1.10.23 se cancela la interacción con bloques reconocidos y algunos objetos colocables en la zona protegida, con excepción para `warland_field_editor`; falta verificarlo en Bedrock y comprobar objetos especiales y los límites. Los bloques ya colocados pueden retirarse con la etiqueta de editor.
- **Acceso y protección:** el usuario confirma expulsión al entrar o recoger objetos ajenos y tras reconectar y caer desde lo alto; en 1.10.32 confirma protección del balón y disco frente a flechas y caña. Queda por comprobar el caso específico de canchas colindantes y salidas sin terreno seguro.
- **Cristal de las porterías:** el usuario marca «Pasa» para la revisión 1.10.32 e indica que el cristal ya no se rompe; la prueba pedía comprobar mano y TNT en ambas porterías. El feedback no detalla por separado cada lado y método.
- **D2 y D6 frente a la implementación:** la referencia indica que fútbol suma en una cancha activa sin verificar afiliación y Ultimate puntúa con equipos globales sin exigir unión a la sesión. ¿Cómo se aplicarán la pertenencia al partido y la exclusión de la práctica del marcador cuando se levante la congelación?


### Preparación y escenarios 9–10 anteriores a Lote A

Se conservan aquí literalmente al actualizar el guion a 1.10.33:

## Preparación

Usar **1.10.21**, ambos paquetes activos y un mundo de prueba respaldado. Participan A y B en toda la ronda; C es obligatorio en los escenarios 6 y 7, y opcional en el 5 y los demás escenarios. Preparar tres personas para completar la ronda. Usar al menos un dispositivo PC y uno móvil; intercambiar dispositivos o roles cuando sea posible. Registrar dos canchas suficientemente separadas mediante su centro y comprobar sus fichas. No inferir que los equipos sean por cancha: actualmente son etiquetas globales. Conservar los marcadores anteriores y no interpretar el marcador global como resultado exclusivo de un partido.

| Jugador | Dispositivo / controles | Versión Minecraft | Versión addon | Equipo |
|---|---|---|---|---|
| A |  |  | 1.10.21 |  |
| B |  |  | 1.10.21 |  |
| C (obligatorio en 6 y 7) |  |  | 1.10.21 |  |


9. **Dos canchas de fútbol.** Iniciar desde las fichas partidos en Cancha 1 y Cancha 2, elegir cada una como referencia y marcar en Cancha 1 mientras Cancha 2 no marca; luego marcar en Cancha 2. Esperado: los marcadores no se suman entre canchas; cerrar Cancha 1 no termina el partido de Cancha 2; la referencia muestra el partido correspondiente. Equipos siguen globales: no validar aislamiento de equipos como implementado. Comprobar también líneas, reanudaciones y distancia suficiente entre canchas. **Puede apoyarse en dummy: no** (ver [auditoría](dummy/AUDITORIA_DUMMY.md); funcionalidad aún no implementada).
10. **Desconexión y recarga.** Con partidos activos y marcadores conocidos, desconectar/reconectar A; guardar, salir y volver a entrar; comprobar fichas, sesión global Ultimate y referencia individual. Esperado: marcadores de cancha y participación persistentes según lo implementado; una sesión nueva requiere unirse de nuevo. Registrar cualquier diferencia, incluidos chunks descargados o centro retirado; no borrar ni migrar datos antiguos. **Puede apoyarse en dummy: parcial** (ver [auditoría](dummy/AUDITORIA_DUMMY.md); funcionalidad aún no implementada).


## 1.10.33 — Lote A implementado, pendiente de validación

El usuario aprobó el diseño y las cinco decisiones de su §10, con equipos por partido y puntuación de miembros activados por defecto. El segundo interruptor permite conservar equipos/lista con la ruta de puntuación 1.10.32; al apagar el primero se utiliza el comportamiento anterior. El diagnóstico se activa por jugador. Al iniciar un partido se ofrece unirse como rojo o azul, o no hacerlo; no hay afiliación automática. Un jugador pertenece como máximo a un partido de fútbol y el cierre lo libera. Las etiquetas globales siguen sirviendo para Ultimate, práctica y camisetas. No se migraron los marcadores históricos.

La autoría se guarda en el balón y se comprueba contra partido, afiliación y revisión. La modificación de marcador y la identidad de operación se guardan juntas. Si falta autoría, hay contacto dudoso, falla una escritura o cambia la configuración, se rechaza la puntuación; se avisa a miembros conectados y diagnóstico. Tras reiniciar scripts se exige un toque nuevo porque no se puede confirmar una escritura fallida anterior. La comprobación conservadora considera entidades próximas al recorrido, incluso dummies con sus herramientas apagadas; puede rechazar jugadas legítimas y su rendimiento queda para prueba real. El dummy no cuenta como miembro ni como autor de gol. Los datos de centros ausentes o no cargados se conservan.

Se añadieron pruebas automáticas de afiliación, persistencia simulada, cierre, dos canchas, los tres modos, cada vía de toque, goles, portero, dummy, formularios y regresiones. La ejecución automatizada no sustituye la prueba en Bedrock: el [guion del lote](PRUEBA_LOTE_A.md) reúne la ronda y sigue pendiente. Ultimate conserva sus scripts sin cambios.

Pendiente de validación, trasladado de Ítems ambiguos: «¿se conservan afiliaciones y huellas al descargar y recargar entidades, y se identifican correctamente los contactos reales del motor en Bedrock?» No requiere una decisión nueva; se comprueba con el guion.


## Ronda Lote A 1.10.33 — Minecraft 1.26.66

Dos jugadores, PC y móvil. El usuario confirma casos 1, 2, 3a–d, 6, 8, 9, 10, 11 y 12; en el 5 pasan patada, vaselina, efecto, rebote, autogol y cadena de toques; en el 7 pasan a y c. La lista muestra desconectados, los partidos y marcadores probados son independientes, la pertenencia persiste y el cierre libera miembros. Ultimate se observó sin cambios. Los textos exactos de H1–H3 no se registraron.

Pendientes: H1 rechazo de patada cerca de jugador sin tocar; H2 caño ante rival rechaza autoría; H3 saque seguido de toque, primero rechaza y después no avisa ni suma; H4 recarga sin cruce confirmado; H5 saque del portero rival toca al atacante y no suma, aviso sin confirmar y regla ambigua; H6 cabezazo difícil de dirigir. Centro descargado o retirado no probado. Detalle y diseño pendiente de aprobación en [diagnóstico](diagnostico_lote_a.md) y resultados originales en [guion](PRUEBA_LOTE_A.md).

### Avance de implementación A1 y B, sin validar

El hito 1 fue confirmado para continuar. Se añadió un selector mundial de semiancho horizontal de caja de contacto con valores 0,45, 0,60 y 0,75 bloques, predeterminado 0,60. El diagnóstico incluye el valor activo y cambiarlo invalida las huellas anteriores. El código del saque directo usa la ruta de avisos del lote A cuando la puntuación estricta está activa. Las pruebas de autoría, menús y regresión ejecutadas pasan; nada está validado en Bedrock.

**Pendiente:** hito 2 completo, incluidas pruebas para cada salida y garantía de avisos; hito 3 completo del reloj, cierre y marcador por cancha; hito 4 `PRUEBA_LOTE_A1_B.md`; hito 5, versión y paquete. La configuración del selector y el código compilado son cambios de trabajo aún no entregados como una versión nueva. El selector necesita pruebas propias de persistencia y diagnóstico. El paquete sigue en la versión previa y no debe considerarse una entrega del lote B.

### A1, hito 2 y selector — implementación para prueba

Completadas comprobaciones automáticas de persistencia de los tres márgenes y cambio de época, rechazo por no miembro, dummy y autor desconocido, cruce repetido, portería no verificable, marcador sin confirmar y saque directo del portero. El saque directo usa el canal de aviso esencial en puntuación estricta. La solución de avisos es mínima y depende de que Bedrock acepte la entrega del mensaje; el resultado real del cruce y las excepciones del motor requieren prueba en juego. El diagnóstico registra entidad, distancia y margen cuando existe información del contacto.

Archivos de este tramo: `src/bedrock/SoccerMatchData.ts`, `src/bedrock/SportsMenu.ts`, `src/soccer/SoccerTouch.ts`, `src/soccer/SoccerField.ts`, los JS generados correspondientes, `tests/soccer_membership.mjs`, `tests/soccer_lot_a_integration.mjs`, `tests/soccer_touch.mjs`, `tests/soccer_lot_a_menu.mjs` y `tests/sports_menu.mjs`. El hito 1 incluye además los cambios de cajas, caño y portero documentados anteriormente. Todo está pendiente de validación en Bedrock. El lote B queda pendiente para el siguiente paso.

### Entrega parcial 1.10.34

Creado y comprobado el paquete único `warlandMcaddon/warland_sports.mcaddon` con BP y RP 1.10.34. Los archivos del paquete coinciden con las carpetas compiladas. Compilación TypeScript y batería automática de fútbol, portero, dummy, Ultimate, persistencia y menús pasan. El guion parcial es [PRUEBA_LOTE_A1.md](PRUEBA_LOTE_A1.md). Sigue pendiente la prueba real en Bedrock, incluida la calibración y las rutas de aviso ante errores del motor.

Archivos adicionales de entrega: `behavior_packs/manifest.json`, `resource_packs/manifest.json`, `package.json`, `package-lock.json`, JS generados por TypeScript, `warlandMcaddon/warland_sports.mcaddon`, `PLAN_DESARROLLO.md` y `PRUEBA_LOTE_A1.md`. Las correcciones A1 incluyen además `src/soccer/SoccerPhysics.ts`, `SoccerFootContact.ts`, `SoccerPossession.ts`, `SoccerKickEngine.ts`, `GoalkeeperSystem.ts` y `tests/soccer_regression.mjs`. El lote B, su interruptor, reloj, marcador visible y guion combinado siguen sin implementar; se entregarán en el siguiente paso.

### Lote B — avance de desarrollo, sin validar

Se creó `src/core/SoccerClock.ts`, con registro persistible de tiempo restante por identidad de cancha y serial, y `tests/soccer_clock.mjs`. La prueba automática comprueba dos relojes independientes, recreación del almacén, error de escritura y eliminación aislada. La compilación TypeScript y esa prueba pasan. El JS generado correspondiente es `behavior_packs/scripts/core/SoccerClock.js`.

Este módulo aún no está conectado al juego: siguen pendientes el selector de duración, la ejecución del reloj, cierre automático y avisos, marcador visible, interruptor de desarrollo, pruebas de integración, `PRUEBA_LOTE_B.md`, versión 1.10.35 y empaquetado. El paquete existente continúa siendo 1.10.34 y no incluye este módulo nuevo. No se ha validado nada de B en Bedrock.

### Lote B, primer tramo para 1.10.35 — sin validar

Se conectaron selector de duración, reloj persistente, pausa por interruptor y cierre automático con resultado y liberación de miembros. Se añadieron pruebas automáticas del selector, persistencia, aislamiento de dos relojes, pausa, empate y cierre único. Archivos: `src/core/SoccerClock.ts`, `src/bedrock/SoccerClockRuntime.ts`, `src/bedrock/SportsMenu.ts`, `src/soccer/SoccerField.ts`, JS generados, `tests/soccer_clock.mjs`, `tests/soccer_clock_runtime.mjs`, `tests/soccer_lot_a_menu.mjs` y ajustes de mocks de regresión. El marcador visible sigue pendiente para el siguiente tramo; ningún resultado está validado en Bedrock. Guion: [PRUEBA_LOTE_B.md](PRUEBA_LOTE_B.md).

### Lote B, marcador visible y entrega 1.10.36 — sin validar

El marcador y tiempo se muestran a miembros conectados dentro de su cancha, con margen horizontal de dos bloques. Los mensajes de carga y control conservan prioridad durante dos segundos y el marcador no se muestra con un disco Ultimate seleccionado. La ficha informa tiempo o «Sin límite». El interruptor B apagado oculta el marcador y congela el reloj. Pruebas automáticas cubren prioridad, distancia, disco seleccionado, persistencia y aislamiento. Los scripts de Ultimate no se editaron. Archivos de este tramo: `src/core/ActionBar.ts`, `src/bedrock/SoccerClockRuntime.ts`, `src/bedrock/SportsMenu.ts`, `tests/soccer_score_bar.mjs`, `tests/soccer_clock_runtime.mjs`, `PRUEBA_LOTE_B.md`, `PLAN_DESARROLLO.md`, scripts generados y manifiestos de versión. La sincronización real en Bedrock, durabilidad ante interrupciones y presentación en móvil siguen pendientes.

La prueba automática confirma un solo anuncio cuando la escritura del marcador, el envío y la limpieza del reloj tienen éxito. Si el aviso se envía pero falla la limpieza del reloj, al reintentar podría repetirse; la API no ofrece una operación conjunta para enviar chat y guardar la limpieza. Se debe observar también el comportamiento ante reinicios y errores reales de escritura. El reloj utiliza tiempo del sistema durante la ejecución y guarda puntos de control por segundo; un cambio brusco del reloj del sistema o una caída puede afectar el tiempo recuperado.


### Ronda de usuario A1 y B · PC y móvil

- **A1:** roce y caño reportados como correctos con 0,45 y 0,60. El guion deja sin cifra final el caño a 0,60 y el usuario confirma el resultado en el resumen. Con 0,75 hubo rechazo por autoría desconocida a 0,63 bloques. El valor oficial elegido es 0,60. Se reportó el defecto de la raya tras cadena y saque: el balón queda dentro o sobre la línea sin sumar y a veces suma al extraerlo. El caso 5 quedó sin probar por permisos de `/reload`. Cabezazo difícil de reproducir. Los demás detalles quedan en [PRUEBA_LOTE_A1.md](PRUEBA_LOTE_A1.md).
- **B (1.10.36):** los casos 1–7 se anotaron como «Pasa». D8 se aplica a selector, finalización única, anuncio, liberación, reloj independiente y marcador visible por cancha. Se observó continuidad al desconectar un jugador y pausa por el control anterior. Sigue pendiente confirmar con un caso aislado el cierre y reapertura real del mundo o servidor. Tampoco se detallaron salida del área, prioridad de cargas/avisos ni coexistencia con Ultimate. Ver [PRUEBA_LOTE_B.md](PRUEBA_LOTE_B.md).

### Lote A2 · entrega 1.10.37, pendiente de ronda

- **Raya:** la prueba nueva sobre los scripts de 1.10.36 reprodujo un cruce perdido al pasar de X=16,28 a X=16,31. La versión anterior guardaba la nueva posición y salía para tramos menores de 0,06. También podía consumir el tramo al rearmar y omitirlo por contacto. Ahora se verifica el cruce en el punto exacto en que el borde trasero pasa la línea y se comprueba el trayecto antes de aplicar una respuesta de contacto. Volver hacia el campo no cuenta. Se evita repetir la decisión en el mismo cruce. Se conserva D12 y se envía aviso antes de ejecutar la reanudación por saque directo rechazado. Los datos del motor de las jugadas del usuario no están disponibles para atribuirles una causa única.
- **Ajustes:** los tres controles de A/B y el selector de margen salen de herramientas. Se leen los indicadores anteriores y se aplica activado aunque estuviesen apagados, sin reescribir sus propiedades. Se mantienen las rutas antiguas y las claves de partidos, afiliaciones, relojes y marcadores. Un partido creado sin duración continúa sin límite. Un reloj anterior pausado continúa desde el valor guardado. El margen histórico se ignora y se conserva su propiedad. El diagnóstico sigue mostrando 0,60 en el detalle de contacto.
- **Reloj:** usa `Date.now()` con chequeos cada 20 ticks y guarda tiempo restante, no fecha de vencimiento. Al cargar se toman nuevas referencias. Ante un salto hacia atrás o una discrepancia de al menos dos segundos entre tiempo de pared y de simulación, se aplica el avance de ticks estimado. Una pausa larga del proceso y un salto hacia delante pueden ser indistinguibles y el reloj puede descontar menos tiempo de pared. Las pruebas simulan el cierre, recarga y saltos. Queda pendiente Bedrock.
- **Caracterización de fallos:** si falla liberar miembros, el partido sigue cerrado, se anuncia y desaparece el reloj, por lo que no se reintenta esa limpieza. Si el anuncio lanza un error, queda el reloj a cero y se reintentan el anuncio y la limpieza. Si fallan todos los avisos personales, se intenta el general y, si también falla, solo queda consola. Estas rutas ya tenían ese comportamiento. Se añadieron pruebas y su corrección queda separada.
- **Archivos:** `src/soccer/{SoccerField,SoccerPhysics,SoccerFootContact,GoalkeeperSystem,SoccerTouch,index}.ts`, `src/bedrock/{SoccerMatchData,SoccerClockRuntime,SportsMenu}.ts`, `tests/{soccer_lot_a_integration,soccer_lot_a_menu,soccer_touch,soccer_membership,soccer_clock_runtime}.mjs`, manifiestos, versiones npm, JS compilado y paquete. Guion pendiente en [PRUEBA_LOTE_A2.md](PRUEBA_LOTE_A2.md). El [diseño del Lote C](diseno_lote_c.md) y la alternativa de [reflexión del cabezazo](diseno_cabezazo.md) son propuestas. No se cambiaron fixtures históricos.

Compilación TypeScript y 24 pruebas locales completadas. Se comprobó que ambos manifiestos y todo el contenido de BP/RP dentro de `warland_sports.mcaddon` coinciden con la compilación 1.10.37. La ronda A2 queda pendiente de Bedrock.

### Lote C · 1.10.38, por validar en Bedrock

Se caracterizó la base 1.10.37 antes de mover código. Pasaron las 24 pruebas de A2/B y Ultimate mundial, incluidos los datos antiguos de interruptores, los efectos de los cruces de fútbol y los fallos simulados de persistencia y avisos. Se extrajo la consulta de canchas a `src/soccer/FieldRegistry.ts` y se eliminó la dependencia circular `SoccerField` ↔ `SoccerTouch`. La carga de módulos reales en el entorno simulado comprueba que no haya ruta directa ni indirecta de vuelta. El contrato compartido quedó en `src/core/{MatchContracts,FieldMatch,FieldMembership}.ts` y `src/bedrock/ConfirmedWorldState.ts`. Fútbol conserva las claves, los esquemas y los errores de sus rutas de escritura pendiente y confirmada.

Ultimate por cancha incorpora 5, 10, 15 o sin límite, afiliaciones independientes de fútbol, lista con desconectados, marcador propio, cambios de extremos, saque, objetivo, cierre, pivote por serial y conteo de 10 s. El punto final y el cierre se guardan juntos. Los diálogos, la prioridad de ActionBar y el diagnóstico están integrados. C aparece apagado. La activación aplica D5 y conserva los históricos. Si falla guardar el modo tras cerrar la sesión mundial, la sesión queda cerrada y se puede reintentar la activación. El reinicio mundial se bloquea con aviso mientras C está activo.

Se añadió `tests/ultimate_lot_c.mjs`, que carga el grafo de scripts compilados con dobles de Bedrock y prueba interfaz, dos canchas y otra dimensión, solapamiento, afiliaciones, pase por los eventos de lanzamiento y recepción, objetivos, cierre, pivote, conteo, modo y fallos de persistencia. También cubre el bloqueo del reinicio global y su funcionamiento en el modo anterior. Pasaron **25 pruebas locales** y TypeScript. Se verificaron los manifiestos 1.10.38 y el contenido de ambos packs frente al paquete final.

La asociación de un saque caído se pierde al recargar. El saque sigue pendiente y el equipo que anotó puede repetirlo. Si el almacenamiento confirma una jugada pero se pierde la posibilidad de comprobarla durante la ejecución, el marcador persistido queda en la ficha y el aviso puede quedar pendiente. Falta probar en Bedrock la ronda de [C](PRUEBA_LOTE_C.md) y la regresión pendiente de [A2](PRUEBA_LOTE_A2.md) y [B](PRUEBA_LOTE_B.md). Las decisiones y la propuesta de actualización de la referencia constan en el [diseño aprobado](diseno_lote_c.md) y el [plan](PLAN_DESARROLLO.md).


### Revisión local de la entrega 1.10.38

El 27 de noviembre de 2026 se repitieron TypeScript y las 25 pruebas existentes, con resultado satisfactorio. Una compilación temporal produjo los mismos 50 archivos JavaScript de la entrega. Se comprobó la integridad y la igualdad de contenido de los 88 archivos del BP y los 86 del RP con los packs incluidos en el mcaddon 1.10.38.

Una reproducción adicional usa los módulos compilados y los eventos reales simulados de carga, lanzamiento y recepción. El receptor selecciona una bota en la segunda ranura y tiene libre la primera. Recibe en salto dentro de la zona de ataque. El disco entra en la primera ranura y se conserva al aterrizar. Con C activo, `UltimateFieldPlay.ts:226-231` exige que el disco esté seleccionado y rechaza el punto. En modo mundial, el mismo escenario suma un punto. Las pruebas existentes de aterrizaje de C ya colocan un disco en la ranura seleccionada y omiten esta variante. El fallo queda abierto y registrado en el plan. Las reproducciones locales están en `/tmp/warland_review_aircatch_1038.mjs` y `/tmp/warland_review_aircatch_global_1038.mjs`. Su resultado sigue pendiente de prueba en Bedrock.


## Consolidación documental del 27 de noviembre de 2026

Los seis documentos siguientes se reunieron en este historial al retirar sus archivos separados. Sus instrucciones describen etapas anteriores del proyecto. Las decisiones vigentes se consultan en [la referencia](REFERENCIA_PROYECTO.md), [el plan](PLAN_DESARROLLO.md) y [el diseño de C](diseno_lote_c.md). También se retiró `sports_data/SKILL.md`, que era idéntico a la habilidad instalada `warland-sports-addon`.

<a id="archivo-reorganizacion-inicial"></a>

### Instrucciones iniciales de reorganización

Ruta original `Plam_Desarrollo_update.md`.

````markdown
El archivo PLAN_DESARROLLO.md se ha convertido en una mezcla de plan y diario de desarrollo: muchos ítems «En proceso» en realidad están implementados y esperando prueba, el historial cronológico de feedback está mezclado con el estado actual, y la validación multijugador está dispersa en decenas de líneas.

Objetivo
Reestructurar la documentación para que refleje el estado real y permita planificar una ronda de validación multijugador. NO modifiques código del juego, recursos, funciones ni configuración. Solo archivos .md. Escribe en español.

Tareas

1. Reestructurar PLAN_DESARROLLO.md
   - Sustituye el sistema actual por cuatro estados: Por hacer, En desarrollo, Por validar, Hecho.
   - Criterios de clasificación (aplícalos de forma conservadora):
     · Hecho: solo si hay confirmación explícita del usuario en juego y el ítem no tiene validaciones pendientes (multijugador, otras plataformas, recarga del mundo).
     · Por validar: implementado «para prueba» o con validación pendiente, aunque esté marcado como «En proceso».
     · En desarrollo: solo si hay trabajo de implementación realmente abierto.
     · Por hacer: lo marcado como Pendiente sin implementación.
   - Una sola línea por funcionalidad con su estado actual, la versión en que se implementó y qué falta validar. Los ítems con confirmación parcial (por ejemplo, confirmado en prueba individual pero no en multijugador) deben quedar en Por validar, indicando qué parte está confirmada.
   - Conserva la estructura por prioridades (1 a 5) y la sección de referencias.
   - No elimines información: todo dato del plan actual debe acabar en el plan nuevo o en el historial (tarea 2).
   - Si un ítem es ambiguo y no puedes clasificarlo con seguridad, no adivines: déjalo en una sección final «Ítems ambiguos» con tu duda concreta.
   - Añade al inicio una nota «Congelación de reglas nuevas»: no se añaden reglas complejas hasta completar la ronda multijugador descrita en la tarea 3.
   - Añade criterios de aceptación breves y verificables a las funciones de Prioridad 1 y a las de partidos por cancha (ejemplo del nivel de detalle: «saque del portero con carga corta, media y máxima, en PC y móvil, con dos jugadores, sin balón duplicado»).

2. Crear CHANGELOG_PRUEBAS.md
   - Traslada ahí el registro cronológico de feedback y revisiones de vídeos (en el plan actual, la parte de «Base existente» de Prioridad 1 y «Último feedback de pruebas individuales»).
   - Mantén el orden cronológico y las referencias a versiones, vídeos e imágenes. No resumas hasta perder datos.

3. Crear PLAN_PRUEBA_MULTIJUGADOR.md
   - Agrupa todos los ítems «Por validar» que mencionan multijugador, otras plataformas o recarga del mundo en un guion de sesión único para 2 o 3 jugadores, con PC y móvil.
   - Estructura: preparación (versión, mundo, canchas, equipos), matriz dispositivo/versión, escenarios numerados con pasos, resultado esperado y casilla de resultado (dispositivo, versión, resultado, enlace al vídeo).
   - Cubre al menos: portero (manos solo en el área, saque desde el área de origen, lanzamiento directo sin gol), disputa y robo durante la carga, desplazamiento y conteo de Ultimate, bloqueo e intercepción en trayectorias rápidas, marcador global y sesión de Ultimate, partidos de fútbol por cancha (iniciar, anotar en dos canchas simultáneas, cerrar, desconexión, recarga del mundo).
   - Indica el orden recomendado y qué escenarios dependen de otros.

4. Análisis (solo lectura) de la posesión en Ultimate
   - Revisa el código y localiza dónde se aproxima hoy quién tiene el disco para: desplazamiento, conteo, intercepción, disco caído y saque tras punto.
   - Crea diseno_posesion_ultimate.md con: cómo se determina cada caso actualmente (con rutas de archivo y funciones), duplicaciones o inconsistencias encontradas, y una propuesta de modelo único de posesión (estados, transiciones, eventos que los disparan, qué reglas lo consumirían). No implementes nada.

Reglas
- No inventes resultados de pruebas ni marques nada como validado sin evidencia en el plan actual.
- No cambies números de versión ni nombres de archivos existentes referenciados desde otros documentos; si renombras o mueves algo, actualiza los enlaces.
- Al terminar, entrega un resumen con: cuántos ítems quedaron en cada estado, la lista de ítems ambiguos y los hallazgos principales del análisis de posesión.
````

<a id="archivo-revision-tecnica-inicial"></a>

### Revisión técnica inicial

Ruta original `revision_tecnica.md`.

````markdown
# Revisión técnica de Warland Sports

## Objetivo y estado

El objetivo es ofrecer fútbol y Ultimate jugables con controles de PC y móvil, reunidos en un único addon. El manual `warland_sports_manual.md` describe la versión implementada; las especificaciones originales también contienen propuestas y no demuestran por sí solas que una función esté terminada. Ambos deportes comparten carga, equipos y persistencia; conservan reglas y físicas propias.

## Prioridades

1. **Validación en Bedrock:** comprobar en PC y móvil lanzamiento anticipado y automático al 100 %, captura, caída y deslizamiento del disco; patadas, portero, rebotes y reanudaciones del balón. Repetir sobre terreno plano y desniveles, con dos jugadores y tras recargar el mundo. Los vídeos muestran síntomas, pero no identifican por sí solos la causa. Registrar dispositivo, versión, pasos y resultado antes de modificar físicas.
2. **Cancha y persistencia:** el marcador es global al mundo, no por cancha. Diseñar aislamiento por cancha solo cuando se defina cómo se registran y seleccionan varias canchas y cómo migrar el estado existente.
3. **Rendimiento:** medir con varios jugadores, discos y balones antes de cambiar frecuencias. Fútbol comprueba protección de jugadores cada tick y actualiza cada balón activo; Ultimate consulta entorno y jugadores durante el vuelo. Es trabajo potencialmente costoso, pero reducirlo sin medir puede perjudicar colisiones y controles.
4. **Visuales y controles:** contrastar guantes y botas en tercera persona y las acciones táctiles con las guías de prueba; las pruebas de recursos verifican vínculos, no su apariencia ni la respuesta del motor.

## Comprobaciones locales

La comprobación estricta de TypeScript y las regresiones de persistencia, Ultimate, fútbol, recursos visuales y cancha pasan. El archivo `.mcaddon` supera la comprobación de integridad ZIP. Estas pruebas no sustituyen una partida ni prueban que el paquete instalado corresponda exactamente a las fuentes actuales.

El auditor de `bedrock-addon-engineer` señaló `isValid()` como obsoleto para API 2.x; este proyecto fija `@minecraft/server` 1.18.0 y sus tipos instalados declaran el método, por lo que cambiarlo sería incorrecto sin una migración de API. También señaló identificadores de geometría sin dos puntos: usan el formato `geometry.*` existente y los vínculos de recursos pasan la validación local; no se deben renombrar automáticamente. Las alertas de consultas por tick son candidatas para medición, no evidencia de lag.
````

<a id="archivo-arquitectura-inicial"></a>

### Refactorización inicial

Ruta original `arquitectura_refactorizacion.md`.

````markdown
# Refactorización de Warland Sports

## Diagnóstico inicial

Al comenzar la refactorización, el paquete mezclaba JavaScript de Ultimate con archivos `.ts` de fútbol que se copiaban sin comprobar tipos. Las barras de potencia, los equipos y los marcadores tenían lógica duplicada. Las reglas de cada deporte deben conservar sus diferencias: un gol de fútbol y una recepción puntuable de Ultimate no son la misma operación.

## Dirección propuesta

1. Crear una compilación TypeScript real, con tipos de la versión de `@minecraft/server` declarada por el paquete y una salida JavaScript separada de las fuentes.
2. Extraer servicios compartidos para interfaz de potencia, equipos y persistencia, con contratos pequeños y pruebas de comportamiento. Mantener los eventos de Bedrock en adaptadores y dejar las reglas específicas en cada deporte.
3. Migrar Ultimate y fútbol por etapas, verificando lanzamiento, captura, tiros, portero, goles y reanudaciones antes de sustituir el paquete de prueba. Usar herencia solo cuando represente un comportamiento común estable; preferir composición para reglas intercambiables.

## Primer cambio implementado

`behavior_packs/scripts/core/PowerBar.js` centraliza el cálculo de segmentos y la presentación de las barras de Ultimate y fútbol. Cada deporte conserva su propio estado y sus reglas de lanzamiento; el componente compartido solo presenta el progreso. Las pruebas de regresión de ambos deportes se ejecutan usando esta clase.

## Núcleo tipado y persistencia

Las fuentes del núcleo están en `src/core/`: `PowerBar.ts`, `Teams.ts`, `ChargeClock.ts`, `ChargeSession.ts` y `WorldState.ts`. El empaquetador ejecuta TypeScript 5.9.3 con `strict` y `noEmitOnError` antes de crear el addon. Para preparar el entorno, ejecuta `npm ci` dentro de `warland3-addon/sports/ultimate_frisbee/`; la versión está fijada en `package-lock.json`. Los `.js` del núcleo se generan en `behavior_packs/scripts/core/`.

`ChargeClock` comparte el cálculo de tiempo y máximo y `ChargeSession` conserva la duración original al recibir eventos de liberación repetidos o reintentar una acción. Los deportes controlan su propia ejecución y cancelación. Fútbol ignora un inicio repetido para la misma carga y acepta los eventos de liberación, detención y uso completo sin ejecutar dos patadas. `WorldState` comparte la lectura de propiedades y reintenta periódicamente una escritura fallida sin devolver el marcador antiguo durante el fallo. Los valores aún pendientes viven en memoria y pueden perderse si se cierra el mundo antes de que la escritura tenga éxito. La compilación comprueba además la sintaxis y la existencia de importaciones locales de los scripts empaquetados.

## Migración de los deportes (1.5.3)

Todo el código de juego se edita en `src/` y se compila con `strict` usando las definiciones oficiales `@minecraft/server` 1.18.0. `src/main.ts` registra los dos deportes; `src/bedrock/` conecta los servicios al mundo y `src/core/` no depende de la API de Bedrock. En `src/soccer/` viven el balón, las áreas, las reglas, la posesión, el portero y las patadas; `SoccerBallState` define el estado compartido de cada balón. En `src/ultimate/`, `UltimateModule.ts` gestiona las interacciones y el vuelo, `DiscTerrain.ts` el contacto con terreno y `Scoring.ts` los puntos. Los `.js` de `behavior_packs/scripts/` son salida generada: no deben editarse a mano.

`WorldStateAdapter.ts` crea una sola instancia de persistencia para los dos deportes y reintenta cambios pendientes cada cinco segundos. Para verificar tipos sin empaquetar, ejecuta `npm run typecheck` en la carpeta del addon. La compilación rechaza fuentes `.ts` fuera de `src/`, módulos generados sin fuente e importaciones locales inexistentes.

**Pendiente:** probar los cambios dentro de Bedrock PC y móvil. La física de bloques de altura parcial y las canchas construidas a mano necesitan más comprobaciones; el marcador sigue siendo global al mundo, no independiente por cancha. Los tests locales usan dobles de la API y no sustituyen una partida con amigos.

## Video de PC: correcciones 1.6.0

El video `Minecraft for Windows 2026-11-09 15-57-22.mp4` muestra pruebas de patadas, portero y reanudaciones en la cancha de 31 × 19. El usuario también indicó que el frisbee se frenaba en seco. Las observaciones anteriores ya mencionaban el disco y la física del portero; los problemas de recogida del balón, remate máximo y tamaño se documentan aquí por primera vez.

- La recogida manual distingue los límites y las marcas del campo: dentro solo se permite al portero con guantes, cerca del balón y con ambos en el área. Antes funcionaba en cualquier punto. Las atajadas conservan la comprobación del área y de contacto.
- `SoccerFootContact.ts` comprueba el trayecto bajo del balón entre ticks para desviarlo al alcanzar los pies, con una breve protección para quien acaba de patear.
- La carga de fútbol conserva y reintenta el remate si la bota deja de poder leerse temporalmente. La interfaz de ambos deportes muestra porcentaje y confirma la potencia al ejecutar.
- El disco se desliza durante más ticks al aterrizar en vez de perder casi toda su velocidad en tres ticks.
- La función de cancha crea 61 × 37 bloques; fútbol reconoce también la cancha anterior de 31 × 19 y Ultimate busca el centro de la ampliada. La detección de dimensiones presupone la geometría de las funciones incluidas.

Las regresiones simulan estas condiciones, pero no prueban las animaciones, los eventos de uso reales ni las colisiones del motor en PC/móvil. Una partida en Bedrock sigue siendo necesaria.

## Equipos y precisión de la barra

`core/Teams.js` interpreta las etiquetas compartidas para ambos deportes y para las acciones de fútbol. Si un jugador tiene ambas etiquetas, Rojo conserva la prioridad anterior. El progreso de `PowerBar` ahora redondea hacia abajo: una carga de 19 de 20 ticks muestra nueve segmentos y no aparenta estar completa antes de tiempo. Los eventos que ejecutan la acción siguen siendo responsabilidad de cada deporte.

## Observaciones de los videos del 9 de noviembre

- El video de Ultimate muestra la barra, el mensaje de lanzamiento y el disco cayendo muy cerca del jugador durante varias pruebas. La secuencia debe comprobarse con trazas de lanzamiento, colisión, caída y recogida: las imágenes por sí solas no demuestran cuál de esas etapas provoca el resultado.
- El video de fútbol muestra cargas junto a un balón sobre terreno irregular y, al pasar a tercera persona, equipo visual desplazado hacia las piernas. Esto requiere comprobar por separado la física del balón y el vínculo de los modelos al personaje.
- Ambos deportes comparten el reloj y la presentación de carga; sus adaptadores de eventos y políticas de cancelación siguen separados. El núcleo no repara por sí solo colisiones ni modelos.
- Las pruebas actuales simulan eventos y geometrías; hace falta añadir casos de terreno irregular y una lista de comprobación visual en Bedrock. La revisión visual no sustituye la reproducción en el juego.
````

<a id="archivo-prueba-feedback4"></a>

### Guía de pruebas del feedback 4

Ruta original `soccer/soccer_test_guide_4.md`.

````markdown
# Prueba de fútbol y frisbee — feedback #4

Instala `warlandMcaddon/warland_sports.mcaddon` y activa ambos paquetes en un mundo de Bedrock 1.21.80 o posterior.

## Preparar el campo

1. Usa `/give @s warland:penalty_area_block 64` y coloca una zona de suelo de al menos 5 × 5 bloques frente a la portería. El portero debe pisar esta zona para que sus guantes actúen.
2. Usa `/give @s warland:goal_line_block 64` y coloca una franja de suelo que cubra toda la boca de gol. La línea mide un bloque de ancho; la pelota debe pasar completamente sobre la franja a altura de suelo.
3. Entrega guantes con `/give @s warland:goalkeeper_gloves` y ponlos en la mano secundaria. El tirador usa `/give @s warland:soccer_boot` en la mano principal y coloca la pelota con `/give @s warland:soccer_ball`.

## Comprobaciones

- Mantén la patada hasta que se llene la barra: debe salir automáticamente, con velocidad máxima. Repite con los cuatro colores de frisbee; también deben salir al llenarse.
- Prueba cargas cortas y medias de la bota: deben ser más controlables que antes; la máxima conserva el alcance.
- Dentro del área, un balón a los pies rebota bajo, a la altura del pecho se retiene, y por encima de la cabeza se desvía hacia arriba y hacia un lado. Fuera de los bloques de área, los guantes no atajan.
- **Portero, versión 1.1.6:** mira hacia el tirador. De pie cubres el centro; agáchate para extenderte hasta 1.48 bloques en tiros laterales bajos; salta para alcanzar tiros altos a un lado. Un tiro fuerte se desvía y uno lento, centrado y a la altura del tronco se retiene. Los balones que vienen desde atrás o ya se alejan no reciben una atajada automática.
- Al cruzar toda la franja y dejar el balón completamente detrás de ella, por debajo de 2.7 bloques de altura, debe aparecer `¡GOL!`, sonar la celebración y detenerse la conducción durante cuatro segundos. Mientras el balón siga sobre la pintura no debe anunciarse gol. Para reanudar, lleva manualmente el balón al centro del campo.

La línea y el área se definen con sus bloques de suelo; no se detectan porterías construidas solamente con bloques normales.

## Revisión visual 1.1.7

- Sostén cada una de las tres pelotas antes de colocarla: debe verse una pelota 3D pequeña en la mano. Al colocarla, debe conservar el estilo clásico, neón o retro y reposar sobre el suelo.
- Selecciona la bota de control en la mano principal: deben aparecer dos botas 3D en los pies, siguiendo cada pierna al caminar. El objeto de control ya no necesita verse como una bota flotando en la mano.
- Coloca los guantes en la mano secundaria: deben verse dos guantes 3D, cada uno siguiendo su mano al mover los brazos.
- Comprueba primera y tercera persona en PC y móvil. Si alguna pieza queda desplazada, anota la vista y el lado afectado; los modelos usan vínculos distintos para manos y piernas.
````

<a id="archivo-inicio-ultimate"></a>

### Instrucciones iniciales de Ultimate

Ruta original `frisbee_ultimate/ultimate_frisbee_workflow.md`.

````markdown
# PROMPT DE INICIALIZACIÓN: ULTIMATE FRISBEE ADDON (CODEX AGENT)

Actúa como desarrollador Senior de Minecraft Bedrock (Scripting API en TypeScript + JSON Schema). Iniciamos un nuevo proyecto modular titulado **Warland Sports**.

Trabajaremos primero en la **carpeta local de desarrollo** (Documentos/warland_3/). Genera el código y el `.mcaddon` en la carpeta warlandMcaddon para pruebas en móvil. NO migres archivos al repositorio compartido (Documentos/warland-bedrock-equipo/) hasta recibir la confirmación de validación en el juego.

---

## 1. LECTURA Y ESTRUCTURA BASE
- Lee el archivo `ULTIMATE_FRISBEE_SPEC.md` para conocer los requerimientos de físicas, tiros y mecánicas.
- Crea las estructuras modulares en `behavior_packs/` y `resource_packs/` con la Scripting API (`@minecraft/server`), usando el mismo encarpetado que ya tenia el addon claw_machine (Documentos/warland_3/warland3-addon/).
- Antes de Empezar a desarrollar, busca como es el deporte (Frisbee Ultimate) para que puedas entender el objetivo y alcance del primer deporte de este addon.

---

## 2. IMPLEMENTACIÓN TÉCNICA PRIORITARIA (FASE 1)

1. **Ítem Frisbee (`warland:frisbee`):**
   - Configura el ítem con componente de carga/lanzamiento (`minecraft:chargeable` o uso vía Script API).
   - Registra texturas e íconos de inventario en 16x16 (`resource_packs/textures/item_texture.json`).

2. **Proyectil Personalizado (`warland:frisbee_projectile`):**
   - Crea la entidad proyectil en el BP sin gravedad por defecto de flechas (`minecraft:physics` ajustado o gravedad reducida).
   - En TypeScript (`index.ts`), aplica un vector de velocidad en tick (`system.runInterval`) para simular la planeación suave del disco.
   - Vincula una animación MoLang de rotación continua sobre el eje Y (`spin`) durante el vuelo.

3. **Físicas de Lanzamiento (Backhand y Hammer):**
   - En `onBeforeEvents.itemUse` / `itemRelease`, calcula la fuerza según el tiempo de carga y la dirección de la cámara del jugador.
   - Si el jugador está agachado (`isSneaking`), dispara la trayectoria elevada de tipo Hammer.

4. **Sistema de Recepción (Catching System):**
   - Revisa en cada tick el radio del proyectil. Si encuentra a un jugador cercano (no el lanzador en el primer segundo), elimina el proyectil y añade el ítem `warland:frisbee` al inventario del receptor con un sonido de impacto suave (`random.pop` o `item.trident.hit`).
   - Al tocar el suelo, convierte el proyectil en un ítem/entidad recogible en la coordenada exacta.

---

## ENTREGABLES
1. Estructura de BP y RP configurada para el proyecto Frisbee.
2. Script de TypeScript (`index.ts`) con físicas de planeación y captura por proximidad.
3. Modelo base en Blockbench (`.geo.json`) y texturas para el disco.
4. Compilación del archivo inicial `warland3_frisbee_v1.mcaddon` en la raíz local.
````

<a id="archivo-revision-dummy-fase2"></a>

### Revisión intermedia de la fase 2 del dummy

Ruta original `dummy/PRUEBA_REVISION_FASE2.md`.

````markdown
# Dummy: revisión antes de fase 3

Addon **1.10.27**. Usa Minecraft Bedrock y un mundo de prueba.

1. Busca en creativo el objeto «Warland Sports · Herramientas de prueba» o usa `/function warland_sports/test_tools`. Comprueba que abre su propio menú y que el menú deportivo ya no incluye esa opción.
2. Desde las herramientas, crea los tres dummies desde distintas orientaciones del jugador. Deberían aparecer al lado y mirar hacia ti. Registra cualquier diferencia.
3. Comprueba que crear, activar/desactivar el interruptor y eliminar los dummies accesibles siguen funcionando. El interruptor todavía no conecta los dummies a las reglas.
4. Comprueba de nuevo si puedes atravesarlos. La colisión no se modificó aún; este comportamiento sigue pendiente de solución.

Resultado: [ ] Pasa [ ] Falla · Minecraft: ____ · dispositivo: ____ · observaciones: ____ · vídeo: ____
````

### Warland Sports 1.10.39 · fútbol, Ultimate por cancha e interfaces

**Ronda de origen.** El [guion A2](PRUEBA_LOTE_A2.md) registra PC y Minecraft 1.26.62. El balón se quedaba sin gol al conducirlo con la bota desde la raya. El chute, los pases y la regla del saque de portero tuvieron resultados favorables. El comentario del roce reporta un rechazo a 0,63 aunque la casilla del caso figura como «Pasa». Las notas de contactos y cruce se conservan tal como las escribió el tester. El [guion de C](PRUEBA_LOTE_C.md) registra un móvil y dos PC en Minecraft 1.26.62. La otra dimensión quedó sin probar. La observación de solapamiento corresponde a versiones anteriores. Los dos guiones de origen conservan sus casillas y comentarios.

**Mecánicas.** Un ensayo con `tickPossession` primero reprodujo el gol conducido perdido en el JS empaquetado de 1.10.38. El algoritmo comprobaba el borde del bloque, cinco píxeles más lejos que el borde de la franja en la textura de 16 px. En 1.10.39 se mide el cruce completo en el borde pintado, descontando el radio del balón de 0,30. Se probaron ambos extremos, diagonales, salida hacia el campo, permanencia después del cruce y segundo intento. Archivos principales: `SoccerField.ts`, `SoccerTouch.ts`, `SoccerFootContact.ts`, `soccer/index.ts`, `tests/soccer_lot_a_integration.mjs` y `tests/soccer_touch.mjs`.

El valor 0,63 mide la distancia horizontal mínima entre el centro de la entidad y el segmento recorrido por el centro del balón. Una trayectoria diagonal reproduce exactamente ese valor y aun así atraviesa una esquina de la caja de semiancho 0,60. La 1.10.39 conserva 0,60. En esa esquina, con una distancia radial superior a 0,60 y muestras horizontales de velocidad coherentes, se conserva la huella del último toque. Un desvío real, una huella inválida o una muestra ausente frente a una intersección incierta siguen sin autorizar el gol. Un contacto posterior al cruce completo queda fuera del barrido de autoría del gol. En Bedrock falta comprobar el roce concreto comunicado: copiar el aviso con entidad, tramo, distancia y cambio de velocidad y grabar la trayectoria si vuelve a aparecer.

En C activo se bloquea la entrada lateral al establecer la posesión viva en tierra. La cámara y el salto siguen disponibles. La captura aérea comprueba el disco entregado en todas las ranuras. Durante el saque pendiente se permite la colocación y se exige lanzar desde la zona correspondiente. El rival afiliado tiene la recepción exclusiva en vuelo y en suelo mientras se verifica la identidad del saque. En caso de perder esa asociación tras recargar, recuperar un disco deja pendiente el saque y permite repetirlo. La reserva en suelo es una adaptación de Warland. Se confirma la entrega con la huella del objeto antes de retirar la entidad. Las pruebas cubren fallos de preparación, escritura de inventario y retirada, incluso llamadas que fallan después de aplicar el cambio. Archivos: `UltimateFieldPivot.ts`, `UltimateMovement.ts`, `DiscHolder.ts`, `UltimateFieldPlay.ts`, `UltimateFieldData.ts`, `UltimateStall.ts`, `UltimateModule.ts`, `DiscPlayerContact.ts`, `tests/ultimate_movement.mjs` y `tests/ultimate_lot_c.mjs`.

**Interfaces.** `SportsForm.ts` usa la misma lista de acciones para renderizar y despachar. `SportsMenu.ts` y `UltimateFieldMenu.ts` separan búsqueda, sesión mundial, cancha guardada, práctica, pertenencia, salida y cierre. El modo C empieza apagado en mundos nuevos. El rediseño incluye 69 PNG y una [hoja de contacto](HOJA_ICONOS_1.10.39.png) más el [inventario de acciones](DISENO_INTERFACES.md#catálogo-de-iconos-de-la-11039). Pruebas de navegación en `tests/sports_menu.mjs`, `tests/soccer_lot_a_menu.mjs`, `tests/ultimate_lot_c.mjs` y `tests/ui_assets.py`. (C) sigue siendo una opción de prueba; el menú de fútbol conserva ocultos los tres controles anteriores.

**Paquete y estado.** TypeScript y 26 entradas de prueba local pasan. Se comprobaron los 51 JS generados, 89 archivos del BP, 155 del RP, manifiestos y coincidencia de los 69 PNG con los empaquetados. El archivo 1.10.38 se conservó byte a byte. Los parches de revisión separan las mecánicas y las interfaces. El proceso de Bedrock de la terminal quedó escuchando en 19132 y el mundo tiene configurados ambos packs 1.10.39. Falta recorrer el [guion para un móvil y dos PC](PRUEBA_1.10.39.md) en el cliente.


### Optimización de procesos sobre 1.10.45 · 27 de noviembre de 2026

El usuario autorizó coordinar agentes para ejecutar el plan de optimización sin alterar el juego. Al retomar, la fuente había avanzado de 1.10.44 a 1.10.45; se congeló esta base y se trabajó en copias con tres agentes (ejecutor de pruebas, verificación de entrega y empaquetado), revisión cruzada y revisión del coordinador. Los otros hilos confirmaron ausencia de archivos en edición en conflicto.

Se incorporaron P0/P1: base archivada, diez commits en repositorio independiente, ejecutor de suites con timeout, verificador de fuente/JS/paquete/manifiestos, suites contra paquete extraído, empaquetado determinista en staging con reemplazo atómico, controles de destinos de salida, enlaces locales/anclas y parche reaplicable. El empaquetador ya no actualiza los JS ni geometrías locales: la compilación local explícita se hace en la copia de trabajo. No se modificaron TS, JS, BP/RP, modelos, fixtures, versión ni claves; el paquete publicado y el servidor habitual quedaron intactos. No se retiraron rutas antiguas ni se cambió ningún estado de aceptación.

Comprobaciones locales: instalación limpia con lockfile; **48/48 pruebas de herramientas** (27,063 s), **33/33 suites de 1.10.45 contra el paquete** (3,896 s de procesos; 5,930 s incluyendo verificación y controles), 58 JS y 324 archivos BP/RP coincidentes. La reaplicación del parche produjo el mismo árbol. Los tiempos son observaciones de esta ejecución, no mejoras de velocidad. [Entrega y evidencia](optimizacion/ENTREGA_PROCESOS.md).

P2 preliminar: BDS 1.26.62.1 en dos mundos temporales, sin clientes ni jugadores, con 0 y 8 balones estacionarios. Se completaron cinco ventanas de 30 s por escenario tras 20 s de calentamiento. Ambos cerraron con stop/salida 0. Mediana de cadencia 50 ms en ambos; CPU mediana de proceso 2,795 % y 6,162 % de un núcleo. Se conserva una pausa de 8,627 s de causa indeterminada, sin atribuirla al addon. No hay candidato de juego optimizado. [Informe, muestras y limitaciones](optimizacion/medicion/informe.md).

Quedan pendientes P2 completo (costes por subsistema y coste del observador), condiciones controladas, Windows y las rondas PC/móvil exigidas antes de cambios de juego. P3–P6 no se implementaron; P7 necesita validación y aprobación expresa posterior. Nada de este registro equivale a validación en cliente.

### Diagnóstico y candidato P3 sobre 1.10.45 · 28 de noviembre de 2026

El usuario pidió continuar el plan con los agentes. Se trabajó en copias independientes, con revisión cruzada y seis commits adicionales; el repositorio compartido sigue sin commits. Se incorporaron únicamente 18 archivos nuevos de pruebas y herramientas. Los 453 archivos anteriores conservaron sus bytes; fuente de juego, packs, manifiestos, versión, paquete publicado y alias permanecen intactos. No se editó la referencia ni se cambió ningún estado de aceptación.

P2: diagnóstico en copias, apagado por defecto, 131 sitios y 15 callbacks, mapa de 512 etiquetas y fallos del contador aislados. Base: 33/33 suites tanto off como on; pruebas de efectos/errores/cortocircuito y cinco pruebas de protección de rutas. La revisión excluyó await/yield y resolvió destinos enlazados dentro de la fuente; esos casos no afectaban a las copias BDS medidas. Se ejecutaron seis escenarios sin jugadores: 0/1/4/8 balones, ocho con conteo apagado y ocho con banderas dummy+C activas; 14 ventanas de 30 s, stop/código 0. CPU mediana con ocho balones: 6,489 % off y 6,722 % on de un núcleo; comparación descriptiva del contador, pues off conserva wrappers. No demuestra mejora del juego.

Se ejecutó además el banco de dos jugadores simulados, dos canchas y cuatro balones, con C apagado/encendido, tanto sobre base como sobre candidato. Cada ejecución completó cuatro ventanas y cerró con stop/código 0. Los scripts, estados, conteos y límites están en la entrega. No son clientes ni partidos en movimiento. Se conservan dos intentos iniciales fallidos: plataforma fuera de chunks cargados y cuota agotada antes de iniciar BDS. Se corrigió la preparación del banco y se retiraron solo copias temporales detenidas; no se atribuyeron esos fallos al addon ni se descartaron muestras lentas.

P3: 17 grupos previos de caracterización y tres de aislamiento fijan datos corruptos, extras anidados, −0/Infinity, identidad de objetos, cambios externos, callbacks, errores de lectura/commit, seriales y persistencia. El único candidato de juego memoriza la validación del último texto correcto por instancia en FieldMembership; conserva cada lectura, JSON.parse y objetos nuevos. Base con pruebas reunidas: 36/36; candidato sobre paquete extraído: 36/36, 6,369 s incluyendo preparación y controles. También pasan 36/36 en candidato instrumentado apagado. El paquete tiene 324 archivos interiores y solo cambia scripts/core/FieldMembership.js del BP. SHA candidato: `95fbae1680020ad9e5c3f4ddd1a127261a906adeb9a13ed71c92e7ae1a93fc59`. No se promovió al juego compartido.

Medición ABBA en Node/VM: seis muestras por implementación/tamaño, 5000 get por muestra. Con texto constante se observó 26,8–43,6 % menos tiempo de ese get para 1–64 miembros; no es un porcentaje del addon. Con dos textos alternados, variación de −0,90 % a +1,20 %, sin ahorro demostrado. Cuatro suites conservan sus conteos de lecturas, parseos y commits. El coste de retener una cadena por instancia no se midió como memoria residente.

P5/P6: se añadieron 134 capturas de contacto y avisos, con fixture nuevo inmutable e inventario de constantes/textos. Cuatro mutaciones temporales fueron detectadas. No se compartió contacto ni se movieron constantes o textos; disco y pies conservan sus políticas diferentes. P4 no cambia consultas ni frecuencias. El parche preparatorio y el candidato reaplicados producen el mismo árbol que el repositorio independiente.

Pendiente: ronda PC/móvil de P3, vuelos/capturas y otras cargas de P2, fases posteriores de contacto y constantes/textos en su orden. P7 conserva su requisito de validación y aprobación expresa posterior. No se declara el plan completo terminado ni se promete ausencia absoluta de fallos. [Entrega, archivos y límites](optimizacion/fase2/ENTREGA.md) · [Guion mínimo P3](optimizacion/fase2/REGRESION_P3.md).

## Notas de aplicación de fútbol de las versiones 1.6.0 y 1.7.0

Las comprobaciones pendientes de estas dos notas corresponden a la fecha de cada entrega.

### Revisión 5 · vídeo de PC en la 1.6.0

Referencia: `sports_data/Minecraft for Windows 2026-11-09 15-57-22.mp4`.

- Se restringió la recogida manual en juego: solo el portero con guantes, cerca del balón y con ambos en el área puede recogerlo. Fuera del campo cualquiera puede recuperarlo.
- Se añadió una comprobación del recorrido de balones bajos contra los pies para evitar que pasen entre dos ticks.
- La carga máxima se conserva si falla temporalmente la lectura de la bota; el porcentaje y la confirmación ayudan a distinguir la carga de la patada.
- `/function warland_sports/build_field` construye una cancha de 61 × 37, con ambas áreas y porterías. Las funciones de límites reconocen también la cancha anterior de 31 × 19.

Las pruebas locales cubren contacto bajo, lectura temporal de la bota, recogida, límites y trazado. Falta comprobar en Bedrock la fuerza, la captura del portero y los controles táctiles y de PC en una partida real.

### Revisión 6 · carga, portero y protección en la 1.7.0

En 1.7.0 las patadas y los lanzamientos conservan la carga si una operación de Bedrock falla temporalmente. El disco reserva el ítem antes de crear el proyectil para evitar duplicados al reintentar. El portero puede interactuar con el balón cercano sin agacharse; se acepta el contacto parcial con la línea de gol. El balón retenido queda identificado y solo se puede sacar con guantes desde el área. El saque usa barra de potencia y la vaselina tiene más elevación.

La cancha registrada cancela la rotura de bloques de jugadores salvo que tengan `warland_field_editor`. Como la API de Bedrock 1.18 utilizada no ofrece un evento cancelable de daño de entidad, se aplica resistencia temporal en el campo: evita daño normal, pero afecta también a otras fuentes y no necesariamente cancela animación o retroceso. El efecto puede sustituir resistencia previa y expira poco después de salir.

Las pruebas automatizadas simulan ranura bloqueada, reintentos, recepción en línea, saque del portero y protección. Falta confirmar eventos reales de carga al 100 %, interacción táctil y PvP en Bedrock.

## Manual histórico de la 1.10.23

Estas instrucciones describen la 1.10.23. Para el servidor de pruebas y la descarga oficial, consulta el [manual del jugador](warland_sports_manual.md).

### Dónde está cada cosa

Las rutas de esta tabla son relativas a la raíz del proyecto (`warland_3/`).

| Ruta | Contenido y propósito |
| --- | --- |
| `sports_data/` | Especificaciones, investigación, feedback y guías. Este archivo resume el estado implementado. |
| `sports_data/DIRECCION_GRAFICA.md`, `PLAN_DESARROLLO.md` | Referencias visuales, criterios del estilo y lista de trabajo y validaciones. |
| `sports_data/frisbee_ultimate/` | Especificación, flujo de trabajo, seis feedbacks y guía de prueba de Ultimate. |
| `sports_data/soccer/soccer_specs.md`, `soccer_research.md` | Requisitos y decisiones de diseño del fútbol; pueden incluir ideas todavía no implementadas. |
| `sports_data/soccer/soccer_field_guide.md`, [archivo histórico de soccer_test_guide_4.md](CHANGELOG_PRUEBAS.md#archivo-prueba-feedback4) | Montaje de cancha y pruebas de fútbol. |
| `warland3-addon/sports/ultimate_frisbee/` | **Fuente vigente de ambos deportes**. El nombre histórico de la carpeta no limita su contenido a Ultimate. |
| `warland3-addon/sports/ultimate_frisbee/behavior_packs/` | Ítems, bloques, entidades, funciones y scripts que gobiernan el juego. |
| `warland3-addon/sports/ultimate_frisbee/src/` | Fuentes TypeScript del núcleo, adaptador Bedrock, fútbol y Ultimate. Se editan aquí y se compilan antes de empaquetar. |
| `warland3-addon/sports/ultimate_frisbee/resource_packs/` | Modelos, texturas, animaciones, entidades visuales y renderizado. |
| `warland3-addon/sports/ultimate_frisbee/models_src/` | Fuentes `.bbmodel` de Blockbench, vistas previas y generadores de texturas/bloques. No se incluyen en el paquete de juego. |
| `warland3-addon/sports/ultimate_frisbee/tests/` | Pruebas de regresión y validación de recursos. No se incluyen en el paquete de juego. |
| `warland3-addon/sports/ultimate_frisbee/build_mcaddon.py` | Regenera ciertos modelos y scripts JS, y crea el `.mcaddon`. |
| `warlandMcaddon/warland_sports.mcaddon` | **Único archivo de Sports para instalar y probar**; se actualiza en la misma ruta y contiene `warland_sports_bp.mcpack` y `warland_sports_rp.mcpack`. |

#### Dentro del Behavior Pack

| Carpeta/archivo | Función |
| --- | --- |
| `manifest.json` | Identidad, versión 1.10.23, dependencia del RP y `@minecraft/server` 1.18.0; entrada `scripts/main.js`. |
| `items/` | Definiciones de cuatro discos, tres balones, bota de control y guantes. |
| `entities/` | Disco en vuelo, disco caído y balón físico de fútbol. |
| `blocks/` | Los 13 bloques de superficie y marcas de cancha. |
| `functions/warland_sports/build_field.mcfunction` | Construye la cancha compacta compartida. |
| `functions/warland_sports/help.mcfunction` | Muestra una guía breve de controles en el chat del jugador que la ejecuta. |
| `functions/warland_sports/reset_ultimate.mcfunction` | Reinicia marcador y dirección de ataque de Ultimate. |
| `functions/warland_sports/reset_soccer.mcfunction` | Reinicia el marcador de fútbol. |
| `functions/warland_sports/clear_soccer_balls.mcfunction` | Elimina balones físicos cercanos (radio de 24 bloques) para limpiar una prueba. |
| `scripts/main.js` | Punto de entrada generado que registra fútbol y Ultimate. |
| `scripts/ultimate/UltimateModule.js`, `DiscTerrain.js` | Interacciones, vuelo y contacto del disco con el terreno. |
| `scripts/ultimate/Scoring.js` | Equipos, validación de zonas de anotación, puntos y marcador de Ultimate. |
| `scripts/soccer/index.js` | Registra entidades y eventos, y actualiza el fútbol cada tick. |
| `scripts/soccer/SoccerPhysics.js` | Movimiento, fricción y rebotes del balón. |
| `scripts/soccer/SoccerPossession.js` | Conducción, disputa y cabezazos. |
| `scripts/core/ActionBar.js` | Coordina los mensajes deportivos y retira el aviso de control cuando se pierde el balón. |
| `scripts/soccer/SoccerKickEngine.js` | Colocación del balón, carga y ejecución de pases/tiros. |
| `scripts/soccer/GoalkeeperSystem.js` | Alcance del portero, captura y despejes. |
| `scripts/soccer/SoccerField.js` | Áreas, centro de saque, gol, marcador, fuera de juego, faltas por contacto y reposiciones de banda/fondo. |
| `scripts/core/`, `scripts/bedrock/` | Servicios compartidos y conexión con la API de Bedrock. Sus fuentes están en `src/`. |

#### Dentro del Resource Pack y las fuentes visuales

| Carpeta/archivo | Función |
| --- | --- |
| `manifest.json` | Identidad y versión 1.10.23 del RP. |
| `pack_icon.png` | Portada del addon suministrada por el usuario, incluida en BP y RP. |
| `models/entity/` | Geometrías del disco en vuelo/en mano, balón en mundo/en mano, bota y guantes. |
| `textures/entity/` | Texturas 3D: cuatro colores de disco; tres balones; bota y guantes. |
| `textures/items/`, `textures/item_texture.json` | Iconos de inventario y sus identificadores. |
| `textures/blocks/`, `textures/terrain_texture.json` | Texturas de los 13 bloques y su registro. |
| `entity/` | Entidades visibles del disco volando/caído y del balón. |
| `attachables/` | Apariencia de discos y balones sostenidos, bota y guantes equipados. |
| `render_controllers/` | Selección de textura según color o variante. |
| `animations/frisbee.animation.json` | Giro del disco en vuelo y pose visual en primera persona. |
| `animations/soccer_ball.animation.json` | Pose en primera persona y giro visual del balón según la distancia recorrida. |
| `render_controllers/sports_player_first_person.render_controllers.json` | Visibilidad del brazo y manga al sostener artículos deportivos; sustituye el controlador de primera persona de Minecraft. |
| `models_src/*.bbmodel` | Modelos fuente del disco, balón, bota y guantes para editar en Blockbench. |
| `models_src/generate_field_blocks.py` | Generador de bloques/texturas de cancha. |
| `models_src/make_reference_style.py` | Generador de iconos y texturas compartidas; sincroniza las texturas predeterminadas incrustadas en los modelos `.bbmodel`. Los dos generadores antiguos son accesos de compatibilidad. |

### Instalación y cancha compartida

1. Importa `warlandMcaddon/warland_sports.mcaddon` en Bedrock y activa **ambos** paquetes en el mundo. Para los comandos de construcción y entrega de equipo, activa los trucos.
2. Sobre terreno **plano y despejado**, ponte en el centro deseado y ejecuta:

   ```mcfunction
   /function warland_sports/build_field
   ```

3. La función sustituye el suelo de **61 × 37 bloques**, marca la cancha y crea dos porterías en los extremos del **eje X**. Puede reemplazar construcciones dentro de esa superficie.

La misma cancha sirve a ambos deportes. En fútbol, las líneas de gol y las áreas activan las reglas del balón y del portero. En Ultimate, el **interior de las dos áreas penales** es zona de anotación; incluye el área chica y el punto de penalti. Las líneas del área penal, de gol y de banda **no** cuentan como interior. El punto central permite determinar qué extremo ataca cada equipo en Ultimate y dónde se reanuda el fútbol.

#### Bloques de la cancha

Se puede obtener cualquiera con `/give @s warland:<identificador> 64` para construir o reparar una cancha manualmente.

| Identificador, con prefijo `warland:` | Uso |
| --- | --- |
| `pitch_block` | Suelo base. |
| `touchline_block` | Líneas de banda. |
| `end_line_block` | Líneas de fondo fuera de las porterías. |
| `halfway_line_block` | Línea de mitad de campo. |
| `center_circle_block` | Círculo central. |
| `center_spot_block` | Punto central y referencia para reanudación/dirección. |
| `penalty_area_block` | Interior principal del área penal; zona de anotación de Ultimate. |
| `penalty_line_block` | Borde frontal del área penal. |
| `penalty_side_line_block` | Bordes laterales del área penal. |
| `penalty_spot_block` | Punto de penalti; interior válido de Ultimate. |
| `goal_area_block` | Área chica; interior válido de Ultimate. |
| `goal_line_block` | Línea bajo la portería; sensor de gol de fútbol. |
| `corner_mark_block` | Marca de esquina. |

Para Ultimate por equipos conviene conservar la orientación y el punto central del diseño automático. Si construyes a mano, coloca los bloques de zona en ambos extremos del eje X y un `center_spot_block` detectable cerca del centro.

### Ultimate Frisbee: objetos y acciones

Los cuatro discos son `warland:frisbee` (azul), `warland:frisbee_red`, `warland:frisbee_white` y `warland:frisbee_gold`. Cada color usa el mismo comportamiento; el color **no** asigna equipo. El lanzamiento crea `warland:frisbee_projectile` y un disco que toca el suelo pasa a `warland:frisbee_dropped` hasta que alguien lo recoja.

| Acción | PC | Móvil | Resultado |
| --- | --- | --- | --- |
| Obtener un disco | `/give @s warland:frisbee` o una variante | Igual con comandos | Añade el ítem al inventario. |
| Lanzamiento normal | Mantener clic derecho y soltar | Mantener pulsado **usar** y soltar | Carga la potencia; la barra aparece en pantalla. |
| Potencia máxima | Mantener alrededor de 1 segundo | Mantener alrededor de 1 segundo | Sale automáticamente al 100%; un inicio de uso repetido no reinicia la carga. |
| Curva | Girar la cámara mientras se carga | Girar la cámara mientras se carga | La rotación acumulada curva el vuelo; la barra indica `Curva`. |
| Martillo alto | Agacharse mientras se carga | Agacharse mientras se carga | Añade altura y cambia la trayectoria; la barra indica `Martillo`. |
| Recibir un pase | Acercarse al disco en vuelo | Acercarse al disco en vuelo | Recepción automática a menos de unos 2 bloques tras el inicio del vuelo. |
| Recuperar disco caído | Interactuar con la entidad del suelo | Tocar/interactuar con ella | Devuelve el disco del mismo color al inventario. |

La interfaz enseña la barra de potencia, el tipo de tiro y mensajes de lanzamiento/recepción. Hay sonidos de lanzamiento, captura y punto. El lanzamiento consume un disco; una captura o recogida lo devuelve. Existe una breve espera después de recibirlo para evitar lanzamientos involuntarios.

#### Equipos, puntos y reinicio de Ultimate

Para cada participante de una partida por equipos usa **una sola** etiqueta:

```mcfunction
/tag NombreJugador add warland_red
/tag OtroJugador add warland_blue
/function warland_sports/reset_ultimate
```

Al empezar, **Rojo ataca X positivo** y **Azul X negativo**. Tras cada punto cambian de lado. Un punto exige que un compañero distinto lance el disco y que el receptor lo atrape con todo el cuerpo dentro de la zona que ataca su equipo. Si la recepción es en el aire, debe aterrizar dentro y conservar el disco. El chat anuncia el punto y el marcador; los puntos se guardan en propiedades del mundo. El reinicio deja el marcador en 0–0 y devuelve la dirección inicial. Requiere permisos de comandos.

La guía de Ultimate en el menú muestra el marcador global y los extremos de ataque: este es +X y oeste es -X. Después de un punto se anuncian las nuevas direcciones. Cuando un disco lanzado por un equipo cae, los jugadores próximos reciben sus coordenadas; la recogida sigue siendo manual y el aviso no adjudica el disco a un equipo.

Sin etiquetas, el **modo de práctica** suma un punto por cualquier pase entre dos jugadores distintos recibido dentro de cualquiera de las zonas. No puntúan la autocaptura, una intercepción, recoger del suelo, entrar caminando con el disco, pisar la línea ni recibir un rebote de pared. Una intercepción entre equipos identificados avisa al receptor de su nueva posesión. En una partida por equipos, **quien anotó realiza el saque hacia el rival**; el siguiente punto queda bloqueado hasta que el otro equipo reciba el disco o lo recoja del suelo. Los jugadores se colocan para ese saque manualmente.

### Fútbol: objetos y acciones

Los ítems de balón son `warland:soccer_ball` (clásico), `warland:soccer_ball_neon` y `warland:soccer_ball_retro`. Al usarlos se consume **una unidad** y aparece en el mundo una entidad física `warland:soccer_ball_entity` con ese estilo. La bota `warland:soccer_boot` es el **control reutilizable de patada**; los guantes `warland:goalkeeper_gloves` van en la mano secundaria.

Desde la versión 1.5.0 se ajustaron las proporciones 3D de botas y guantes a los huesos del jugador; las suelas ya no se cruzan entre sí. El encaje de ambos se observa en **tercera persona** o mirando a otro jugador. En primera persona Bedrock no muestra normalmente las piernas del personaje, así que la bota se identifica por el icono de la barra rápida y la barra de carga.

| Acción | PC | Móvil | Resultado |
| --- | --- | --- | --- |
| Preparar jugador de campo | `/give @s warland:soccer_boot` y seleccionarla | Igual | Habilita conducción/patada al tenerla en mano principal. |
| Preparar portero | `/give @s warland:goalkeeper_gloves` y equiparlos en mano secundaria | Igual | Habilita atajadas dentro del área marcada. Puede llevar la bota en mano principal. |
| Colocar o sacar con la mano | Con guantes dentro del área, mirar al suelo y usar para colocar; mirar al frente, mantener y soltar para lanzar | Mirar al suelo y tocar para colocar; mirar al frente, mantener y soltar para lanzar | La dirección al iniciar el uso elige la acción. Suelta para lanzar con la potencia de la barra; al alcanzar el máximo se lanza automáticamente. |
| Colocar balón | `/give @s warland:soccer_ball`; usar el ítem | Igual | Se coloca en el punto central cercano o delante del jugador. |
| Conducir | Acercarse al balón libre en el suelo con la bota y caminar hacia él | Igual | Toques suaves y espaciados siguen la dirección del movimiento; mirar o quedarse quieto no atrae el balón. |
| Disputar | Acercarse con la bota y mantener mejor posición junto al balón | Igual, sin pulsar repetidamente | Un rival claramente más cerca puede recuperar la posesión; los compañeros identificados no se la quitan automáticamente. |

Al dominar un balón aparece un aviso breve de control para ayudar cuando queda fuera de la vista. El aviso se renueva de forma espaciada y se retira al detectarse la pérdida de posesión, sin borrar mensajes posteriores de Warland Sports. Pendiente validar en Minecraft.
| Pase raso | Pulsación breve de usar con la bota cerca del balón | Pulsación breve de usar | Patada suave. |
| Remate | Mantener usar y soltar | Mantener usar y soltar | La barra muestra potencia; a su máximo (aprox. 0,9 s) chuta automáticamente. |
| Tiro con efecto | Girar la cámara durante la carga | Girar la cámara durante la carga | El balón se curva progresivamente en la dirección del giro; la barra muestra `Efecto`. Cuanto mayor sea el efecto, menor será la velocidad y la altura inicial. |
| Caño | Patear raso y centrado hacia un rival cercano | Igual | El balón puede pasar entre sus pies: la probabilidad aumenta con la potencia. |
| Vaselina | Agacharse y patear | Agacharse y patear | Añade elevación a la patada. |
| Cabezazo | Saltar y mirar hacia un balón aéreo cercano | Igual | Desvía el balón con la cabeza. |
| Atajada | Con guantes en offhand, orientar el cuerpo hacia el tiro dentro del área | Igual | Un balón controlable puede atraparse; los tiros más fuertes o alejados se desvían. Agacharse amplía alcance bajo/lateral y saltar ayuda con los altos. |
| Recoger un balón | Clic derecho con la mano principal vacía | Tocar/interactuar con la mano vacía | Fuera del campo cualquiera puede recuperarlo; dentro solo el portero con guantes puede hacerlo si ambos están en el área y muy cerca. No hace falta agacharse. |

En la cancha automática registrada, el equipo rojo defiende el área de X negativo y el azul la de X positivo; sin equipo, ambas áreas sirven para práctica. Los guantes solo se activan en el área propia. El balón recogido con las manos conserva la variante y el área de origen: puede colocarse o lanzarse desde esa misma área, con los guantes. Fuera de ella se conserva en el inventario para regresar. En áreas manuales sin registro la comprobación de origen usa proximidad a la captura, pues no hay identidad de cancha. Un lanzamiento directo con la mano no marca gol en la portería rival sin otro toque: se concede saque de meta. Los balones recogidos antes de esta versión no tienen origen y deben volver a recogerse para recibir la restricción completa. Pendiente verificar en juego. La recogida admite hasta 2 bloques. La vaselina usa agacharse durante la carga y tiene más elevación. El remate normal alcanza **1,12 bloques/tick**; la cancha compartida mide 61 × 37.

El caño es una adaptación de juego: requiere un disparo bajo y centrado, un rival por delante y cerca de quien patea y espacio libre detrás del defensor. Según la carga, la probabilidad va aproximadamente del 17 % al 55 %; si falla, se aplica el bloqueo normal. Un compañero del mismo equipo no es un rival. La curva y el caño requieren pruebas de equilibrio en Bedrock para PC y móvil.

En la cancha automática registrada se reconocen ambas áreas completas, incluida la franja junto a la línea de gol; el arquero conserva el área al saltar. En canchas manuales o compactas se utilizan los bloques marcados. Las canchas construidas anteriormente pueden registrar el centro colocando un balón cerca del punto central; para actualizar también sus marcas visuales puede reconstruirse la cancha, teniendo en cuenta que la función sustituye el terreno.

El gol se detecta al cruzar **por completo** la línea marcada entre postes y bajo el travesaño. Se anuncia en chat, suma al marcador de **Rojo** si entra en la portería X positiva o al de **Azul** si entra en la X negativa, y, si el centro fue registrado, el balón vuelve allí tras unos **4 segundos**. Los mismos tags `warland_red` y `warland_blue` identifican a los jugadores de fútbol; para poner el marcador a cero usa `/function warland_sports/reset_soccer`.

Cuando **todo** el balón cruza la banda o la línea de fondo de la cancha automática, se detiene y reaparece dentro del campo en el lugar aproximado del saque de banda, córner o saque de meta. El aviso indica las coordenadas X y Z del balón y, cuando se conoce el último toque, el equipo al que corresponde. Si el balón queda fuera, interactúa con él con la mano vacía. Para limpiar **todos los balones físicos a menos de 24 bloques** de quien ejecuta el comando, usa `/function warland_sports/clear_soccer_balls`; esta limpieza no devuelve ítems.

Los bloques de la cancha registrada están protegidos contra rotura por jugadores. Desde 1.10.23 se intenta impedir la colocación de bloques y ciertos objetos en la zona protegida; pendiente de validar en juego. Para retirar bloques ya colocados o editar la cancha, usa `/tag @s add warland_field_editor` y al terminar `/tag @s remove warland_field_editor`. Los jugadores en la cancha reciben resistencia temporal de nivel 5 para evitar el daño normal, incluido PvP; también protege frente a otras fuentes de daño, puede sustituir un efecto de resistencia previo y dura hasta 25 ticks después de salir. La API 1.18 no ofrece aquí un evento cancelable de daño, de modo que el golpe o retroceso visual puede seguir apareciendo.

El **fuera de juego** se comprueba en partidos con etiquetas y al menos dos defensores: al patear, se registran los compañeros que están en campo contrario más adelantados que el balón y el penúltimo defensor. Solo se sanciona si uno de ellos interviene después en la jugada. La **falta por contacto** se señala cuando un jugador golpea a un rival cerca del balón dentro de la cancha; el balón se detiene y se concede tiro libre al equipo golpeado. Son adaptaciones para Minecraft de las [reglas de fuera de juego](https://www.theifab.com/laws/2025-26/offside/), [balón fuera de juego](https://www.theifab.com/laws/2025-26/the-ball-in-and-out-of-play/) y [saque de banda](https://www.theifab.com/laws/2025-26/the-throw-in/) de IFAB. Los jugadores siguen ejecutando el saque señalado con la bota; el addon no arbitra toda clase de infracciones ni valida la técnica reglamentaria del saque.

### Comandos rápidos para organizar una prueba

```mcfunction
/function warland_sports/build_field
/function warland_sports/help
/give @s warland:frisbee
/give @s warland:soccer_ball
/give @s warland:soccer_boot
/give @s warland:goalkeeper_gloves
/tag NombreJugador add warland_red
/tag OtroJugador add warland_blue
/function warland_sports/reset_ultimate
/function warland_sports/reset_soccer
/function warland_sports/clear_soccer_balls
```

El mundo anfitrión debe tener ambos paquetes activos y los jugadores necesitan los recursos del addon al entrar. Para una prueba de Ultimate por equipos se necesitan al menos dos jugadores del mismo equipo para completar un pase puntuable; para práctica sin etiquetas, dos jugadores distintos.

### Desarrollo, empaquetado y comprobaciones

Instala una vez las dependencias con `npm ci` dentro de `warland3-addon/sports/ultimate_frisbee/`. Después ejecuta desde la raíz del proyecto:

```bash
python3 warland3-addon/sports/ultimate_frisbee/build_mcaddon.py
node warland3-addon/sports/ultimate_frisbee/tests/world_state.mjs
node warland3-addon/sports/ultimate_frisbee/tests/frisbee_regression.mjs
node warland3-addon/sports/ultimate_frisbee/tests/soccer_regression.mjs
python3 warland3-addon/sports/ultimate_frisbee/tests/visual_assets.py
python3 warland3-addon/sports/ultimate_frisbee/tests/field_assets.py
python3 -m zipfile -t warlandMcaddon/warland_sports.mcaddon
```

El empaquetador compila todo `src/` con comprobación estricta y los tipos de Bedrock 1.18.0, regenera los modelos sostenidos y sus vínculos, y después incorpora BP y RP al archivo final. Edita los scripts en `src/`; los `.js` del BP se generan. Estas pruebas comprueban lógica y recursos locales; **la experiencia real en Bedrock PC/móvil se valida dentro del juego**.

Guías más detalladas: [cancha de fútbol](soccer/soccer_field_guide.md), [prueba de Ultimate](frisbee_ultimate/ultimate_field_test_guide.md), [investigación de fútbol](soccer/soccer_research.md) y [flujo de Ultimate](CHANGELOG_PRUEBAS.md#archivo-inicio-ultimate).


#### Conteo opcional de Ultimate (1.10.13)

En el menú de Ultimate, «Conteo de posesión» permite desactivarlo o elegir 8, 10 o 15 segundos para todo el mundo. Cuando un jugador con equipo tiene un disco seleccionado y un rival entra a 3 bloques, recibe avisos en el chat. Si cambia el defensor que marca o se aleja, el conteo se reinicia. Es una ayuda experimental: no rastrea toda la posesión del partido ni retira el disco ni decide automáticamente el cambio de posesión. Sin equipo no se activa.


#### Partido y desplazamiento de Ultimate (1.10.18)

Desde «Ultimate Frisbee → Partido de Ultimate» se puede abrir una sesión mundial y unirse; los demás jugadores deben unirse individualmente desde el mismo menú. Se puede salir sin cerrar el partido o finalizarlo para todos. Sin unirse se permanece en entrenamiento y el desplazamiento no restringe el lanzamiento. El estado del partido y la participación se conservan al recargar; iniciar otro partido requiere unirse de nuevo.

Desde 1.10.20 la pantalla muestra el marcador global y permite consultar los participantes conectados por equipo. Al finalizar se anuncia ese marcador sin reiniciarlo: puede incluir puntos conseguidos fuera de la sesión, ya que todavía no existen marcadores aislados por partido.

Para los participantes, al recibir o llevar un disco se recuerda el pivote. Superar 3 bloques horizontales cancela o impide la carga; hay que volver a 2,5 bloques del pivote para volver a lanzar. El disco no se consume, cambiar de ranura no reinicia el pivote y el conteo opcional de marcaje se pausa durante la corrección. El chat muestra las coordenadas del pivote. Es una adaptación simplificada: considera los discos del inventario, no identifica todavía el disco oficial del partido ni convierte automáticamente un disco descartado en un cambio de posesión. El modo no crea partidos aislados por cancha ni reinicia o separa los marcadores globales.

#### Bloqueo y recepción de Ultimate (1.10.19)

Si el lanzador tiene equipo, un rival situado cerca de él puede bloquear el disco durante los primeros instantes del lanzamiento: el disco se desvía y sigue en juego. El bloqueo no depende de tener activada la ayuda de conteo, y el jugador que lo bloqueó no lo atrapa automáticamente en el mismo instante. Los compañeros y los rivales más alejados pueden recibir o interceptar el disco durante su trayectoria, incluso en pases cortos. Tras un desvío otro jugador puede atraparlo antes de que caiga. En entrenamiento sin equipos se mantienen las recepciones, sin identificar rivales para el bloqueo.
