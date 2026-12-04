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

El Coloso queda conservado en Administración > El Pasado y llegadas > Ver Coloso · película anterior; está excluido de la primera entrada. En ese archivo, solo los últimos18,93 segundos, desde44,633s, se convierten del video original aprobado. Son379 imágenes de768×326 a20FPS; el archivo MP4 original de1080p se conserva local. Se retiraron únicamente las franjas negras que ya contenía el video. Un fondo negro y una imagen con proporción conservada adaptan el encuadre al espacio disponible. No se añaden379 controles al HUD: un único control cambia su textura siguiendo el reloj de la película. Un salto de rendimiento salta imágenes atrasadas, sin alargar el tramo ni acumular demora.

Es una secuencia de imágenes grabadas dentro del HUD, no un reproductor MP4 nativo. El aspecto previsto conserva la imagen completa, sin estirar ni recortar. La API de imágenes y proporción procede de la [documentación de JSON UI](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/jsonuireference/examples/jsonuicomponents/ui_element?view=minecraft-bedrock-stable). La prueba matemática del encuadre no sustituye comprobar el renderizado en Minecraft.

Los PNG ocupan44,80MiB. Si el cliente conservara todos descomprimidos comoRGBA, sumarían aproximadamente362MiB; no se ha medido esa residencia real, la fluidez ni la memoria de un teléfono. La resolución de esta adaptación no equivale a1080p. Por tanto no se garantiza rendimiento o nitidez idénticos en cualquier dispositivo. El audio existente de la película se conserva; no se duplica el sonido del MP4.

La ceniza del mundo alinea su eje largoY con su velocidad (`direction_y` y `derive_from_velocity`), siguiendo la [referencia de partículas de Mojang](https://mojang.github.io/bedrock-samples/Particles.html). La inclinación responde a caída y viento, sin una rotación horizontal fija. No cambia el presupuesto de partículas ni sus colisiones. La ceniza ya grabada en el video permanece como parte de esas imágenes.

La exploración comprueba el contacto de los pies y el cuerpo con agua cada2ticks, con un máximo de15 lecturas por sondeo. No mira el siguiente paso ni el agua que queda debajo de un jugador que aún cae por el aire. Estar en la orilla o sobre un puente no teletransporta. Solo al entrar en el agua devuelve al último suelo seco y frena el movimiento. Se aplica únicamente a visitantes de El Pasado fuera de película, llegada y muerte; no modifica bloques.

Instalado en el mundo normal con respaldo y verificación de archivos; ver ESTADO.md. La revisión visual y la medición en celular siguen pendientes.

## Glitch y aparición en el mismo lugar (0.8.5)

La película dura28,9s más su carga previa: a27,5s comienza un glitch de0,45s con dos destellos del mundo intacto; a28s aparece el jugador real y a28,9s recupera el control. Las dos versiones conservan X/Z, orientación, encuadre y FOV durante el glitch; solo cambia el decorado a la altura de su copia. No vuelve a la entrada de la ciudad para repetir las otras tomas.

Aparece en281,5/64/-785,5, sobre baldosas de pizarra profunda, dentro del último plano. Se verificó una ruta seca de66 nodos hasta la guía y la ausencia de obstáculos entre cámara y cuerpo. El acercamiento final encuadra al jugador antes de devolver su cámara normal, conservando ese punto de aparición. El audio se recorta y desvanece para esta duración. Reconectar no borra las etapas anteriores ni reinicia inventario, saldo o temporada.

La tormenta pasa de104 a256 trazos lejanos por ráfaga y de20 a64 cercanos. Su semiancho pasa de6 a9 bloques y de2,8 a4 respectivamente, conservando caída inclinada, vidas cortas y colisión. Cuatro zonas compartidas limitan la tormenta a6.912 partículas vivas en el cálculo conservador; es un límite de emisión, no una medición deFPS en celular.
