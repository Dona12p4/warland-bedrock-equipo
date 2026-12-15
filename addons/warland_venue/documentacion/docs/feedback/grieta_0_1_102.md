# Cuarta oleada · Heraldo del Eclipse · 0.1.102

En «Grieta test» de la 0.1.101 se ve el anuncio de la segunda oleada completada con 294/500 PV. A 1:23 quedan 42/500 en combate y el último segundo de la tercera muestra 12/500. La grabación termina en superficie, con el mensaje de victoria y la curación anterior hasta 42/500. El jugador acepta la dificultad de los Rompedores y destaca el reparto entre defensores y sanadores. [Fotogramas de la grabación](../../evidencias/0.1.102/tercera_oleada.jpg).

En el recorrido completo, al terminar la tercera oleada el cristal vuelve a **500/500**. Comienza la cuarta con **100 PV de reparación manual**. Cada defensor puede aportar 20 PV cada cuatro segundos mientras esté agachado junto al núcleo. El Heraldo entra por el paño agrietado bajo la galería norte. Hay dos vías de victoria: derrotarlo con el núcleo vivo, o mantener el núcleo en pie durante 105 s de defensa. La pérdida del núcleo tiene prioridad. Al ganar, el núcleo emite un pulso y los jugadores vuelven a la superficie. El cofre individual pertenece al siguiente hito.

**Valores de este lote.** El Heraldo tiene 200 PV y su tajo tiene 12 de daño base contra jugadores y 20 contra el cristal. Los refuerzos son Acechadores. En solitario aparecen hasta dos por tanda, cada 20 s. Cada defensor adicional, hasta cuatro en total, añade uno por tanda y reduce el intervalo en 2 s. El reloj de defensa avanza con participantes en la cámara. [Modelo y vídeo aprobados](../../previews/heraldo_del_eclipse/revision_04/README.md).

## Evidencia técnica

Bedrock Dedicated Server 1.26.70.3 registró una transición de 340 a 500 PV con cupo nuevo, una brecha abierta de 3 × 4 bloques y un único Heraldo. Se comprobó la muerte del jefe, la salida del participante y la restauración del entorno. [Ciclo en Bedrock](../../evidencias/0.1.102/ciclo_bds.log).

En otro mundo, el Heraldo alcanzó el núcleo y el tajo infligió 20 PV. El ensayo del reloj comprobó la purificación con el Heraldo vivo a los 105 s simulados. La suite automática cuenta 765 pruebas superadas. La sincronización visual y la dificultad percibida requieren una partida en cliente. [Combate y purificación](../../evidencias/0.1.102/combate_bds.log).

## Una pasada en Bedrock

Para probar el encuentro directamente, abre Desarrollo → Grietas del Vacío → **Ensayar el Heraldo · oleada 4** y toca el núcleo para adelantar la preparación. Para observar también la curación, usa **Abrir grieta cerca de mí** en su lugar. Un solo jugador basta. Con dos, uno puede reparar mientras el otro contiene a los Acechadores.

| Momento | Qué comprobar | Resultado en cliente |
|---|---|---|
| Transición 3→4 en el recorrido completo | El cristal vivo llega a 500/500. La barra cambia a «Oleada 4 · Heraldo del Eclipse». | No probado |
| Entrada y primer tajo | Aparece un único Heraldo por el paño norte. Revisar el visor, el filo al descargar el golpe y el momento en que baja la vida. | No probado |
| Final de la defensa | «[Grieta] Heraldo derrotado. Núcleo defendido. Regreso a la superficie.» o «[Grieta] Purificación completada. Núcleo defendido. Regreso a la superficie.» Se ve el pulso antes del retorno. | No probado |
