# Encuentro del Coloso en el puente

Estado: instalado 0.8.13 en WARLAND 3 BETA y Shared, con respaldo cerrado,
1362 archivos exactos y progreso conservado. El servidor19152 ya estaba detenido
con pausa registrada; no se modificó su estado ni sus archivos0.7.8.

## Secuencia

1. El último plano intacto termina sobre la cueva (353.5/72/-742), orientado hacia
   la salida. El glitch conserva exactamente encuadre y objetivo entre ambas
   épocas; a los 28 segundos se corta al interior y se libera el control a 28.9.
2. El jugador aparece en 353.5/63/-741.5. Una guía blanca recorre el camino seco
   cada 40 ticks, con curvas y escalones. Antes del encuentro llega a la
   aproximación 297/63/-772 y la salida permanece apagada.
3. Un actor compartido en 298.5/64/-782.5, mirando hacia la entrada, mueve la
   cabeza lentamente. Para activar la escena hay que tenerlo a la vista durante
   30 ticks, a menos de 23 bloques y sin paredes delante. Mirar hacia otro lado
   reinicia la espera; acercarse por sí solo no toma la cámara.
4. Se reproduce la toma aprobada de 18.93 segundos con mano, esfera y
   desaparición. Se trasladan cámara e iluminación junto con el actor, sin
   cambiar sus poses. Al terminar se restauran posición, orientación y controles
   de cada espectador; se habilita la guía de salida y el trayecto al lobby.

La marca de encuentro es individual y persistente. Cancelación, muerte o
salida no desbloquean la puerta. Los compañeros cercanos que ya ven al actor
pueden compartir la toma; salir uno no corta a los otros. Un jugador que ya
terminó no vuelve a perder el control. El actor es compartido: puede reaparecer
para visitantes nuevos, sin repetir la escena de quienes ya la completaron.
La vista administrativa «Ver el Coloso» conserva la toma corta independiente.

## Ruinas y luz

Se prepararon derrumbes de techos, paredes y cuerpos altos, con especial atención
a 253/-808, 309/-757, 321/-743 y al antiguo portal 258/-727. La delta retira 8043
bloques y coloca 215 escombros apoyados; elimina fragmentos suspendidos que
quedaban unidos a las partes recién derrumbadas. Se comprueban 167 celdas de
recorrido seco. La geometría de la cueva y sus contenedores se conservan; allí
solo se apagan fuentes luminosas anteriores por la petición coordinada de luz.

La corrección conjunta apaga 711 fuentes/bloques luminosos antiguos en las
ruinas, incluyendo los focos fijos del Coloso. La iluminación del camino es
local, temporal y de nivel 8; la palma conserva su iluminación cinematográfica.
Las copias intactas no reciben luces del recorrido ni cambios de terreno. La
luz móvil usa una textura blanca comprobada con transparencia, no el halo
morado. Los textos y letrero del lobby se integran en el mismo complemento.

## Comprobaciones y entrega

El paquete contiene un BP y un RP, mismas UUID, 1362 archivos. SHA256:
`3523daaa38e7a9cd790aca4637a35b4c6de5bf2d49d8cebf3462188e37653e76`.
La actuación aprobada, entidad, geometría y render del Coloso son idénticos a
0.8.12; solo el ciclo de espera cambia para mirar alrededor.

Pasaron 84 pruebas completas más 3 focalizadas de la guía blanca (85 casos
distintos), y el catálogo inventaría 1447 archivos de 31 módulos fuente.
La regresión BDS final verifica 204 registros y 559 comprobaciones, cero errores
y cierre correcto. El recorrido nativo final verifica otros 204 registros y 87 comprobaciones,
incluidos multijugador, desconexión, cueva, puente y salida. No hay revisión visual del cliente ni medición Android en esta
ronda, por la instrucción de dejar al usuario jugar.

El ensayo descubrió un fallo anterior: un intervalo iniciado en un tick impar
no podía guardar el suelo seco usando módulo 40. Se sustituyó por plazos por
jugador y se probó la persistencia en esa fase. Esto conserva la recuperación
al contactar con agua y la excepción de creativo administrativo.

Artefactos privados en `outputs/past-bridge-0813-candidate/` de la raíz WARLAND:
completo, delta combinada de 360 subchunks, verificaciones y plano de bloques.
El plano es una proyección geométrica del terreno, no una captura de Minecraft.
`exports/WARLAND.mcaddon` ya corresponde a la versión instalada 0.8.13.

Al instalar: comprobar mundo cerrado, respaldo completo y estado vigente;
rebasar la delta por celdas y detenerse ante un conflicto real. Usar únicamente
la actualización de packs más terreno del Pasado; nunca repetir el reinicio de
jugadores ni copiar la DB del laboratorio sobre la partida. No detener 19152 ni
declarar paridad con él. La publicación/integración en main es independiente.

## Instalación comprobada

Informes en `outputs/past-bridge-0813-install/`. Se rebasaron once subchunks
para conservar cambios recientes. La revisión encontró una pared de barreras
nueva que cerraba la salida; el usuario autorizó retirar una sola celda,
351/65/-751, respaldada aparte. No cambió el paquete ni la ruta; las otras
barreras se conservaron. El recorrido final de 167 celdas pasó la revisión.
Los 41305 registros coinciden con los datos anteriores más la delta autorizada:
40945 registros ajenos exactamente iguales, incluyendo progreso de jugadores.
La auditoría de datos no sustituye una revisión visual en el cliente.
