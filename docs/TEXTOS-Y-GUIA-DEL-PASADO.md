# Textos, letrero y camino de El Pasado

Estado: candidato conjunto 0.8.13; todavía no instalado. El mundo abierto y sus
datos no se han tocado. Incorporado sobre el encuentro del puente de 5af17ca.

- Lobby: corrige la codificación de acentos y códigos de color. La indicación
  dice «Agáchate» y el panel «Todavía no hay regalos disponibles».
- Llegada: el letrero WARLAND 3 / BETA usa letras de Minecraft y sombra sencilla;
  deja de mostrar la imagen HD con relieve. Conserva el reloj y el disparador.
- Guía: luz blanca móvil cada 40 ticks. Recorre hasta doce segmentos consecutivos
  del camino seco, incluyendo curvas y escalones, con núcleo y estela; quince
  partículas privadas por pulso, de 1,95 s. El cálculo de movimiento funciona
  por fotograma del cliente, sin emitir desde el servidor en cada fotograma.
- La ruta termina en la aproximación al puente mientras falta el encuentro.
  Después continúa hacia la salida. En tramos repetidos elige el avance hacia
  la salida, evitando volver al Coloso. El intacto y la película no muestran guía.
- Iluminación clásica: pequeños focos invisibles de nivel 8 junto al tramo que
  recorre el jugador. Se colocan solo en aire, se comparten entre visitantes y
  se retiran al alejarse/salir. La propiedad de los focos permite recuperar la
  limpieza después de reinicio o descarga de chunks. Nunca sustituyen agua,
  cofres ni bloques colocados posteriormente por un administrador.
- Terreno: `prepare_past_path_darkness.py` recibe únicamente un ZIP cerrado;
  apaga fuentes antiguas dentro de las ruinas, conserva las copias intactas,
  registros de contenedores y todos los registros ajenos al terreno modificado.
  Apaga fogatas/velas conservando sus estados restantes y enfría lava/magma.
  No altera el reloj global ni abre una DB de Minecraft.

La preparación sobre `ruins-r5/terrain-after.zip` cambia 711 bloques en 289
subchunks. Conserva 16.330 registros exactamente y las 167 celdas del recorrido
siguen secas y transitables. Se combina esta delta después de los derrumbes;
no debe instalarse directamente sobre una base diferente ni repetirla.

Verificación: 84 pruebas Python/Node y catálogo 31 módulos/1.447 archivos.
Se comprueban interpolación a 20/30/60/120 FPS, giros/escalones, cadencia,
multijugador, limpieza tras reinicio y preservación de bloques. Estos son
ensayos de lógica, no una medición de FPS móvil ni revisión visual del cliente.
El ensayo nativo completo incluye ocho comprobaciones nuevas de la API de
partículas y de iluminación sobre bloques reales; su resultado se registra
con el candidato integrado antes de instalar.

## Cajero de Warcoins

Colocar: `/summon warland:cajero ~ ~ ~`

Abrir uno cercano (hasta 6 bloques): `/warland:cajero`

Existe además huevo de aparición en creativo y colocación automática del
cajero en el lobby. `warland:cajero_control` es un objeto interno de menú,
no el objeto para instalar un cajero.

## Entrega

Se distribuye un solo WARLAND.mcaddon con un BP y un RP, conservando sus UUID.
La instalación pendiente corresponde al mundo normal WARLAND 3 BETA y Shared.
El servidor 19152 conserva la excepción 0.7.8: no se reinicia ni se afirma
paridad. No controlar Minecraft mientras el usuario juega. La instalación
requiere su cierre y un respaldo comprobado; una sola instalación coordinada
con el chat que prepara el encuentro del puente.

Referencias técnicas de Molang: [movimiento paramétrico de partículas](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/particlecomponents/minecraftparticle_motion_parametric?view=minecraft-bedrock-stable).
