# Primer inicio de WARLAND 3 BETA

La primera entrada al mundo nuevo reproduce la película nativa de WARLAND antiguo. Al terminar deja al jugador a pie entre las ruinas, lejos de la luz blanca. Debe buscarla y cruzarla para llegar al lobby.

La llegada empieza por encima de las nubes: dos relámpagos en su borde superior, dos truenos, viento creciente y una espiral de luz que gira. Luego desciende la luz y suena el mismo audio de absorción del creeper térmico, con reproducción individual. El emblema gráfico WARLAND 3 BETA aparece al llegar; el cuerpo del jugador se revela después.

## Continuidad y multijugador

- El recorrido guarda tres etapas: película, búsqueda de la luz y completado.
- Reconectar después de la película conserva la búsqueda. Después de completar todo, reconectar no repite la introducción.
- Una película interrumpida se repite desde el principio al reconectar. Los permisos de cámara/movimiento que pertenecían a la secuencia se recuperan.
- Los jugadores que entran durante la preparación comparten la película completa y un único actor del Coloso. La salida de un participante no interrumpe al resto.
- Quien entra cuando una película ya está reproduciéndose espera con transición negra y comienza la siguiente desde el principio. No ve una película cortada a la mitad. Esta espera puede durar el resto de la película actual, más la preparación de la siguiente.
- La guía está oculta durante la película y disponible durante la exploración. Inventario, cama y modo anterior se conservan.
- Al morir, sigue vigente la llegada desde las nubes solo cuando la reaparición corresponde al lobby y no hay otro spawn válido. No se repite WARLAND antiguo por morir.

## Recursos y límites

La espiral usa ráfagas cortas con fase continua, hasta dos superpuestas. El presupuesto conservador de llegada es inferior a512 partículas simultáneas por jugador, sin emisores infinitos. Los rayos son cosméticos: no causan daño, fuego ni tormenta global. No representa una medición de FPS Android.

El emblema transparente es un recurso propio generado para WARLAND. Vive dentro de la fábrica nativa de títulos del HUD: cada llegada crea y desvanece su propia instancia; no se muestra como letras de un título vanilla. El sonido reutiliza el archivo del creeper sin duplicarlo.

La actualización es de packs únicamente. No vuelve a reiniciar jugadores, temporada, inventarios ni terreno. El mundo normal y Shared reciben un BP/RP completo; el servidor19152 permanece encendido con su versión anterior por la excepción de entrega vigente.

Pruebas automáticas y BDS no acreditan la apariencia renderizada ni el audio escuchado dentro del cliente. La revisión visual continúa pendiente por la instrucción de no controlar Minecraft.
