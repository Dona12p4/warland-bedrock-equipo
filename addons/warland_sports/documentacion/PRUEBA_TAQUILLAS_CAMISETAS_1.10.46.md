# Taquillas y camisetas · prueba de la 1.10.46

El usuario aprobó esta revisión tras probar el último ajuste visual. Esta es la descarga oficial. El servidor de pruebas usa la [candidata 1.10.50](warland_sports_manual.md#dash-en-práctica-y-partidos). [Descargar Warland Sports 1.10.46](../warlandMcaddon/warland_sports_1.10.46.mcaddon)

El usuario aprobó el aspecto de las camisetas. La captura móvil confirmó que las puertas vecinas siguen visibles al abrir una. En la versión aprobada, el marco metálico baja desde la repisa hasta el suelo. El frontal inferior rodea el cofre de Ender y deja visibles su tapa y el cierre dorado. La imagen es una reconstrucción del modelo. [Vista de la hilera](Sport_models_inspiration/gabinetes_1.10.46/taquilla_abierta.png)

## Prueba individual

Para revisar el último ajuste en móvil, recorre la hilera con las seis puertas cerradas y mira su borde inferior desde un ángulo. Abre una puerta y vuelve a cerrarla. La placa dorada debe verse solo en la taquilla abierta.

1. Toca una puerta del centro con la mano vacía. Comprueba que ves la repisa sobre el cofre y que las cinco puertas vecinas siguen dibujadas. Toca el frente metálico inferior y guarda un objeto reconocible en tu Ender. Mira el borde entre la repisa y el cofre de frente y desde un costado.
2. Deja abierta esa taquilla y abre la contigua. Toca la repisa de la primera para cerrarla. La segunda debe seguir abierta. Recupera tu objeto desde su cofre y ciérrala. Repite en la hilera de enfrente.
3. En el estadio, deja libre la ranura del pecho. Abre el menú deportivo, elige fútbol o Ultimate, entra en «Práctica y controles» y elige el «Equipo global de práctica». Prueba Rojo y Azul en tercera persona. Comprueba el frente, la espalda y las mangas al caminar. «Quitar equipo global» retira la camiseta de práctica.
4. Dentro de tu estadio o cancha, la camiseta usa el color de tu partido cuando estás inscrito. Si juegas a ambos deportes en la misma cancha, seleccionar el disco da prioridad a Ultimate. Al salir de la zona deportiva recuperas la ranura del pecho. En una sesión mundial de Ultimate el uniforme también acompaña a sus participantes fuera del estadio. Una pechera personal equipada tiene prioridad.
5. Comprueba en el dispositivo que usas si la taquilla responde al primer toque, si la tapa abre y si el color de la camiseta se ve bien con tu skin. La perspectiva de otro jugador se puede revisar en una ronda posterior.

## Verificaciones de la 1.10.46

Pasaron las 37 suites del paquete. En una copia de ensayo de Bedrock con las 24 bases instaladas, un jugador simulado abrió y cerró puertas adyacentes con la mano vacía. Se probaron los 24 gabinetes de dos vestidores, con 64 gestos y 880 celdas cotejadas por gesto. En cada gesto cambiaron solo los dos bloques de la taquilla tocada. El recinto y sus registros recuperaron el estado inicial. Se verificó la compatibilidad con puertas guardadas abiertas por la candidata anterior.

El cofre de Ender nativo emitió la señal de apertura bajo la repisa en ambas orientaciones. El control con aire también la emitió y el control con piedra quedó en cero. En otra prueba, dos jugadores simulados conservaron sus objetos personales después de abrir y cerrar una taquilla. Con la nueva base, un jugador simulado apuntó al frontal inferior y abrió el cofre nativo en las dos orientaciones. En el ensayo de actualización se conservaron una puerta ya abierta y un suelo modificado. En el servidor de pruebas se verificaron las 24 bases orientadas hacia el pasillo. El usuario dio por bueno el acabado general en móvil y señaló un parpadeo al pie de algunas puertas cerradas. La candidata incorpora una regla de ocultación del frontal y del marco inferior bajo una puerta cerrada. El usuario confirmó que la revisión final funciona correctamente.

El jugador simulado llevó la camiseta del color correspondiente en práctica, fútbol y Ultimate por cancha. Se comprobaron el cambio de equipo, la pechera personal, la admisión al campo y la liberación de la ranura. En una prueba de muerte y reaparición conservó una camiseta equipada, con cero copias en el inventario y en el suelo. El usuario aprobó las camisetas en su prueba individual. La interfaz del inventario personal y el acabado de la taquilla abierta se pueden comprobar en el cliente.

La copia de ensayo del mundo pasó la migración, el reinicio y la repetición. En el servidor habitual se respaldó el mundo y se comprobó la retirada de los dos cofres del fondo y el estado de las 24 puertas. Ambos packs declaran 1.10.46. El pack de recursos tiene un identificador nuevo para que el cliente solicite esta revisión. Se conserva el identificador del pack de comportamiento que usa el mundo para los datos del addon.

SHA-256 del paquete oficial: `d77bd24e11b519efbe95eda09b6bacd673107a965b93f4645b62b52273c1c0c3`.

## Migración de los gabinetes iniciales

Este guion corresponde a la primera revisión de la 1.10.46, cuando el cofre todavía estaba al fondo. Las casillas conservan el estado de esa ronda.

El editor, con la etiqueta `warland_field_editor`, se coloca encima del bloque central de la cancha y ejecuta `/function warland_sports/vestidor_norte` o `/function warland_sports/vestidor_sur`. Si ya existe un registro, manda su lado guardado: elegir el contrario no construye otra sala. No hace falta ejecutar de nuevo la creación de cancha ni estadio.

La función actualiza solo parejas de paneles antiguos reconocidos. Una columna con una mitad quitada, sustituida o reorientada se conserva entera. No se rellena el hueco. Un panel antiguo idéntico colocado por el jugador exactamente en la posición histórica es indistinguible del original; por eso la actualización es explícita y restringida a un vestidor registrado.

Si se interrumpe: cargar la sala y repetir la misma función. Se conservan las mitades terminadas y se completa la antigua reconocible. Un error no requiere demoler ni restaurar el vestidor.

Para registrar una repetición de la prueba, anota la versión de Minecraft y del addon, el dispositivo y las vistas desde la entrada y el pasillo.

| Prueba | PC | Móvil | Observación |
|---|---|---|---|
| Sala existente norte: una puerta alta por columna, unión sin línea horizontal y un único tirador. | [ ] | [ ] | |
| Sala existente sur: mismo resultado, ambos frentes hacia el pasillo. X −4 mira al este; X +4 al oeste. | [ ] | [ ] | |
| Vista lateral: costados, trasera, base y tapa lisos; no muestran puertas ni tiradores. | [ ] | [ ] | |
| Repetir actualización: `0 paneles actualizados`, no reconstruye banco, cofre, rótulo ni sala. | [ ] | [ ] | |
| Guardar y volver: persisten ambas mitades y las caras. | [ ] | [ ] | |
| Abrir cofre de Ender con objetos personales y conservar su contenido, rótulo y banco. | [ ] | [ ] | |
| Recorrer pasillos y entrar a cancha: misma admisión, inventario y protección que 1.10.45. | [ ] | [ ] | |
| Sala nueva norte/sur en mundo de ensayo: instala directamente puertas continuas. | [ ] | [ ] | |

En **copia de ensayo**, el operador puede cambiar una mitad por piedra o aire y repetir: se conserva toda esa columna; las otras se actualizan. No romper piezas en el mundo habitual para hacer esta prueba.

Las imágenes [vestidor norte](Sport_models_inspiration/gabinetes_1.10.46/interior_north.png) y [vestidor sur](Sport_models_inspiration/gabinetes_1.10.46/interior_south.png) son vistas generadas desde posiciones y estados leídos en BDS y las texturas de la candidata. No demuestran iluminación ni UV del cliente. El [detalle de la puerta](Sport_models_inspiration/gabinetes_1.10.46/puerta.png) muestra el atlas frontal completo de 16 × 32 píxeles, ampliado sin suavizado.
