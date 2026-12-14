# Primer inicio de WARLAND 3 BETA

La primera entrada muestra WARLAND antiguo hasta su último plano intacto. Ese mismo encuadre alterna rápidamente entre intacto y destruido; el jugador aparece en el escenario arruinado y recibe el control allí. No se repite el recorrido destruido ni se muestra el Coloso en esta primera entrada. Después debe buscar y cruzar la luz blanca para llegar al lobby.

La llegada empieza por encima de las nubes: dos relámpagos en su borde superior, dos truenos, viento creciente y una espiral de luz que gira. Luego desciende la luz y suena el mismo audio de absorción del creeper térmico, con reproducción individual. El emblema gráfico WARLAND 3 BETA aparece al llegar; el cuerpo del jugador se revela después.

## Continuidad y multijugador

- El recorrido guarda tres etapas: película, búsqueda de la luz y completado.
- Reconectar después de la película conserva la búsqueda. Después de completar todo, reconectar no repite la introducción.
- Una película interrumpida se repite desde el principio al reconectar. Los permisos de cámara/movimiento que pertenecían a la secuencia se recuperan.
- Los jugadores que entran durante la preparación comparten la introducción y su reloj. Esta versión corta no crea un Coloso. La salida de un participante no interrumpe al resto.
- Quien entra cuando una película ya está reproduciéndose espera con transición negra y comienza la siguiente desde el principio. No ve una película cortada a la mitad. Esta espera puede durar el resto de la película actual, más la preparación de la siguiente.
- La guía está oculta durante la película y disponible durante la exploración. Inventario, cama y modo anterior se conservan.
- Al morir, sigue vigente la llegada desde las nubes solo cuando la reaparición corresponde al lobby y no hay otro spawn válido. No se repite WARLAND antiguo por morir.

## Recursos y límites

La espiral usa ráfagas cortas con fase continua, hasta dos superpuestas. El presupuesto conservador de llegada es inferior a512 partículas simultáneas por jugador, sin emisores infinitos. Los rayos son cosméticos: no causan daño, fuego ni tormenta global. No representa una medición de FPS Android.

El emblema transparente es un recurso propio generado para WARLAND. Vive dentro de la fábrica nativa de títulos del HUD: cada llegada crea y desvanece su propia instancia; no se muestra como letras de un título vanilla. El sonido reutiliza el archivo del creeper sin duplicarlo.

La actualización es de packs únicamente. No vuelve a reiniciar jugadores, temporada, inventarios ni terreno. El mundo normal y Shared reciben un BP/RP completo; el servidor19152 permanece encendido con su versión anterior por la excepción de entrega vigente.

Pruebas automáticas y BDS no acreditan la apariencia renderizada ni el audio escuchado dentro del cliente. La revisión visual continúa pendiente por la instrucción de no controlar Minecraft.

## Archivo del Coloso y protección del agua

El Coloso queda conservado en Administración > El Pasado y llegadas > Ver Coloso · película anterior; está excluido de la primera entrada. El comando administrativo `/warland:cinematica` conserva ese archivo completo; el menú permite repetir por separado la nueva introducción. Conserva el actor nativo, modelo y movimiento aprobados de la actualización0.8.6. No se reinstalan los379 PNG ni el reproductor del HUD que esa actualización retiró. Ver COLOSO-MOVIMIENTO-NATIVO.md para sus límites y comprobaciones.

La ceniza del mundo alinea su eje largoY con su velocidad (`direction_y` y `derive_from_velocity`), siguiendo caída y viento. La ampliación conserva vidas cortas y colisión; el presupuesto nuevo se describe abajo.

La exploración comprueba el contacto de los pies y el cuerpo con agua cada2ticks, con un máximo de15 lecturas por sondeo. No mira el siguiente paso ni el agua que queda debajo de un jugador que aún cae por el aire. Estar en la orilla o sobre un puente no teletransporta. Solo al entrar en el agua devuelve al último suelo seco y frena el movimiento. Se aplica únicamente a visitantes de El Pasado fuera de película, llegada y muerte; no modifica bloques.

Instalado en el mundo normal con respaldo y verificación de archivos; ver ESTADO.md. La revisión visual y la medición en celular siguen pendientes.

## Glitch y aparición en el mismo lugar (0.8.9)

La película dura28,9s más su carga previa: a27,5s comienza un glitch de0,45s con dos destellos del mundo intacto; a28s aparece el jugador real y a28,9s recupera el control. Las dos versiones conservan X/Z, orientación, encuadre y FOV durante el glitch; solo cambia el decorado a la altura de su copia. No vuelve a la entrada de la ciudad para repetir las otras tomas.

Aparece en281,5/64/-785,5, sobre baldosas de pizarra profunda, dentro del último plano. Se verificó una ruta seca de66 nodos hasta la guía y la ausencia de obstáculos entre cámara y cuerpo. El acercamiento final encuadra al jugador antes de devolver su cámara normal, conservando ese punto de aparición. El audio se recorta y desvanece para esta duración. Reconectar no borra las etapas anteriores ni reinicia inventario, saldo o temporada.

La tormenta pasa de104 a256 trazos lejanos por ráfaga y de20 a64 cercanos. Su semiancho pasa de6 a9 bloques y de2,8 a4 respectivamente, conservando caída inclinada, vidas cortas y colisión. Cuatro zonas compartidas limitan la tormenta a6.912 partículas vivas en el cálculo conservador; es un límite de emisión, no una medición deFPS en celular.
