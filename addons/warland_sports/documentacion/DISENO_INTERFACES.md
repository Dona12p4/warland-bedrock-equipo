# Warland Sports · menús e iconos para PC y móvil

Rediseño entregado en la 1.10.39. El diagnóstico y los recorridos de esta sección parten de la 1.10.38. En «Primeros pasos» de la candidata 1.10.47, cada botón conserva su icono y la explicación del paso seleccionado aparece arriba. El usuario confirmó esta presentación en el cliente. [Guion de la candidata](PRUEBA_PRESENTACION_1.10.47.md)

## Qué confunde hoy y qué debe ver el jugador

| Al intentar… | Qué ocurre en la 1.10.38 | Cambio propuesto |
|---|---|---|
| Unirme a un equipo con un amigo | «Equipos · rojo y azul» en el inicio cambia etiquetas globales. Elegir rojo ahí no me inscribe en el partido rojo de la cancha. | Inicio con «Fútbol», «Ultimate Frisbee» y «Cerrar». La elección de equipo pertenece al flujo de cada deporte. Identificar siempre si el cambio vale para la cancha, la sesión mundial o la práctica. |
| Jugar fútbol por primera vez | La guía empieza por el equipo global. «Mi partido de fútbol» puede limitarse a mandar al chat que no tengo partido. En una ficha activa, «Finalizar partido» aparece antes de «Unirme». | Sin afiliación, primera acción «Buscar partido» y lista de canchas. Con afiliación vigente, «Mi partido» abre su ficha. En cancha activa, «Unirme» o «Mi equipo» primero. |
| Jugar Ultimate | Con C apagado, «Canchas registradas» lleva al listado de fútbol. Con C encendido, «Mi partido» puede llevar a una referencia personal o a una lista aunque no participe. | Con C apagado, mostrar «Partido mundial» y etiquetar las canchas como orientación. Con C encendido, usar el flujo por cancha. Un marcador de ubicación guardado se llama «Cancha guardada». |
| Saber qué hacer en una cancha | El listado de Ultimate muestra coordenadas y dimensión. Falta la distancia que ya ofrece fútbol. En el detalle, «10» tras el marcador no dice si es el objetivo. | Ejemplo de fila «A 24 bloques · En juego», con coordenadas abreviadas para distinguirla. En la ficha «Rojo 2 – 1 Azul · A 10 puntos». Incluir equipo propio, quién saca y hacia dónde ataco cuando aplique. |
| Salir sin detener la partida de los demás | En Ultimate mundial, «Salir del partido» y «Finalizar partido para todos» son vecinos. Este último actúa al tocarlo. | «Salir del partido» indica que solo salgo yo. «Finalizar para todos» va al final de las acciones del partido y pide confirmar con deporte, alcance y marcador. «Cerrar» únicamente cierra el menú. |
| Recordar un control o cambiar un ajuste de prueba | Las instrucciones del jugador de campo y del portero comparten un párrafo largo. Herramientas mezcla creación, eliminación, diagnósticos y el modo mundial en hasta diez botones. | Ayuda por tarea y controles escritos como acciones del juego («mantén Usar y suelta»). En el objeto de pruebas agrupar «Dummies», «Diagnósticos» y «Modo de Ultimate». Mostrar el estado actual y la consecuencia del cambio antes de aplicarlo. |

Implementación de referencia: [menú general y herramientas](../warland3-addon/sports/ultimate_frisbee/src/bedrock/SportsMenu.ts) y [menú de Ultimate por cancha](../warland3-addon/sports/ultimate_frisbee/src/bedrock/UltimateFieldMenu.ts).

## Cómo construirlo en Bedrock

