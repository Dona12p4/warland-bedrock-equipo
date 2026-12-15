# 0.1.107 · Cofres personales y resistencia del Heraldo

**Por validar en cliente [ind] [multi].** En «Grieta test» de la 0.1.106, los avisos de espacio y el mensaje de entrega en torno a 2:20 dejaban al jugador sin saber qué acababa de recoger. El jugador confirma que las criaturas de las oleadas ya muestran sus animaciones. [Fotogramas del vídeo](../../evidencias/0.1.107/grieta_test_0_1_106.jpg).

## Abrir y elegir

Los dos cofres ocultos y el del altar abren una ventana personal con iconos, cantidades y niveles de encantamiento. Cada pila es un botón. Puedes cerrar, volver, retirar una pila o pulsar «Recoger todo» si quedan varias. Si la selección no cabe, la ventana conserva su contenido y permite elegir otra pila. Al cerrar con objetos pendientes, podrás volver mientras la grieta siga abierta. En el altar cuentan los 30 segundos desde la victoria y se requieren al menos 25 PV de daño propio. Las tiradas reservadas por la versión anterior conservan sus objetos originales.

De Lootr se tomó la regla de que el mismo cofre físico tenga contenidos independientes para cada jugador. Venue presenta los objetos en una lista interactiva de Bedrock. [Lootr, descripción del autor](https://www.curseforge.com/minecraft/mc-mods/lootr).

| Cofre | Recompensa garantizada | Resto de la tirada |
|---|---|---|
| Provisiones | 8–16 flechas | 3–5 filetes cocinados (70 %) o una manzana de oro (30 %) |
| Materiales | 4–7 fragmentos de amatista o polvos de blaze, al 50 % cada uno | 2–4 lingotes de oro (60 %) o 1–3 esmeraldas (40 %) |
| Altar | 6–10 fragmentos de amatista o polvos de blaze y un libro vanilla de rango alto | Núcleo de reparación (75 %), 2–3 fragmentos de eco o rosas de Wither (85 %) y libro de Warland I (60 %). Son tres tiradas independientes. |

Los libros vanilla pueden llevar Protección IV, Irrompibilidad III, Filo IV–V, Poder IV–V o Botín III. Los libros de Warland ya tienen identidad y nivel. Su aplicación al equipo y la reparación en yunque quedan para el siguiente hito.

## Heraldo del Eclipse

La salud base sube de 200 a 400 PV. Para un grupo, la resistencia aumenta al coincidir defensores en Supervivencia o Aventura dentro de la cámara. El máximo se conserva durante el encuentro y tras reiniciar. Al llegar refuerzos, la resistencia se aplica a la salud restante. La purificación de 105 segundos sigue siendo otra forma de ganar.

| Defensores simultáneos desde el comienzo | Daño necesario para derrotarlo | PV que quita un crítico con espada de netherita y Filo V |
|---:|---:|---:|
| 1 | 400 | 22,50 |
| 2 | 560 | 16,07 |
| 3 | 720 | 12,50 |
| 4 o más | 880 | 10,23 |

La tercera columna se midió en BDS 1.26.70.3 con jugadores simulados. La segunda expresa la resistencia equivalente durante toda la pelea si el grupo ya estaba reunido al inicio. [Mediciones](../../evidencias/0.1.107/heraldo_bds.log).

Los tres ataques del Heraldo causaron 6 corazones a un defensor con netherita completa y 3,56 con Protección IV en las cuatro piezas. El ensayo también reprodujo la esquiva de cada ataque. [Daño al defensor en BDS](../../evidencias/0.1.107/golpes_a_defensores_bds.log).

## Una pasada en cliente

| Prueba | Qué observar | Resultado |
|---|---|---|
| [ind] Mochila llena, cofre oculto | Ver nombre, icono y cantidad de las dos pilas. Cerrar, hacer espacio, volver y recoger una. Al reabrir solo aparece la pendiente. | No probado |
| [ind] Duelo y victoria | En el ensayo del Heraldo, comparar los críticos con el vídeo anterior. Al ganar, abrir el cofre del altar y comprobar el nivel del libro antes de recogerlo. | No probado |
| [multi] Si coincide otro defensor | Abrir juntos el mismo cofre. Que uno retire su pila y el otro siga viendo la suya. Si ambos pelean, comprobar cómo se siente la duración del duelo. | No probado |

El ensayo del servidor simuló las respuestas de la ventana y usó inventarios reales del motor. Comprobó cobro parcial, mochila llena, tiradas personales, migración de reservas anteriores, recuperación por interrupción, victoria, retorno y restauración. Queda por observar el aspecto y manejo de la ventana en PC y móvil, además de la reapertura con la misma cuenta tras reconectar dentro del plazo. [Prueba de inventario](../../evidencias/0.1.107/botin_bds.log) · [Ciclo de la grieta](../../evidencias/0.1.107/ciclo_bds.log).

Pasaron las 791 pruebas automáticas. El paquete contiene 430 archivos y 215 JSON comprobados. [Registro de pruebas](../../evidencias/0.1.107/pruebas_node.log).
