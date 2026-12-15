# Grieta del Vacío · 0.1.104

**Por validar en cliente.** En «Grieta test» de la 0.1.103, entre 4:04,5 y 4:05,0 la vista cambia del cristal al portón ya abierto. La punta de la espada perforando la piedra resulta difícil de reconocer. En las primeras oleadas tampoco se distinguen bien varios ataques, especialmente el Tirador a corta distancia. [Fotogramas de la entrada anterior](../../evidencias/0.1.104/feedback_entrada_anterior.jpg) · [Fotogramas de los atacantes](../../evidencias/0.1.104/feedback_criaturas_anterior.jpg)

## Entrada y señales

La cámara encuadra el portón cerrado. La punta de la espada aparece a través de la piedra, baja trazando un surco y rompe el paño de 3 × 4 bloques. A 20 ticks por segundo, el primer contacto ocurre a los 0,6 s, la rotura a los 1,9 s y el final de la entrada a los 3,4 s. La primera tanda de refuerzos espera a que termine. El ensayo en la estructura real registró los doce bloques cerrados durante la penetración y abiertos en el tick 38. [Ensayo de entrada y cámara en BDS](../../evidencias/0.1.104/ciclo_bds.log)

Los seis diseños de las oleadas 1–3 tienen movimiento en reposo y acción. Los dos tiradores apuntan, mueven la cuerda y sueltan la flecha. El Invocador levanta los brazos al aplicar oscuridad. El Acechador, el Bruto, el Devastador y el Invocador activan su gesto de golpe con el contacto cuerpo a cuerpo. Un servidor de prueba registró el contacto y su señal en el mismo tick para los cuatro. La lectura desde la cámara del jugador queda pendiente. [Señales de impacto en BDS](../../evidencias/0.1.104/gestos_bds.log)

## Daño del Heraldo

Corazones rojos perdidos por **cada** tajo, barrido o estocada que conecta. Se midió la salud de un defensor en supervivencia en BDS 1.26.70.3, en Normal y Pacífico. [Registro en Normal](../../evidencias/0.1.104/normal_bds.log) · [Registro en Pacífico](../../evidencias/0.1.104/pacifico_bds.log)

| Defensa | Corazones por golpe |
|---|---:|
| Sin armadura, vida completa | 8,40 |
| Netherita completa | 6,00 |
| Netherita completa con Protección IV en las cuatro piezas | 3,56 |
| Ese mismo conjunto con dos corazones dorados de Absorción I | 1,56 rojos en el primer golpe y 3,56 en los siguientes |
| Esquiva fuera del arco | 0 |

Para aislar los corazones dorados se aplicó Absorción I una sola vez y se desactivó la regeneración natural en el mundo de ensayo. El margen para esquivar sigue siendo de 2,1 s en el tajo, 1,4 s en el barrido y 1,1 s en la estocada desde el inicio del gesto hasta el impacto. El escudo levantado de frente interceptó los tres ataques en Pacífico.

## Una pasada en el servidor de pruebas

Un jugador en supervivencia puede cubrir los cuatro puntos en una grieta completa. Si solo falta el portón o el balance, usar «Ensayar el Heraldo · oleada 4» en Desarrollo. Para registrar un fallo, indicar dispositivo, oleada, enemigo o golpe y marca del vídeo.

| Punto | Qué observar | Resultado en cliente |
|---|---|---|
| Oleadas 1 y 2 | Ver al Acechador golpear, los arqueros disparar y el Invocador levantar los brazos al aplicar oscuridad. | No probado |
| Oleada 3 | Distinguir la embestida de cabeza del Devastador y el hachazo del Bruto cuando golpean. | No probado |
| Transición a la cuarta | Ver muro cerrado, punta de espada, surco, derrumbe y entrada del Heraldo. Recuperar el control de la cámara al terminar. | No probado |
| Cuarta oleada | Con vida completa y netherita, recibir un golpe limpio y comprobar los corazones. Con Protección IV en las cuatro piezas deben perderse al menos tres. | No probado |
