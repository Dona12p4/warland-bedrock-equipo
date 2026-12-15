# Heraldo R8 y criaturas de las oleadas · 0.1.103

El jugador aprobó la marcha R8. Esta entrega lleva sus seis clips a la cuarta oleada. El Heraldo, con 200 PV, se asoma por el muro norte, cambia de lado junto al pedestal y fija la dirección al preparar el ataque. El tajo y la estocada comprometen un objetivo. El barrido puede alcanzar a varios defensores delante del filo. La cámara encuadra la entrada durante un máximo de 3,4 s y devuelve la vista al recibir daño o abandonar la escena. [Preview de marcha aprobada](../../previews/heraldo_del_eclipse/revision_08/marcha_comparada.mp4)

## Daño y oportunidades de respuesta

Corazones perdidos por impacto en un defensor simulado en dos mundos desechables, uno en Normal y otro en Pacífico. Se midieron los PV y se dividieron por dos. Las dos columnas de netherita corresponden al conjunto completo. [Duelo en Normal](../../evidencias/0.1.103/normal_bds.log) · [Duelo en Pacífico](../../evidencias/0.1.103/pacifico_bds.log)

| Movimiento | Aviso hasta el impacto | Sin armadura | Netherita | Netherita con Protección IV |
|---|---:|---:|---:|---:|
| Tajo | 2,10 s | 6 | 3,89 | 1,76 |
| Barrido | 1,40 s | 4,5 | 2,86 | 1,21 |
| Estocada | 1,10 s | 5,5 | 3,54 | 1,57 |

La primera medición dejó el barrido en 0,44 corazones con Protección IV. Se reutilizó la curva de los ataques de coloso sobre el daño que queda tras la mitigación de Bedrock. En Pacífico se usa un único impacto de contacto para que el juego pueda aplicar armadura y encantamientos. Los tres ataques quitaron 0 PV al esquivarlos. En Pacífico también se midieron 0 PV con escudo frontal levantado.

Cada recuperación completa deja al menos 1,5 s antes de preparar el siguiente golpe. El Heraldo resta 20 PV al cristal si lo alcanza. Un jugador cercano puede atraer el ataque y salir de su trayectoria. Se eligieron estos valores para que un error a vida completa sea recuperable y que la defensa del cristal siga importando con equipo encantado. En la estructura real se midieron 3,7 bloques de desplazamiento entre apoyos. [Duelo junto al pedestal](../../evidencias/0.1.103/combate_bds.log)

La victoria llega al derrotar al Heraldo con el cristal vivo o al completar 105 s de defensa. El reloj cuenta tiempo con participantes. La tercera oleada entrega el cristal al 100 % y la cuarta dispone de otros 100 PV de reparación.

## Criaturas incorporadas

| Oleada | Modelos y lugar |
|---|---|
| 1 | Acechador umbrío y Tirador umbrío en el suelo. |
| 2 | Tiradores del Vacío en los balcones, Invocador menor y Acechadores en la arena. |
| 3 | Devastador y Bruto de obsidiana. |
| 4 | Heraldo del Eclipse y refuerzos de Acechadores. |

Se exportaron los atlas y cubos de los seis modelos aprobados. Los dos tiradores comparten el comportamiento de arquero y el puesto elevado selecciona su apariencia. El ensayo con servidor confirmó que ambos balcones adoptan la variante, que el cristal recupera 500 PV al superar la tercera y que se limpia la cámara tras vencer o reiniciar. [Registro del ciclo en Bedrock](../../evidencias/0.1.103/ciclo_bds.log)

## Una pasada en cliente

Un defensor en Supervivencia puede cubrir toda la tabla desde Desarrollo → Grietas del Vacío → **Abrir grieta cerca de mí**. Para repetir únicamente el balance, sirve **Ensayar el Heraldo · oleada 4**. Anotar el dispositivo, la armadura y los encantamientos.

| Momento | Qué observar | Resultado del jugador |
|---|---|---|
| Oleadas 1–3 | Distinguir los arqueros de suelo y de balcón, ojos del Invocador y armamento de ambos Rompedores. | No probado |
| Entrada de la cuarta | La cámara muestra la salida del muro y devuelve el control de la vista. | No probado |
| Duelo con el cristal vivo | Esquivar de lado una estocada, atraer un golpe para proteger el cristal y comprobar que hay un hueco para responder. | No probado |
| Final | «[Grieta] Heraldo derrotado. Núcleo defendido. Regreso a la superficie.» o «[Grieta] Purificación completada. Núcleo defendido. Regreso a la superficie.» | No probado |
