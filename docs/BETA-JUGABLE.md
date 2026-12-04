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
