# Colosos errantes · Impactos y patas de la geoda · 0.1.82

En «Colosos» de 3 min 47 s se aprecia un hueco entre el pecho y una pata delantera de la geoda hacia 3:06. El jugador da por buena la fluidez de la marcha. En pendientes, el ajuste del terreno desplazaba hasta la cadera para llegar a la altura del casco. Ahora la pata se extiende desde su unión con el torso y el casco conserva su grosor. En un corte profundo la pata llega hasta su alcance máximo. La apariencia de esta corrección está **por validar en cliente**. [Fotograma anterior al ajuste](../../evidencias/0.1.82/geoda_antes_03m06.jpg)

## Daño del ataque

El daño base elegido para este lote es 12 puntos, equivalentes a seis de los diez corazones de un jugador sin armadura ni efectos. La mordida alcanza a los jugadores en un radio de dos bloques de la cabeza al cerrar las mandíbulas. La pisada alcanza cinco bloques alrededor de la geoda al tocar tierra. Ambas comprueban la posición al impacto y aplican el daño una vez. Caminar junto al ciempiés y la sacudida que suelta el mineral conservan su empuje habitual.

El servidor de pruebas está configurado en Pacífico. En Bedrock dedicado 1.26.70.3, atribuir el daño al mob hacía que un jugador simulado sin equipo recibiese cero puntos en Pacífico y siete en Fácil. Se usa daño nativo de contacto después de consultar las protecciones del jugador con el coloso como origen. Por ello, el registro de daño del motor lo trata como contacto ambiental. La armadura sigue mitigando el golpe. [Comparación en cuatro dificultades](../../evidencias/0.1.82/comparacion_dano.txt)

## Pruebas

En una copia de prueba con jugadores simulados se invocaron ambas criaturas y se esperó al impacto de la animación real. Todos comenzaron con 20 puntos de vida. [Registro de Bedrock](../../evidencias/0.1.82/impactos.log)

| Jugador simulado | Vida después de la mordida | Vida después de la pisada |
|---|---:|---:|
| Supervivencia, sin armadura | 8 | 8 |
| Supervivencia, hierro completo | 12,32 | 12,32 |
| Supervivencia, a ocho bloques del impacto | 20 | 20 |
| Creativo, dentro del impacto | 20 | 20 |

Pasaron las 710 pruebas del addon y las 14 del instalador. El caso de geometría verifica los cuatro anclajes, el límite de extensión y la compensación de escala del casco. [Despliegue](../../evidencias/0.1.82/despliegue.txt)

| Pasada breve · una persona | Qué observar | Resultado en cliente |
|---|---|---|
| Geoda · invocación corta en ladera | Mira de costado la pata que baja. Desde vida completa, en supervivencia sin equipo ni efectos, recibe una pisada junto al flanco. Deben quedar cuatro corazones justo al impacto. | No probado |
| Ciempiés · invocación corta | Recupera los diez corazones. Quédate junto a la mandíbula hasta que se cierre. Deben quedar cuatro corazones. | No probado |

La siguiente revisión será una vista de estudio de un ataque que cubra un ángulo distinto, para que el usuario revise la animación antes de llevarla al juego. El PvP se probará más adelante.
