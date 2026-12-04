## Vigente: primera aventura y llegada 0.8.2 (03/12/2026)

Instalado únicamente en el mundo normal **WARLAND 3 BETA** y Shared, por la excepción vigente de esta beta. Un BP/RP, mismas UUID y1.286 archivos exactos. El servidor19152 continúa encendido con0.7.8; no se modificó ni reinició. No afirmar paridad entre destinos.

La primera entrada reproduce WARLAND antiguo, deja explorar las ruinas y buscar la guía blanca; cruzarla inicia la llegada del lobby. Guarda etapas por jugador, admite espectadores simultáneos con un actor compartido y conserva la película de los demás si alguien sale. Reconectar durante la búsqueda no repite la película; después de completar no repite la introducción. Las entradas durante una película en curso esperan la siguiente. No volver a ejecutar el reinicio de jugadores de0.8.1.

Rayos reforzados en el borde superior de las nubes, truenos individuales, espiral con fase continua y ráfagas cortas; sonido de absorción del creeper durante el descenso. Emblema gráfico transparente WARLAND 3 BETA dentro de la fábrica de títulos del HUD, con aparición y desvanecimiento. No equivale a un título vanilla visible. Detalles: docs/PRIMER-INICIO-BETA.md.

67 pruebas de proyecto aprobadas. BDS1.26.60.6:184 registros+29 comprobaciones de primera aventura/multijugador/recuperación, y184+294 de regresión del recorrido, cámara, Coloso y retorno. Cero errores y Quit correctly. Entre el candidato de primera aventura y el final solo cambió el orden de un registro JSON de sonido: semántica idéntica y BP idéntico. Sin revisión visual de Minecraft ni medición Android, respetando la orden del usuario.

Instalación de packs solamente: DB y TODOS los archivos ajenos a packs/referencias son idénticos; inventarios, progreso, temporada y terreno conservados. Respaldo cerrado verificado backups/first-journey-preinstall-20261203-2344. Informes outputs/first-journey/installation.json, native-journey.json, native-regression.json y resource-validation.json. Completo en outputs/first-journey/WARLAND.mcaddon y exports/WARLAND.mcaddon; SHA256 170617dff8d9680c85f1ed3cd9cce48cfb1eadb3a2675ed4cfb3b93d99b216ef. Fuente Base0.6.28/Lobby1.2.5, rama codex/beta-jugable. Publicación de la rama no equivale a integración en main/Pages.

## Vigente: WARLAND 3 BETA, mundo normal 0.8.1 (03/12/2026)

Por orden actual «no es el server es el mundo normal» y «el mundo como si no se hubiera abierto nunca», se instaló el completo 0.8.1 únicamente en el oficial cliente Móvil 3–4 GB, ahora llamado **WARLAND 3 BETA**. Conserva la misma carpeta e identidad del mundo. El servidor19152 quedó encendido, intacto en0.7.8: no afirmar paridad actual ni detenerlo para completarla por rutina. Esta excepción expresa sustituye el despliegue emparejado solo para esta entrega.

Respaldo cerrado verificado. Se reiniciaron13 registros de jugadores,6 cuentas,4 equipos, sus parcelas y el historial de pruebas; se retiraron monedas/controles antiguos de cajero y un registro de gateway del End. El mapa, construcciones, lobby y registros de generación se conservaron;40.198 registros de DB ajenos a la delta son idénticos. El reloj del mundo vuelve al inicio; la temporada queda sin iniciar, sin Primer Mandato ni tienda gratuita de pruebas. Primera llegada habilitada también para los nombres antiguos; administradores empiezan en supervivencia, conservando sus permisos.

Menú WARLAND con Misiones/Asegurar zona, contador sobre Warcoins y título WARLAND 3 BETA durante la llegada. Un BP/RP con1.284 archivos exactos en mundo y Shared.65 pruebas de proyecto; BDS1.26.60.6 con184 registros y23 comprobaciones de beta/inicio, cero errores y Quit correctly. Se verificaron saldo0, salud20, primera llegada y ausencia de repetición al reconectar. Las pruebas usaron una copia: el mundo oficial no se abrió en el cliente, no se importó una DB de laboratorio y no hay revisión visual ni FPS Android.

Informes locales outputs/beta-ready/client-installation.json, fresh-stage.json y native-fresh-0.8.1.json; respaldo backups/beta-normal-preinstall-20261203-230133. Artefacto completo en outputs/beta-ready/WARLAND.mcaddon y exports/WARLAND.mcaddon; SHA25636a46ed2119c9d7dd46e360f57873d91ec93a0b8b69a2a04ef61e417ba940687. Fuente Base0.6.27/LobbyBP1.2.4. No repetir el reinicio: la marca warland:beta_fresh_start_v1 impide borrar progreso nuevo. Publicar la rama actualiza la fuente disponible; main/Pages requieren integración y no equivalen a este despliegue local.

## Beta nueva en el mundo normal — 03/12/2026

