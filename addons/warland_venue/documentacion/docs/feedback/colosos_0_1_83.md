# 0.1.83 · Ataques de los colosos

Los dos modelos, los cuatro clips y los colores provienen del [estudio aprobado](../../previews/colosos_errantes/ataques_r02/README.md). Los flancos de la geoda comparten el mismo desplome reflejado. Para dirigir la emboscada al jugador, el servidor ajusta la distancia que recorre el cuerpo y conserva la flexión de cada segmento. Al concluir recupera su rumbo. Una salida que invade una exclusión o carece de terreno transitable impide iniciar esa emboscada.

| Ataque | Aviso y zona | Daño base sin armadura |
|---|---|---|
| Desplome sísmico lateral | Levanta las patas, cae sobre el flanco ocupado y levanta humo de roca. Rectángulo de 4 × 6. | 9 HP, empuje y Lentitud II durante 2 s |
| Mortero de geoda | Carga dorsal y cuatro esquirlas verdes. Cada marca de radio 2 avisa antes de la caída. | 5 HP por impacto |
| Latigazo espiral | Ámbar desde la cabeza hasta la cola antes de barrer en un radio de 5,5. Cada jugador recibe como máximo un golpe por giro. | 6 HP, empuje y Ceguera I durante 1,5 s |
| Emboscada de arena | Marca fija de radio 3 bajo el atacante, erupción a los 1,5 s y columna de granos. | 7 HP y lanzamiento vertical |

En combate normal, la geoda escoge el costado más ocupado. Su mortero vuelve a estar disponible entre los 18 y 22 s y busca objetivos alejados o quietos a retaguardia. El ciempiés prepara emboscada por cada 20 % de vida perdido o tras tres impactos de proyectil en cinco segundos con el cuerpo libre de atacantes cercanos. Marca al atacante próximo que participó en el combate, hasta 18 bloques.

La mordida y la pisada anteriores conservan sus 12 HP. Hay un mínimo de 7 s entre comienzos de ataques ofensivos. El mineral pendiente se entrega mediante la sacudida. En el latigazo y el mortero el escudo reduce a la mitad el daño directo al estar equipado, disponible, con el jugador agachado y orientado hacia la criatura. Falta comprobar esa lectura con escudo en móvil.

## Resultado comunicado por el jugador

**Pasa [ind]** la activación de los ataques de la geoda. El jugador observó que el ciempiés omitió el latigazo durante la prueba individual, tal como exige el disparador natural. El giro mediante el menú, la activación natural [multi] y los detalles de impacto de la tabla quedan pendientes de confirmación en cliente. Dispositivo sin indicar.

## Una pasada individual

En Desarrollo → Colosos errantes, inicia la visita de **1 min** de cada especie, en una explanada y en supervivencia. El menú del recorrido activo ofrece **Ensayar ataque · visita corta**. Acércate a 18 bloques o menos. El ensayo conserva los avisos, el daño y la pausa entre ataques. Para la emboscada resulta fácil ver el trayecto a 8–12 bloques.

| Caso | Qué observar | Resultado del jugador |
|---|---|---|
| Geoda, desplome | Desde un costado, ver las patas subir y el humo salir del mismo lado que cae. Cruzar al flanco contrario durante el aviso evita el golpe. | No probado |
| Geoda, mortero | Desde atrás, seguir cuatro esquirlas y apartarse de los círculos antes del impacto. | No probado |
| Ciempiés, latigazo | Ensayarlo en solitario, comprobar el giro y la ceguera cerca de la cola. El disparador natural pide dos jugadores en los flancos o la retaguardia durante más de tres segundos. | No probado |
| Ciempiés, emboscada | Esperar la marca y moverse. Las mandíbulas y el chorro de arena deben salir en el lugar marcado. | No probado |

Anotar el dispositivo, los textos exactos de cualquier aviso y qué había alrededor. La regla de PvP con dos jugadores tiene su propia prueba pendiente.

## Evidencia técnica

En Bedrock Dedicated Server 1.26.70.3, dos jugadores simulados activaron los cuatro ataques por sus condiciones normales. Un jugador recibió 9, 5, 6 y 7 HP en desplome, mortero, latigazo y emboscada, respectivamente. El jugador fuera del impacto conservó sus 20 HP en los cuatro casos. La posición horizontal de las mandíbulas coincidió con la marca de arena en el contacto. [Registro de combate](../../evidencias/0.1.83/habilidades.log).

La mordida y la pisada dejaron a un jugador sin armadura con 8 de 20 HP y a otro con armadura de hierro con 12,32 de 20 HP. Ambos recorridos entregaron sus diez lotes durante la sacudida. Un reinicio con una entrega pendiente conservó la entidad y pagó el lote una vez. [Impactos anteriores](../../evidencias/0.1.83/impactos.log) · [Recorridos y reinicio](../../evidencias/0.1.83/bds_colosos.log).

Pasaron 721 pruebas del addon y 14 del instalador. El cotejo de las curvas compara las pistas exportadas con los fotogramas del estudio R1. El humo, los sonidos y la arena en un cliente humano, incluido el rendimiento en móvil, quedan por observar. [Despliegue](../../evidencias/0.1.83/despliegue.txt).
