# Notas del bestiario · 0.1.142

Se entra desde **Agenda → Colosos errantes → Bestiario**. La ilustración y la pista de hábitat se ven desde la primera visita, junto con la descripción y el nombre del botín. A la derecha queda una nota por descubrir. Al observar el gesto correspondiente, se añade el dibujo del material y una pista de fabricación. El progreso se guarda por jugador y por especie en propiedades dinámicas. [Comparación de estudio del crustáceo](../../previews/bestiario/revision_02/pinza_antes_y_despues.png).

| Especie | Gesto que puede presenciarse | Pista que se añade |
|---|---|---|
| Coloso de Geoda | Empieza a petrificarse al final del recorrido | Mezclar su fragmento con amatista |
| Ciempiés Astral | Se retira bajo la arena | Mezclar el fragmento con polvo de blaze |
| Crustáceo costero | Su pinza queda anclada a la roca durante la entrada o en un enganche posterior | Una Pinza de muda y dos hilos para fabricar el gancho |
| Búho Áureo del Páramo | Abre las alas y se eleva durante el despegue | Las plumas son un ingrediente del Paño del Céfiro |

Solo se consulta a jugadores de la dimensión del encuentro, hasta 40 bloques del gesto y durante su ventana visible. El servidor comprueba dirección y obstáculos entre la vista y el punto de interés, como máximo una vez cada seis ticks. Para la entrada del crustáceo utiliza el encuadre que Venue envió a cada espectador de su cámara costera. Es una aproximación de visibilidad del servidor. La nota es una recompensa de lectura y se guarda independientemente del inventario.

| Prueba breve en Bedrock | Resultado |
|---|---|
| Revisa la ficha del crustáceo, observa un enganche y abre otra vez la página. Debe aparecer «[Bestiario] Nueva nota · Crustáceo costero», el dibujo y la pista de los dos hilos. | No probado |
| Reconecta y consulta esa ficha. Ver otro enganche mantiene la misma nota. | No probado |
| Cuando haya dos jugadores, uno observa y el otro permanece detrás de roca, fuera de la cinemática. Compara las fichas. | No probado |

Pasaron 877 pruebas automáticas, incluidas observación personal, encuadre de la cámara de entrada, jugador de espaldas, pared interpuesta y un solo aviso. Faltan la lectura, la visibilidad efectiva y la reconexión en cliente.