La aclaración actual del usuario es «no es el server es el mundo normal» y «el mundo como si no se hubiera abierto nunca». Sustituye para esta entrega la instalación emparejada que requería cerrar 19152: preparar/instalar únicamente el mundo cliente, conservar el BDS encendido y sin cambios, y reportar la diferencia temporal de versiones.

Candidato completo 0.8.1: menú simplificado, título WARLAND 3 BETA y retirada de portales del End; añade primera llegada también para los nombres de pruebas y supervivencia inicial de los administradores en un mundo marcado como nuevo. El reinicio autorizado abarca jugadores, inventarios, saldos, misiones, equipos, parcelas y reloj de temporada; conserva el mapa construido, sus correcciones y registros de generación. No iniciar automáticamente la temporada. El mundo se identificará como WARLAND 3 BETA.

Preparación y respaldo cerrados en outputs/beta-ready/client-backup.json. No copiar ninguna DB de laboratorio al oficial: aplicar y comprobar la delta exacta sobre su propia DB cerrada. Las cuentas de otros mundos y el servidor quedan intactos. Una vez instalado, registrar las pruebas y la instalación; esta sección por sí sola no acredita instalación.


# WARLAND 3 BETA — candidato 0.8.0

Preparado el 3 de diciembre de 2026 sobre el completo instalado 0.7.8. Todavía no instalado. La fuente está en la rama `codex/beta-jugable`; los informes locales están en `outputs/beta-ready/` del proyecto principal.

## Experiencia del jugador

- Se conserva un objeto de menú llamado **WARLAND**, por elección expresa del usuario. Al usarlo abre **Misiones** y **Asegurar zona** como primeras opciones. Las herramientas administrativas siguen sujetas a permisos.
- Sobre el saldo de Warcoins aparece **Misiones 0/3**, con las tres recompensas diarias ya completadas. Cambia al cobrar automáticamente una misión y se reinicia al cambiar el día. Es un indicador; no simula un botón táctil que Bedrock no puede conectar al formulario.
- **Asegurar zona** abre las opciones del equipo y la selección existente del terreno. Se conservan cupos, vista previa, confirmación por el propietario, protección y liberación de parcelas.
- La llegada desde las nubes conserva cámara, vórtice, sonido y revelado del jugador. Muestra **WARLAND 3 BETA** al llegar la luz, una sola vez por secuencia. El HUD y el indicador de combate ceden el título durante la cinemática.
- Se retiran los títulos grandes de entrada a El Umbral y El Pasado y los mensajes técnicos de bienvenida. Se mantienen el corazón, la información económica y los avisos útiles de protección.
- Se eliminan exclusivamente portales, marcos y gateways vanilla del End. La limpieza de terreno guardado se hace con el mundo cerrado y respaldo. Durante el juego hay limpieza acotada de chunks cercanos y bloqueo de nuevos marcos. Las grietas WARLAND, portales del Nether, inventarios y estructuras circundantes se conservan.

## Jugar con amigos

La beta solicitada se jugará mediante el multijugador del mundo normal. El oficial ya tiene habilitados multijugador y difusión LAN, supervivencia y dificultad normal. No se traslada al mundo el límite de dos jugadores del BDS de laboratorio. El máximo efectivo sigue sujeto a Minecraft y al equipo anfitrión: no se promete un cupo ilimitado ni se abren puertos.

## Validación y límites

- 61 pruebas del proyecto y 19 pruebas de selección/liberación de parcelas aprobadas.
- BDS 1.26.60.6: 184 comprobaciones de registros y 12 específicas de beta; cero errores, cierre correcto y servidor vigente conservado.
- Regresión de llegada y El Pasado: 184 comprobaciones de registros y 294 de recorrido/cámara/reloj/retorno; título de beta emitido a los 161 ticks; cero errores y cierre correcto.
- Limpieza de una copia cerrada: registros ajenos exactos y segunda pasada sin portales pendientes. No equivale a limpiar los destinos oficiales.
- No se ha revisado la imagen renderizada en Minecraft ni el rendimiento Android. La comprobación nativa no acredita estas dos cosas.
- El catálogo de Regalos de Dios sigue vacío. No se inicia la temporada, se reinicia progreso ni se presenta el contenido futuro de las semanas como terminado.

## Instalación pendiente

Un único `WARLAND.mcaddon`, un BP y un RP, mismas UUID. Actualizar oficial Móvil 3–4 GB, servidor vigente 19152 y registro Shared, verificando paridad por archivos. Cada mundo conserva sus propios datos; no importar ninguna DB de laboratorio.

La orden vigente prohíbe detener o reiniciar 19152 sin una nueva autorización expresa. Hasta entonces solo se preparan fuentes, pruebas y artefactos. La instalación requiere Minecraft cerrado, parada segura autorizada de 19152, respaldos verificados, actualización de packs, limpieza de los tres bloques del End en cada DB cerrada, auditoría final y reapertura del mismo servidor. No alterar su puerto ni sustituirlo por otro laboratorio.
