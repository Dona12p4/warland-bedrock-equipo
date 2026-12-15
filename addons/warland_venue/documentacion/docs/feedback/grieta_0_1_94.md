# Altar, secretos y portal de suelo · 0.1.94

El jugador comunicó una mejora clara de la sala en 0.1.93. Para 0.1.94 pidió corregir el escalón desigual del altar, ocultar mejor los dos cofres, conservar la textura turquesa y hacer que la fisura se percibiera como un portal.

El altar asciende medio bloque por nivel, con las incrustaciones a ras de su superficie. Dos esquirlas de distinto tamaño giran junto a la gema. El destello y el sonido de amatista proceden del núcleo. El fondo de la grieta exterior lleva una corriente violeta animada de 16 fotogramas. Sobre ella ascienden motas cortas. El zumbido cerca de la fisura y el sonido al cruzar tienen funciones distintas.

Las ruinas de sendero de Minecraft dejan ver solo una pequeña parte de la estructura enterrada. En Creeper Woods, explorar una bifurcación conduce a un mecanismo que abre la cripta. Las dos cámaras de Venue emplean pistas materiales: una se abre por interacción y la otra se encuentra leyendo la construcción. Sus cofres de ensayo siguen vacíos. [Ruinas de sendero, Mojang](https://www.minecraft.net/en-us/article/trail-ruins) · [Creepy Crypt](https://www.windowscentral.com/how-find-every-secret-level-minecraft-dungeons) · [Animación de texturas en Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/documents/createanimatedblocktexture?view=minecraft-bedrock-stable).

## Una visita de prueba

Un operador, PC o móvil. Desde una pradera, abre `/warland_venue:desarrollo` → **Grietas del Vacío → Abrir grieta cerca de mí**.

| Paso | Qué observar | Resultado |
|---|---|---|
| Acércate desde un lateral, detente en la orilla y entra. | Se distingue movimiento bajo el borde. El sonido permite localizar la entrada y cambia al cruzar. | No probado |
| Rodea el altar y sube desde dos lados. | Los desniveles siguen el mismo orden. La silueta de la gema se distingue con los destellos activos. | No probado |
| Explora ambas alas antes de consultar la solución. | Anota qué detalle te hizo desviarte y si pudiste entrar y salir. Al tocar cada cofre se espera «[Grieta] Cofre de exploración vacío en esta prueba.». | No probado |

## Revisión de la grabación del jugador

[Grabación «grieta test.mp4»](<../../evidencias/grieta test.mp4>), 3 min 19 s. El menú muestra Venue 0.1.94. Partida individual en Creativo, con interfaz de PC. La tabla anterior recoge el guion inicial.

| Tramo | Resultado observado en esta partida |
|---|---|
| 0:23–1:04 · búsqueda | Rechazo conservador en varios intentos. Mensaje «Sin parcela despejada. Prueba desde una pradera amplia, lejos de construcciones.». La búsqueda finalmente anuncia la apertura en 67, 93, 365. El aviso agrupa varios filtros, por lo que la causa concreta de cada rechazo queda por confirmar. |
| 1:06–1:18 · portal | Se distinguen el fondo violeta y las motas desde la orilla. Al cambiar la altura del césped queda expuesta una cara vertical del borde. Se cruza a la galería; el fondo de la sala tarda una fracción de segundo en dibujarse. Claridad del zumbido y de la transición sonora pendiente de confirmación del jugador. |
| 1:32–2:18 · secretos | El botón del ala oeste entra en cuadro. Se baja por el pozo este, se ve su cofre a 1:54 y se vuelve a subir. A 2:14–2:15 se atraviesa el paso oeste y se ve el otro cofre. El recorrido a ambos se observa; el aviso al interactuar con cada cofre queda por confirmar. |
| 2:28–2:44 · altar | Se distinguen el perfil facetado de la gema, las esquirlas y los niveles regulares del pedestal. |
| 3:13–3:17 · derrota | El indicador llega a 12/500 con 19 s restantes. Se ven «[Grieta] El núcleo colapsó. Regreso a la superficie.» y «[Grieta] La grieta se ha cerrado.». El jugador reaparece en la pradera. |

<details><summary>Solución para quien repita la prueba técnica</summary>

En la capilla oeste, pulsa el botón entre el musgo y la madera. Bajo la galería se abre la junta de piedra agrietada. El paso queda abierto durante esa visita. En el lado este, la pista de amatista junto al tramo exterior de escaleras señala un pozo lateral. Baja por la escalera de mano, gira abajo y regresa por el mismo acceso.

</details>

[Registro del servidor Bedrock](../../evidencias/0.1.94/grieta_bds.log).
