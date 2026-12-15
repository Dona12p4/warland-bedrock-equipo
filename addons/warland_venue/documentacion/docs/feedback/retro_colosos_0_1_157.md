# Colosos 2.1 · Retroinspección de la 0.1.157

**Propuesta para decidir el siguiente ensayo.** Cliente por comprobar. El vídeo «Test colosos» dura 6:53 y el jugador informa Protección IV completa. Se ven espada de inframundita y manzanas doradas. El vídeo no permite certificar cada encantamiento, la versión exacta del cliente ni el daño numérico por ataque.

[Fotogramas del combate](../../evidencias/0.1.157/retro/fight.jpg) · [Finales](../../evidencias/0.1.157/retro/ends.jpg) · [Medición reproducible](../../evidencias/0.1.157/retro/medicion.mjs) · [Resultados](../../evidencias/0.1.157/retro/medicion.txt) · [196 pruebas automáticas sin fallos](../../evidencias/0.1.157/retro/pruebas.log).

## Qué ocurre en la grabación

| Tiempo | Hecho visible | Lectura que hay que contrastar |
|---|---|---|
| 0:00–0:28 | Primer encuentro costero interrumpido. | Excluir de la comparación. |
| 0:52–1:46 | Geoda llena la pantalla. A 1:13 aparecen «FASE II» y «Contraataca ahora · +25 %». Al final queda barra visible y comienza la retirada. | Es difícil leer la postura desde debajo. Completar el encuentro no prueba que se agotara su vida. |
| 2:22–3:08 | Golpes continuados al costado del Ciempiés. A 2:28 coinciden los dos mensajes. A 2:52 queda una franja mínima y a 3:08 aún se le golpea. | Comprobar cuánto castiga el lateral y qué ocurre cerca de 1 HP. |
| 3:22–4:18 | Se selecciona «Prueba de 1 minuto · 2.0». El Crustáceo ronda media barra a 3:43 y apenas le queda a 4:07. | Revisar si alterna ataques que obligan a cambiar de lado. |
| 4:37–5:35 | El Búho se deja alcanzar bajo el cuerpo. Cerca de 4:49 ya ronda media barra. | Medir cuánto permanece a distancia de espada tras fallar el picado. No se confirma la presa completa. |
| 5:49–6:51 | El Gorila ronda media barra a 6:04, casi vacía a 6:22. Se sigue viendo activo a 6:41. En 6:34 el jugador usa una manzana. | Distinguir daño efectivo, curación, tiempo hasta agotar vida y tiempo de salida. |

Tiempos aproximados por muestreo visual. Las barras no son telemetría. Hay que distinguir entre alcanzar el umbral de botín, llevar a 1 HP, agotar el reloj y completar el encuentro.

## Siete puntos del plan

Agrupación de auditoría basada en el [diseño](../disenos/colosos_2_1.md) y los lotes 154, 155 y 157. El documento original no contiene una lista numerada única. «Implementado» describe presencia en el código. La prueba corta y el recorrido completo no son equivalentes.

| Punto | Estado técnico | Evidencia y deuda |
|---|---|---|
| 1. Sustituir las marcas rojas autónomas | Implementado | TrialSignals solo avisa. TrialPressure puntúa. Conservar el daño ligado a la acción y la cobertura. |
| 2. Respuesta propia de cada especie | Implementado | Fractura, surco, salmuera, salto con remate y presa del Búho. Falta comprobar contacto y suelta en cliente. |
| 3. Zonas de impacto | Parcial | Perfiles por partes y contactos de ataques separados. Probar flancos, cola curvada y altura de garras. No concluir que falta una hitbox a partir de una barra que apenas cambia. |
| 4. Fase II y aperturas | Parcial | Hay rugido, gesto, título y resistencia. El reloj de la defensa y la presentación se pueden desfasar. |
| 5. Elección, memoria y persecución | Parcial | Cinco especies con memoria y giro. La memoria de ataques no evalúa el éxito de la maniobra. Hay ciclos sin margen para moverse. |
| 6. Partículas y lectura visual | Parcial | Texturas por especie, terreno y señal verde. La cercanía oculta avisos y el texto puede permanecer cuando el bono expiró. |
| 7. Música individual y cambio de fase | Implementado | ColossusScore sincroniza el bucle con el aura. Pendiente escucha en cliente, reentrada y convivencia con música ambiental. |

## Registro de problemas y pruebas

Rutas relativas a [addon/src](../../addon/src). P0 corresponde a algo que puede falsear el diagnóstico. P1 afecta al desafío. P2 corresponde al ajuste posterior.

