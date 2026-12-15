# 0.1.87 · Balance de armaduras, puños y ataques de los colosos

El usuario eligió bonos de cuatro piezas e intensidad alta para los cuatro ataques nuevos. Las cifras de las tablas son **corazones perdidos por un impacto**. Se midió la diferencia de salud en Bedrock Dedicated Server 1.26.70.3 con jugadores simulados en supervivencia, sin regeneración y sobre terreno plano. Los registros del servidor expresan el daño en HP (2 HP = 1 corazón). [Ensayo 0.1.86](../../evidencias/0.1.87/balance_086.log) · [Ensayo 0.1.87](../../evidencias/0.1.87/balance.log).

## Armaduras y PvP

Casco 5, peto 10, pantalones 8 y botas 5 en ambas ramas, dos puntos más por pieza. Bedrock devuelve 28 al consultar el conjunto y 20 para la netherita. Para comprobar el efecto real, un segundo jugador golpeó con una espada de netherita: la pérdida fue de **0,90 corazones** con las nuevas piezas, **1,71** con las anteriores y **1,22** con netherita. Se equiparon las piezas mediante las ranuras nativas y se leyó la salud tras cada golpe. [Protección del componente wearable](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_wearable) · [Atributos de equipamiento](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entityequippablecomponent?view=minecraft-bedrock-stable).

| Armadura del defensor | Puño Geoda 0.1.86 | Puño Geoda 0.1.87 | Remate principal 0.1.87 |
|---|---:|---:|---:|
| Sin armadura | 3 | 3 | 3,50 |
| Netherita | 3 | 0,62 | 0,73 |
| Geoda o Quitina | 3 | 0,60 | 0,70 |
| Quitina con Protección IV en las cuatro piezas | 3 | 0,22 | 0,25 |

La versión anterior sobrescribía el daño ya mitigado. El nuevo cálculo aplica el bono de mano vacía sobre la parte del golpe que pasó las defensas. El cono del remate también admite mitigación de armadura en los objetivos secundarios. Conserva la recarga de seis segundos.

- **Geoda completa.** Conserva su resistencia al empuje horizontal de golpes y proyectiles. En la prueba sobre suelo plano, siete ticks después del mismo golpe de espada, el desplazamiento fue de 0,20 bloques con Geoda, 0,87 con netherita y 1,45 con Quitina. Es una medición en esa situación.
- **Quitina completa.** Reduce un 35 % el daño residual por arder, contacto con fuego y hogueras, incluidas las de almas. Una quemadura de prueba quitó 1,30 corazones con Quitina y 2 con Geoda. El contacto directo con lava sigue la regla nativa y quitó 0,40 corazones con ambos sets ante la misma aplicación de 4 HP.

## Impactos limpios de los jefes

| Ataque | Netherita 0.1.86 | Netherita 0.1.87 | Equipo de coloso 0.1.87 | Quitina con Protección IV | Sin armadura 0.1.87 |
|---|---:|---:|---:|---:|---:|
| Latigazo | 0,74 | 3,86 | 3,15 | 1,13 | 7 |
| Emboscada | 0,90 | 3,93 | 3,24 | 1,17 | 8 |
| Desplome | 1,22 | 4,00 | 3,33 | 1,20 | 9 |
| Mortero, por esquirla | 0,60 | 3,76 | 3,01 | 1,08 | 5,5 |

El daño se resuelve una sola vez por impacto mediante el contacto de Bedrock. Elegí máximos individuales de 14, 16, 18 y 11 HP para que un jugador con los diez corazones completos sobreviva a un impacto aislado incluso sin armadura. Con Quitina y el escudo orientado al jefe, el latigazo quitó 1,05 corazones y la esquirla 1,03. En el ensayo de los cuatro movimientos, el jugador que salió de la zona perdió 0 HP. [Registro de ataques y esquivas](../../evidencias/0.1.87/habilidades.log).

## Una pasada en cliente

| Participantes | Acción | Resultado esperado | Cliente 0.1.87 |
|---|---|---|---|
| Uno | En supervivencia, usar un conjunto completo sin encantamientos y ensayar los cuatro ataques en Desarrollo → Colosos → visita corta. Recuperar salud entre ataques. | Un impacto limpio quita entre tres y cuatro corazones. Salir del aviso permite esquivarlo. | No probado |
| Dos, cuando estén disponibles | Geoda a mano vacía contra Quitina completa, en una zona con PvP permitido. Dos golpes normales y un remate con pausa entre golpes. | En total se pierden unos 1,90 corazones. Protección IV los reduce. | No probado |
| Uno | Comparar una quemadura tras salir del fuego con Quitina completa y con una pieza retirada. | El conjunto completo reduce el daño de los ticks de quemadura. | No probado |

Pasaron 738 pruebas del addon y 14 del instalador. [Versión instalada](../../evidencias/0.1.87/despliegue.txt).
