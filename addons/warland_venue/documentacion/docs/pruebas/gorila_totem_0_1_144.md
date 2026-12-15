# Gorila y Tótem del Rugido Primordial · 0.1.144

Estado **Por validar** [ind] [multi] [PC] [móvil].

El usuario aprobó el gorila R2 con lianas y el tótem R1. Esta entrega incorpora ambos al juego. El gorila comparte las protecciones, el registro de encuentro y la programación de los colosos. La invocación manual tiene acceso desde Desarrollo y mediante `/warland_venue:spawn_gorilla`. Para una prueba corta se puede usar `/scriptevent warland:spawn_gorilla short`. La aparición programada busca selva.

## Combate y recompensa

| Ataque | Aviso y contacto | Daño base máximo |
|---|---|---|
| Manotazo | Preparación de hombro, impacto a los 0,90 s, alcance de 3 bloques | 14 HP |
| Carga | Fija el rumbo, recorre hasta 4 bloques y comprueba obstáculos durante el trayecto | 16 HP |
| Salto | Eleva ambos puños, contacto al aterrizar a los 1,70 s, radio de 3,5 bloques | 18 HP |

Los valores usan el mismo cálculo que latigazo, emboscada y desplome. Un objetivo puede recibir un impacto por ataque. La recarga compartida es de siete segundos desde el inicio del ataque. El escudo frontal amortigua el daño. Las mediciones históricas equivalentes estiman entre 3,83 y 3,96 corazones con netherita y Protección IV. La medida sobre jugadores frente al gorila queda pendiente.

Se eligió para el lote la recompensa única al reducir al gorila al 20 % de vida, siguiendo el encuentro costero. El tótem aparece como objeto del mundo y el diario conserva el pago.

## Tótem

Obtener una muestra con `/give @s warland_meteor:primordial_totem`. En mano principal se activa con Usar. En mano secundaria se activa al empezar a agacharse, con la mano principal disponible para combatir. La autorización de colocar un ítem en la mano secundaria corresponde a `minecraft:allow_off_hand`. El disparador de Agacharse se implementa por script. [Documentación oficial](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_allow_off_hand?view=minecraft-bedrock-stable).

El gesto dura 2,4 s y libera el rugido a los 15 ticks. Consume una recarga persistente de 18 s al comenzar. Cambiar de pieza, morir, cambiar de dimensión o desconectarse durante la preparación interrumpe la salida del rugido y conserva el plazo original.

Todos los jugadores cercanos son aliados, según la decisión del usuario. Reciben Fuerza I y Velocidad I durante cinco segundos, hasta seis bloques y con línea de visión. El cono frontal de ocho bloques y 60° aplica Lentitud IV cinco segundos y empuje a hostiles, incluyendo criaturas de oleadas. El filtro central conserva las protecciones regionales y se excluyen mascotas domesticadas. El desplazamiento real del empuje depende de las defensas y las colisiones de cada criatura.

Paso del Dosel compensa horizontalmente el frenado en telarañas, bayas dulces, lodo y nieve polvo mientras se lleva en la mano secundaria. Solo aplica impulso al desplazarse y conserva las colisiones. La sensación de velocidad normal y el comportamiento al hundirse en nieve polvo requieren prueba en cliente.

## Una pasada

Usar supervivencia, primero con equipo y luego en un espacio despejado. Invocar un solo encuentro y limpiarlo desde el mismo menú. Para observar ataques concretos, usar el ensayo de ataques del gorila en Desarrollo.

| Caso | Quién y orden | Esperado | Resultado |
|---|---|---|---|
| Invocación y movimiento | 1 jugador, primero | Se ve el cuerpo R2 completo, anda sobre el terreno y recupera reposo al detenerse | No probado |
| Tres ataques | 1 jugador, segundo | Manotazo, carga y salto completos. Cada uno avisa antes de golpear y permite esquivar | No probado |
| Recompensa y limpieza | 1 jugador | Un tótem al 20 % de vida. Seguir golpeando conserva un único pago. Limpieza concluye | No probado |
| Uso y recarga | 1 jugador, con muestra | Aviso «§a[Preparando Rugido de la Espesura]». Onda al contacto, seguida por «§a[Rugido: 18s]» y cuenta regresiva | No probado |
| Cambio de arma y reconexión | 1 jugador | Al cambiar durante el gesto aparece «§7[Rugido interrumpido · se conserva la recarga]». Reconectar conserva los segundos restantes | No probado |
| Mano secundaria | 1 jugador | Un toque de Agacharse activa el rugido. Mantenerlo pulsado conserva una única activación. Se ve la mano sujetando la talla en FP/TP | No probado |
| Hostiles y obstáculos | 1 jugador, zombie delante y detrás | Lentitud y empuje delante. La pared bloquea el efecto y un objetivo detrás queda fuera | No probado |
| Paso del Dosel | 1 jugador, recta de cada material | Comparar con y sin tótem. Movimiento normal y estable es el objetivo del lote | No probado |
| Apoyo y protección | 2 jugadores | Ambos reciben Fuerza I/Velocidad I y conservan su vida. Probar también santuario | No probado |

Registrar Pasa / Falla / Rechazo conservador / No probado, el dispositivo, los avisos exactos, equipo y lo que había cerca. Las pruebas automáticas y el servidor aislado son comprobaciones técnicas. La revisión visual y del movimiento corresponde a esta pasada.

## Evidencia técnica

Pasaron 890 pruebas automáticas, incluyendo reserva de recarga, interrupción, frente/espalda, mascotas, protecciones y criaturas de oleadas. El ensayo BDS estable usó un gólem real como blanco de los ataques. [Registro del servidor aislado](../../evidencias/0.1.144/gorila_bds.log).