### P0 · Entender el resultado

- **R01 · Retirada y victoria se confunden.** En bedrock/Colossi.ts, updateRewards cierra por tiempo o etapa 10 y beginEnd llama a awardCompletions. El daño se limita a HP menos uno. core/Colossi.ts solo devuelve etapa 10 a 1 HP o menos. Antes de cambiar premios, registrar motivo, HP antes y después del último impacto y tiempo hasta el cierre. Probar 1,01, 1,5 y 2 HP con golpes reducidos y con reloj vencido. Un posible redondeo de Bedrock queda por demostrar.
- **R02 · El aviso puede sobrevivir al bono.** core/ColossusCombat.ts abre como máximo 20 ticks y reemite cada ocho. bedrock/ActionBar.ts usa la reserva de prioridad para arbitrar mensajes, sin retirar el texto al vencer. [ScreenDisplay.setActionBar](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/screendisplay?view=minecraft-bedrock-stable#setactionbar) recibe texto sin duración. Asociar la señal a la apertura y retirarla solo si Venue sigue mostrando ese aviso. Comprobar el último tick válido, el siguiente y que no se borre la recarga de otro objeto.
- **R03 · Dos relojes de fase.** core/ColossusCombat.ts usa la etapa de salud y core/DuelPhase.ts espera una pausa. En la simulación se cruza el 50 % en el tick 110, se recibe ×0,55 desde 120, el rugido empieza en 132 y el movimiento de fase II queda disponible en 164. El título real depende de phase.beginning. Propuesta de transición única tras terminar la acción y su apertura, con la defensa anunciada en el mismo instante en que cambia. Probar también recarga al 49 % sin repetir la entrada.

### P1 · La IA necesita espacio para actuar

- **R04 · El movimiento pierde contra el siguiente ataque.** bedrock/Gorilla.ts fija la siguiente selección ordinaria de fase II a 84 ticks desde el inicio. En core/Gorilla.ts, manotazo, carga y salto duran 44, 56 y 60 ticks. Tras los 32 de recuperación quedan 8, 0 y 0 ticks nominales para caminar si hay otro ataque disponible, excluido el remate. En bedrock/CoastalCrab.ts el intervalo de fase II de 20 ticks también puede quedar absorbido por la recuperación de 20 o 32. El ensayo debe medir movimiento real, no solo que steer devuelva un ángulo.
- **R05 · El flanqueo alterna lado por tiempo.** core/ColossusPursuit.ts requiere fase II lista, agresor reciente y movimiento libre. Un seguimiento caduca tras 24 ticks sin actualización. Si sobrevive, a los 48 ticks se invierte el lado. Varios ataques duran más que ese seguimiento. Guardar por separado la preferencia de lado y la última posición visible. Dejar caducar la posición oculta. Comparar un lado con muro y otro abierto sin rastrear al jugador a través de la pared.
- **R06 · Variedad sin eficacia.** core/ColossusAttackMemory.ts penaliza las dos últimas elecciones del Gorila, Búho y Crustáceo. Geoda y Ciempiés tienen su propia memoria en bedrock/ColossusAbilities.ts. Ya se detectan patrones y se predice dirección. Falta distinguir si el golpe acertó, falló por alcance o chocó con cobertura. Penalizar un segundo fallo equivalente mientras el rival mantenga esa posición. Mantener como opción un ataque repetido cuando sea el único viable.
- **R07 · Animaciones que regalan tiempo.** Geoda y Ciempiés usan 28 ticks por sacudida y 32 de recuperación habitual. En la emboscada, core/ColossusAbilities.ts sitúa el impacto en 30 de 108 ticks. Investigar si los 78 restantes más la recuperación dejan demasiado tiempo para golpear sin riesgo. Pueden solaparse sacudida y recuperación. No sumar tiempos sin comprobar el registro. Conservar entrega única, preparación y gesto.
- **R08 · Ataque básico desigual.** bedrock/Colossi.ts, legacyAttack aplica 12 HP brutos sujetos a mitigación en mordida y pisada. Los especiales tienen ajuste tras el contacto y el Crustáceo usa otra curva. Con los residuales de tests/colossus_encounters.test.js, cuatro piezas de netherita con Protección IV darían aproximadamente 2,29, 2,59 y 2,95 corazones por chorro, barrido y carga. Esto no mide lo recibido en el vídeo. Contar por separado contacto geométrico, daño aceptado, absorción, escudo y regeneración antes de decidir si se aumenta algún golpe.

### P2 · La dificultad se mide con el equipo adecuado

- **R09 · Dos escalas.** Los cinco grupos short_health del BP tienen 500 HP. Fuera del ensayo son 3000, salvo el Búho con 2200. El recorrido largo tampoco activa la misma IA. Comparar siempre la misma modalidad. No extrapolar la duración a la versión larga.
- **R10 · El verde puede aprovecharse sin esquivar.** Una apertura normal da ×1,25 frente a ×0,55 fuera del verde en fase II, unas 2,27 veces más por el mismo golpe sin guardia. El beneficio entra automáticamente si el jugador golpea sin parar. Ensayar recuperación larga al fallar un ataque comprometido y recuperación más corta al conectar, conservando un respiro y sin encadenar daño inevitable. Avisar del bono exacto solo si el multiplicador efectivo lo permite.

## Investigación aplicada

1. [Boss Up, Itay Keren, GDC](https://www.gdcvault.com/play/1024921/Boss-Up-) propone que un jefe ponga a prueba las habilidades aprendidas. Aquí cada especie debería exigir una decisión distinta que se pueda leer en pantalla.
2. [Tactical Position Selection, Game AI Pro](https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter26_Tactical_Position_Selection.pdf) separa descartar posiciones inválidas de valorar las disponibles. Probar tres posiciones cortas, izquierda, derecha y retirada. Reutilizar sondas de suelo y cobertura, repartir consultas entre ticks y conservar el lugar actual si ninguna es segura.
3. [An Introduction to Utility Theory, apartado 9.7](https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter09_An_Introduction_to_Utility_Theory.pdf) explica la inercia al decidir. Mantener brevemente la maniobra elegida para evitar temblores, abortarla ante una obstrucción y fijar rumbo antes del golpe. Nunca corregir la puntería después del aviso.
4. [Using Your Combat AI Accuracy to Balance Difficulty](https://www.gameaipro.com/GameAIPro3/GameAIPro3_Chapter33_Using_Your_Combat_AI_Accuracy_to_Balance_Difficulty.pdf) inspira separar frecuencia de acierto y daño. Medir ambos sin modificar resultados en secreto. El objetivo es que moverse y leer la postura compense incluso con Protección IV.

## Siguiente lote propuesto

**MVP en ensayo 2.0.** Primero R01–R03 y diagnóstico de desarrollo apagado de inicio. Después Gorila y Crustáceo como comparación. Reservar entre 8 y 12 ticks para salir de un mal ángulo cuando el rival permanece al costado, aprovechando la parte final de la recuperación tras el verde. Movimiento sin daño, sin girar durante el impacto y sin teletransporte. Dejar intactos los topes de daño, la protección, la economía y el recorrido completo.

| Especie | Respuesta a probar | Cómo contrarrestarla |
|---|---|---|
| Gorila | Paso diagonal para recuperar el frente tras la carga. Remate solo si conserva contacto viable. | Cruzar detrás del hombro al fijarse la dirección. |
| Crustáceo | Pivotar hacia la pinza libre antes de armar el barrido. | Cambiar de costado tras abrirse la pinza. |
| Geoda | Separarse del jugador que golpea el lomo antes de orientar la fractura. | Salir perpendicularmente al surco. |
| Ciempiés | Evaluar distancia a cabeza, cuerpo y cola para elegir giro o latigazo. | Abandonar el tramo que se eleva. |
| Búho | Recuperar altura tras un picado fallido dejando una apertura visible. | Salir de la sombra y aprovechar el aterrizaje. |

**Prueba única propuesta [ind] [PC o móvil].** Mismo terreno, espada y cuatro piezas con Protección IV. Dos ensayos por especie piloto, primero pegado golpeando, luego esquivando y usando el verde. Registrar manzanas consumidas y el segundo de uso. Anotar vida restante de ambos al 50 % y al final, ataques iniciados, impactos, motivo de cierre y avisos literales. Comparar si quedarse pegado cuesta más vida o recursos y si se puede seguir esquivando todo ataque bien leído. Si la diferencia es pequeña, repetir antes de ajustar daño. Estados posibles Pasa / Falla / Rechazo conservador / No probado. Todos empiezan en **No probado**.

**Decisión pendiente.** Recomiendo probar primero movimiento, selección y claridad. Si tras medir golpes limpios la mordida y la pisada siguen siendo irrelevantes con Protección IV, ajustar solo esos dos ataques conservando el límite sin armadura. No introducir daños de proximidad ni cambiar el premio por tiempo sin aprobación.