El BP declara `@minecraft/server-ui` 1.3.0. Su `ActionFormData` permite título, cuerpo y botones con texto e icono suministrado por el Resource Pack. Para estos menús basta conservar ese formulario y pasar a cada botón una ruta como `textures/warland/sports/ui/join_match`, con el archivo correspondiente terminado en `.png` dentro del RP. Es el patrón de ruta sin extensión que ya usa el addon. La estructura visual del formulario la aporta el cliente. Mantener esa estructura permite distribuir la mejora junto a otros addons sin sobrescribir pantallas comunes. [API oficial 1.x](https://learn.microsoft.com/en-us/minecraft/creator/priorscriptapi/minecraft/server-ui-1xx/actionformdata?view=minecraft-bedrock-stable) · [Compatibilidad entre addons](https://learn.microsoft.com/en-us/minecraft/creator/documents/practices/guidelinesforbuildingcooperativeaddons)

Usar palabras y siluetas juntas. Un icono de puerta puede significar «salir del equipo», «cerrar el menú» o «terminar para todos». Reservarle un significado, escribir el verbo y mantener el mismo orden al cambiar de deporte. Usar formas además del color para reconocer equipos y estados. Son criterios de diseño aplicados al proyecto a partir de [Xbox XAG 103, señales visuales](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/103) y [XAG 112, navegación](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/112).

## Recorridos propuestos

- **Primera partida por cancha.** Inicio → Fútbol o Ultimate → Buscar partido → cancha → Unirme → Rojo o Azul. Al volver a la ficha se lee «Juegas con Rojo». Si no hay partido y la cancha es válida, la acción principal pasa a «Crear partido» y se ofrecen duración u objetivo antes de elegir equipo. Si no hay centros registrados, explicar cómo registrar el centro en esta dimensión. Si el centro está descargado, describir su estado sin anunciar que está disponible.
- **Regresar a mi partido.** Inicio → deporte → Mi partido. La ficha muestra primero el marcador y mi equipo. Luego «Cambiar de equipo», «Ver jugadores» y «Salir del partido». Guardar una cancha y consultar cómo llegar son acciones de ubicación. Mantener accesibles la referencia de otra dimensión, las listas paginadas, el resultado final y los participantes desconectados donde ya están soportados.
- **Ultimate mundial.** Inicio → Ultimate → Partido mundial → Abrir y unirme / Unirme / Ver mi participación, según el estado. En esta ruta «Elegir equipo mundial» debe indicar que también cambia el equipo global de práctica. Conservar las zonas de ataque, el saque y el marcador histórico.
- **Práctica.** Desde cada deporte, «Práctica y controles» reúne controles y elección del equipo global con el alcance correcto. En fútbol distinguir «Jugador de campo» y «Portero». Desde una referencia vacía ofrecer «Buscar cancha». «Volver» retorna a la pantalla de origen conservando la página. Cancelar una confirmación devuelve a la ficha sin ejecutar la acción.
- **Herramientas.** Objeto de pruebas → Modo de Ultimate → estado actual → acción explícita. Antes de activar con una sesión mundial abierta, indicar que se cerrará, se conservará su marcador y habrá que unirse de nuevo. Mantener el reintento si falla guardar el modo. En «Dummies», separar crear, configurar el cercano y eliminar los disponibles. En «Diagnósticos», identificar deporte y estado personal.

## Cómo producir los iconos

Los PNG de navegación actuales son de 32 × 32 con transparencia. La flecha de volver, el reloj y el mando se leen por su silueta. Las tres camisetas comparten forma y se distinguen principalmente por su color. En fútbol se usa el mando tanto para consultar controles como para ver jugadores y elegir minutos. En Ultimate por cancha hay botones sin imagen, incluidos equipo, objetivo, paginación y finalización.

Dibujar directamente en una cuadrícula de **32 × 32 px RGBA** con un editor de píxeles o un generador reproducible como los del proyecto. Es una decisión gráfica de Warland. Reservar unos dos píxeles de margen, usar contorno azul marino, un plano claro y un acento. Primero dibujar la silueta en un solo color, después añadir luz y detalles. Exportar cada diseño como PNG individual y revisar una hoja de contacto a 32 y a 16 px sobre fondos claro y oscuro, sin suavizado. Conservar los objetos de inventario como recursos independientes de sus botones. [Dirección gráfica del addon](DIRECCION_GRAFICA.md)

| Familia | Dibujos que debe entregar la implementación |
|---|---|
| Deportes y ayuda | Balón con paneles para Fútbol, disco inclinado para Ultimate, mando para controles, cono para práctica, guante para portero y bota para jugador de campo. |
| Canchas y partido | Cancha con lupa para buscar, campo para una entrada del listado, tarjeta de marcador para mi partido, mapa con pin para cancha guardada, marcador con +/− para guardar/quitar, rumbo para orientación y bocadillo con pin para enviar al chat. |
| Participación | Silbato para crear, jugador entrando para unirme, dos camisetas con flechas para cambiar equipo, grupo para jugadores, jugador saliendo para abandonar y bandera a cuadros para finalizar. Camisetas con banda diagonal, barras y pecho liso para rojo, azul y neutro respectivamente, con texto visible. |
| Reglas | Relojes con variantes distinguibles para 1, 5, 10, 15 y 20 minutos. Dianas para 5, 10 y 15 puntos. Infinito para sin límite, con la silueta del reloj o de la diana según el selector. Mantener número y unidad en la etiqueta. |
| Navegación y confirmación | Flecha doblada para volver, izquierda/derecha para páginas, aspa para cerrar, marca de aceptación para confirmar. Mantener «Cancelar» como salida segura y diferenciarla de cerrar o finalizar. |
| Pruebas | Silueta de muñeco para Dummies, muñeco con + y distintivo de equipo para crear, llave para configurar, papelera para eliminar. Pies quietos, huellas y recorrido circular para sus movimientos. Mano receptora con señal de estado para recibir. Diagnóstico con balón o disco según deporte, globo y cancha para los modos de Ultimate. |

Hacer un inventario final de **acción → etiqueta → archivo** que incluya opciones condicionales y estados encendido/apagado. Cada acción distinta recibe arte propio. Una acción idéntica, como «Volver», conserva su icono en todas las pantallas. Filas dinámicas del mismo tipo, como dos canchas distintas, comparten el pictograma y se distinguen por los datos. Probar que los archivos de acciones distintas tienen dibujos distintos, además de comprobar la ruta.

## Criterios de entrega

1. Probar por la entrada normal del objeto deportivo y del objeto de herramientas. En los formularios dinámicos generar y despachar desde la misma lista de acciones visibles. Al confirmar, releer modo, cancha, partido y afiliación según corresponda. Cerrar, cancelar o recibir un formulario ocupado jamás debe seleccionar el primer botón.
2. Cubrir jugador nuevo, inscrito y con solo una referencia guardada. Recorrer fútbol, Ultimate mundial y Ultimate por cancha, listas vacías y paginadas, cambio de partido, salir individualmente, cancelar y confirmar el fin para todos. Probar que cancelar el cambio de modo conserva la sesión mundial.
3. Actualizar las pruebas de menú que fijan posiciones, textos o rutas antiguas, conservando sus verificaciones de comportamiento. Resolver cada ruta de icono contra el RP empaquetado, verificar transparencia, dimensiones y cobertura de botones. Compilar TypeScript, ejecutar la suite local y revisar el contenido de ambos packs.
4. Entregar un paquete de prueba identificable por versión aparte de la 1.10.38 en uso. En móvil y PC, pedir a una persona que entre al equipo de un amigo, vuelva al marcador y salga sin cerrar el partido. Registrar dónde dudó, si una etiqueta se cortó y si distinguió los iconos. Dejar estas comprobaciones pendientes hasta hacerlas en el cliente.

## Catálogo de iconos de la 1.10.39

Cada fila indica el PNG que usa la acción. Las opciones dinámicas de un mismo tipo comparten dibujo. Consulta la [hoja de iconos](HOJA_ICONOS_1.10.39.png).

| Acción | Etiqueta | Archivo PNG |
|---|---|---|
| Abrir deporte | Fútbol | [`soccer.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/soccer.png) |
| Abrir deporte | Ultimate Frisbee | [`ultimate.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/ultimate.png) |
| Consultar controles de disco | Controles de Ultimate | [`controls.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/controls.png) |
| Abrir ayuda del deporte | Práctica y controles | [`practice.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/practice.png) |
| Consultar uso de guantes | Portero | [`keeper.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/keeper.png) |
| Consultar juego de campo | Jugador de campo | [`field_player.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/field_player.png) |
| Abrir una cancha de la lista | A N bloques · estado y coordenadas | [`field.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/field.png) |
| Buscar partido | Buscar partido | [`search.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/search.png) |
| Abrir una búsqueda desde referencia vacía | Buscar cancha | [`search_field.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/search_field.png) |
| Listar ubicaciones del modo mundial | Canchas para orientarte | [`orientation_fields.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/orientation_fields.png) |
| Consultar referencia personal | Cancha guardada | [`saved_field.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/saved_field.png) |
| Guardar un centro | Guardar cancha | [`save_field.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/save_field.png) |
| Eliminar referencia personal | Quitar cancha guardada | [`remove_field.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/remove_field.png) |
| Abrir ficha de afiliación activa | Mi partido | [`my_match.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/my_match.png) |
| Consultar zonas de ataque del modo mundial | Zonas de ataque | [`direction.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/direction.png) |
| Enviar la ruta al centro | Enviar ruta al chat | [`chat_route.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/chat_route.png) |
| Enviar sentido de ataque | Enviar dirección al chat | [`chat_orientation.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/chat_orientation.png) |
| Iniciar un partido por cancha | Crear partido | [`create.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/create.png) |
| Entrar al partido activo | Unirme | [`join.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/join.png) |
| Abandonar participación individual | Salir del partido | [`leave.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/leave.png) |
| Abrir sesión mundial y entrar | Abrir y unirme | [`create_join.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/create_join.png) |
| Consultar la lista del partido | Ver jugadores | [`players.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/players.png) |
| Consultar afiliación mundial | Ver mi participación | [`participation.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/participation.png) |
| Abrir confirmación de cierre global o por cancha | Finalizar para todos | [`finish.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/finish.png) |
| Elegir o cambiar al equipo rojo | Elegir Rojo / Unirme como Rojo / Cambiar a Rojo | [`team_red.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/team_red.png) |
| Elegir o cambiar al equipo azul | Elegir Azul / Unirme como Azul / Cambiar a Azul | [`team_blue.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/team_blue.png) |
| Quitar etiquetas globales de equipo | Quitar equipo global | [`team_neutral.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/team_neutral.png) |
| Abrir selección de otro equipo de cancha | Cambiar de equipo | [`change_team.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/change_team.png) |
| Abrir la elección de equipo para práctica | Equipo global de práctica | [`global_team.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/global_team.png) |
| Abrir la elección del equipo mundial | Elegir equipo mundial | [`world_team.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/world_team.png) |
| Volver a la pantalla anterior | Volver | [`back.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/back.png) |
| Retroceder una página | Página anterior | [`previous.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/previous.png) |
| Avanzar una página | Página siguiente | [`next.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/next.png) |
| Cerrar el formulario raíz | Cerrar | [`close.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/close.png) |
| Cancelar o posponer sin aplicar opciones | Cancelar / No ahora / Ahora no | [`cancel.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/cancel.png) |
| Aceptar la acción de una confirmación | Confirmar cambio / finalización / mi salida / eliminación / cambio de modo | [`confirm.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/confirm.png) |
| Abrir herramientas de muñecos | Dummies | [`dummies.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/dummies.png) |
| Abrir selección de uniforme | Crear dummy | [`dummy_add.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/dummy_add.png) |
| Configurar el muñeco seleccionado | Configurar dummy cercano | [`dummy_configure.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/dummy_configure.png) |
| Abrir confirmación de borrado | Eliminar dummies disponibles | [`dummy_delete.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/dummy_delete.png) |
| Activar simulación de muñecos | Activar dummies de prueba | [`dummy_on.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/dummy_on.png) |
| Desactivar simulación de muñecos | Desactivar dummies de prueba | [`dummy_off.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/dummy_off.png) |
| Establecer movimiento fijo | Quedarse quieto | [`dummy_still.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/dummy_still.png) |
| Establecer seguimiento | Seguirme | [`dummy_follow.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/dummy_follow.png) |
| Establecer patrulla | Patrullar | [`dummy_patrol.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/dummy_patrol.png) |
| Habilitar la simulación de recepción | Activar receptor | [`receiver_on.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/receiver_on.png) |
| Inhabilitar la simulación de recepción | Desactivar receptor | [`receiver_off.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/receiver_off.png) |
| Abrir ficha de sesión mundial | Partido mundial | [`world_match.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/world_match.png) |
| Proponer el modo mundial | Volver a Ultimate mundial | [`mode_world.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/mode_world.png) |
| Proponer el modo por cancha | Activar Ultimate por cancha | [`mode_field.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/mode_field.png) |
| Abrir estado y cambio de modo | Modo de Ultimate | [`modes.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/modes.png) |
| Abrir configuraciones personales | Diagnósticos | [`diagnostics.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/diagnostics.png) |
| Crear muñeco rojo | Crear dummy rojo | [`dummy_red.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/dummy_red.png) |
| Crear muñeco azul | Crear dummy azul | [`dummy_blue.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/dummy_blue.png) |
| Crear muñeco neutro | Crear dummy neutro | [`dummy_neutral.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/dummy_neutral.png) |
| Elegir duración de fútbol | 1 minuto · prueba | [`clock_1.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/clock_1.png) |
| Elegir duración de fútbol | 5 minutos | [`clock_5.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/clock_5.png) |
| Elegir duración de fútbol | 10 minutos | [`clock_10.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/clock_10.png) |
| Elegir duración de fútbol | 15 minutos | [`clock_15.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/clock_15.png) |
| Elegir duración de fútbol | 20 minutos | [`clock_20.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/clock_20.png) |
| Elegir duración de fútbol | Sin límite | [`clock_unlimited.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/clock_unlimited.png) |
| Elegir objetivo de Ultimate | 5 puntos | [`target_5.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/target_5.png) |
| Elegir objetivo de Ultimate | 10 puntos | [`target_10.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/target_10.png) |
| Elegir objetivo de Ultimate | 15 puntos | [`target_15.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/target_15.png) |
| Elegir objetivo de Ultimate | Sin límite | [`target_unlimited.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/target_unlimited.png) |
| Desactivar diagnóstico de Fútbol | Fútbol: activado | [`diag_soccer_on.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/diag_soccer_on.png) |
| Activar diagnóstico de Fútbol | Fútbol: desactivado | [`diag_soccer_off.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/diag_soccer_off.png) |
| Desactivar diagnóstico de Ultimate | Ultimate: activado | [`diag_ultimate_on.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/diag_ultimate_on.png) |
| Activar diagnóstico de Ultimate | Ultimate: desactivado | [`diag_ultimate_off.png`](../warland3-addon/sports/ultimate_frisbee/resource_packs/textures/warland/sports/ui/diag_ultimate_off.png) |
