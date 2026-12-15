# Colosos · Frenesí y ruptura de postura

## Revisión vigente · 0.1.164

En encuentros nuevos de cualquier duración, tres impactos directos en 80 ticks sumados entre combatientes permiten entrar en frenesí desde fase I. Dos impactos del mismo atacante separados por menos de cuatro ticks cuentan una vez. El aviso fija la presa. Tras la secuencia y la posible ruptura se esperan 240 ticks antes de volver a acumular golpes. Las primeras cinco reservas permiten recuperar hasta un 2 % cada una, sin revertir la fase II. Las siguientes permiten atacar sin curar. Los encuentros guardados sin contador conservan la regla anterior.

La participación dura 160 ticks desde el impacto, separada del análisis de patrones de 120 ticks. El divisor del daño entrante es 1 / 1,25 / 1,5 / 1,75 para uno, dos, tres o cuatro o más participantes respectivamente. [Diagnóstico y prueba conjunta](../../evidencias/0.1.164/README.md).

## Revisión anterior · 0.1.163

El usuario ha elegido Colosos 2.0 como combate oficial de todos los encuentros nuevos. Solo queda una prueba de un minuto. Cada contacto de frenesí duplica el golpe ordinario equivalente sin sumar presión. El objetivo de supervivencia de la pareja completa de la 0.1.161 queda sustituido. El Búho apunta a diez bloques y suelta sin efecto en condiciones normales. [Criterios y pruebas](../../evidencias/0.1.163/README.md).

## Revisión anterior · 0.1.162

Tras [Test colosos](../../evidencias/0.1.162/README.md) cambian tres criterios del diseño original. En los ensayos 2.0 cuentan tres impactos directos de una misma persona dentro de cuatro segundos, separados por al menos cuatro ticks. Hasta dos pueden preceder a la fase II. El disparador exige un golpe en esa fase. La tensión se anuncia con el segundo golpe o al rugir si ya hay dos recientes.

Los ojos solo se ven rojos durante el aviso y la pareja de ataques, incluida su pausa. Al terminar, recuperan el color original incluso cuando la presa recibió daño o bloqueó. La ruptura conserva la apertura verde. La recarga del mundo no vuelve a encenderlos.

Geoda y Ciempiés pueden seguir buscando una posición válida mientras esperan. El Ciempiés puede abrir con la cola si el túnel no es viable y la presa está dentro de su alcance. La segunda amenaza requiere una trayectoria válida. La secuencia no concede una ruptura por una acción que nunca llegó a lanzarse.

Los apartados siguientes conservan la propuesta de la 0.1.161 como referencia histórica.

**Diseño aprobado · Colosos 2.4.** Extensión del [combate 2.3](colosos_2_3.md) sobre la 0.1.160. Los valores son objetivos de prueba. Las [otras cuatro propuestas](colosos_proximas_mejoras.md) quedan separadas de este lote.

## Experiencia

Presionar sin pausa provoca una respuesta peligrosa. Si la persona perseguida esquiva la secuencia entera, el coloso se agota, pierde la postura y deja expuesto su mineral. Una sola mecánica con dos desenlaces. El jugador reconoce el peligro por el gesto y el sonido y reconoce la oportunidad por el verde que ya conoce.

Se propone para los cinco ensayos de un minuto 2.0, de una a cuatro personas en la prueba de balance. Se conservan las reglas existentes de participación, PvP, muerte, inventario, zonas, calendario, cancelación y botín. Sin historia, materiales, recetas, barras ni controles adicionales. La clásica, el recorrido largo y la aparición programada quedan fuera del lote.

## Evidencia y criterio

En Test colosos de la 0.1.160 los cinco terminaron por reloj. Los registros dieron 45, 46, 63, 54 y 63 golpes recibidos y 133,14 / 88,70 / 1,39 / 20,38 / 11,36 HP finales para Geoda, Ciempiés, Crustáceo, Búho y Gorila, respectivamente. El Crustáceo solo conectó tres chorros. Los totales no revelan cuántos golpes entraron en cada intervalo de cuatro segundos. El disparador requiere simulación antes de fijarlo.

Neon propuso fijar un objetivo y ampliar la apertura verde. Se conservan ambas ideas. Tres ataques en cinco segundos obligarían a recortar movimientos. En [ColossusAbilities.ts](../../addon/src/core/ColossusAbilities.ts) la emboscada dura 108 ticks por sí sola. Se propone respetar cada animación y contar acciones completas.

## Ajustes de la 0.1.161

Los ojos se ponen rojos al anunciar el frenesí. Si la presa esquiva las dos acciones, recuperan su color en el primer instante de la ruptura y el mineral señala la apertura en verde. Si hubo contacto y la guardia resistió, el rojo sigue visible. Esto no prolonga la bonificación de daño. Un aviso cancelado antes del primer compromiso se apaga.

El [presupuesto de tiempo](../../addon/src/core/FrenzyReserve.ts) exige al menos 14 s para Geoda y Gorila, 16 s para Ciempiés y Búho y 13,7 s para Crustáceo. Cuando la muda retrasa el rugido y ya hay presión, el Crustáceo puede dar 0,8 s de respiro tras el rugido si queda tiempo suficiente. Se conserva el minuto original. El daño usa el mayor ajuste entre presión y frenesí. La curación nunca supera la mitad de vida.

[Evidencias](../../evidencias/0.1.161/README.md) · [Guion único de cliente](../pruebas/colosos_0_1_161.md)

## Ciclo

| Momento | Regla | Señal al jugador |
|---|---|---|
| Presión | Solo en fase II, una vez por encuentro. Un mismo agresor conecta 5 golpes directos en 4 s, con menos de 1,5 s entre golpes. | En el cuarto, el coloso tensa el cuerpo y su mineral pulsa dos veces. El jugador puede dejar de pegar para evitar provocarlo. |
| Preparación | Tras el quinto, esperar el fin de la acción, recuperación, muda o pago pendiente. Comprobar objetivo, suelo y tiempo. Avisar durante 1,5 s, sin daño. | «FRENESÍ · Esquiva los dos ataques» para la presa. «FRENESÍ · Cuidado con el ataque» para los demás cercanos. |
| Frenesí | Al comprometer el primer ataque, recuperar una vez el 2 % de la vida máxima, 10 HP en el ensayo. Dos acciones dirigidas a la misma persona, con 0,7 s de pausa y los avisos completos. Sin apertura verde intermedia. | Sonido propio, gesto de la especie y partículas que siguen el cuerpo. Cada ataque fija su trayectoria tras apuntar. |
| Esquiva perfecta | Los dos ataques se ejecutan y ninguno toca al objetivo. El coloso se desploma o pierde el equilibrio durante 3 s. No ataca ni persigue. Todos pueden aprovechar la apertura. | «POSTURA ROTA · Contraataca» y brillo verde en el mineral. Reutilizar el +25 % existente por 3 s en solitario y su regla de grupo. Sin multiplicadores acumulados. |
| Fallo | Si la presa recibe un impacto o lo bloquea con el escudo, pierde la ruptura perfecta. El escudo conserva su mitigación. Termina la secuencia si sigue siendo segura y aplica la recuperación habitual. | «Frenesí terminado» y avisos ordinarios de recuperación cuando correspondan. |

Propuesta de riesgo: subir como máximo un 10 % el daño efectivo de cada ataque de frenesí frente al golpe equivalente de 2.3. Aplicar el mayor entre el ajuste de presión existente y el de frenesí, sin multiplicarlos. Respetar escudo, inmunidades y topes actuales. En la sonda de netherita con Protección IV, buscar que la pareja de ataques deje margen para sobrevivir desde 20 HP sin curarse. Si dos impactos suman más de 18 HP, ajustar la pareja antes de entregar. No aumentar la vida máxima ni reiniciar el reloj.

## Dos amenazas por especie

| Coloso | Primera acción | Segunda acción y respuesta | Ruptura visible propuesta |
|---|---|---|---|
| Geoda | Embestida recta | Giro y desplome si queda de lado. Si sale del alcance, fractura lineal anunciada. Apartarse de la línea. | Apoya las rodillas y baja la cresta. |
| Ciempiés | Emboscada | Latigazo si sigue cerca. Alejarse de la cola. Si ya no llega, seguir la regla de retirada de abajo. | Las placas se aflojan en cadena y la cabeza cae. |
| Crustáceo | Chorro de salmuera | Avance y pinza, o carga si hay distancia y apoyo. Rodearlo. El avance de aproximación no hiere. | Abre las pinzas y baja el caparazón. |
| Búho | Andanada | Picado con presa solo al contacto. Cambiar de dirección después de fijarse la sombra. Conservar protección de caída. | Aterriza en suelo seguro y pliega las alas. La ventana comienza al quedar alcanzable. |
| Gorila | Roca si hay distancia o manotazo cerca | Salto a punto fijo. Salir de la caída. Sin doble remate adicional. | Queda apoyado en los puños, respirando. |

Un abanico de plumas, una onda o varios tramos del chorro cuentan como una acción. Mantener un máximo de un contacto por persona y acción. El segundo ataque solo puede elegirse antes de su aviso. Sin seguimiento posterior, ataques invisibles ni daño por el simple paso del tiempo.

## Qué cuenta como esquiva

- Contar golpes directos aceptados de un jugador elegible por el filtro central. Agrupar por atacante e intervalo mínimo de 4 ticks. Excluir rebotes del mismo golpe, efectos periódicos, invocaciones, daño ambiental, inmunidad y golpes a más de 32 bloques. No sumar los golpes de cuatro personas para disparar cuatro veces más rápido.
- Elegir al primero que cumpla el umbral. Desempate estable. Solo decide la ruptura el contacto con esa persona. Un aliado alcanzado recibe su daño normal y no invalida la esquiva de la presa. El peligro para el grupo sigue siendo real. Verificar contacto físico antes de la mitigación para distinguir bloqueo de esquiva. Si el motor no permite distinguir un contacto dudoso, registrarlo y resolver con recuperación normal.
- Salir del área o usar cobertura tras el aviso de un ataque comprometido cuenta como esquiva. Si se esquiva el primero y se gana tanta distancia que no se puede preparar el segundo, permitir hasta 2 s de recolocación segura. Si sigue sin haber trayectoria legal, termina sin castigo ni ruptura. Escapar es válido. Para ganar la apertura hay que esquivar dos amenazas reales.
- Muerte, desconexión, cambio de dimensión, teletransporte detectado o entrada en zona protegida cancelan la secuencia. No transferir un ataque ya anunciado a otra persona. Sin premio automático por perder el objetivo. Nunca exigir pulsaciones de precisión ni forzar cámara.

## Integración y recuperación

**Verificado por lectura.** [DuelPhase](../../addon/src/core/DuelPhase.ts) gobierna la transición. [ColossusCombat](../../addon/src/core/ColossusCombat.ts) registra agresores y aperturas por jugador. [Colossi](../../addon/src/bedrock/Colossi.ts) controla reloj y pagos. [ColossusAudit](../../addon/src/bedrock/ColossusAudit.ts) acota el daño al encuentro. Los tipos estables locales y la [documentación oficial de atributos](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entityattributecomponent?view=minecraft-bedrock-stable) exponen setCurrentValue. Programar la curación fuera del evento previo restringido y comprobar su resultado.

**Propuesta técnica.** Un único estado de combate por encuentro. Usar el reloj y los avisos de los adaptadores existentes. Registrar solo los cinco golpes recientes por agresor, con el límite de ocho agresores del combate actual. Sin consultas globales, temporizadores por jugador ni nuevas entidades de daño. Reservar en el registro el uso del frenesí y el máximo avance de daño antes de curar. Admitir registros antiguos sin esos campos. Limitar la vida curada al 50 % de la máxima, sin bajar de fase ni reactivar umbrales. Conservar el máximo de progreso, pagos, muda, trofeo y crédito de participación. No prolongar el encuentro.

| Riesgo | Prevención y recuperación |
|---|---|
| Reloj insuficiente | Al iniciar exigir tiempo para aviso, dos clips, pausas, recolocación, aterrizaje y 3 s de apertura. Estimar por especie. Si no cabe, continuar el combate normal. Si vence, cortar antes de aplicar daño o curación. |
| Curación repetida o caída entre escritura y efecto | Si falla la reserva persistente, omitir la curación. Tras reiniciar conservar el uso consumido, no reanudar golpes ni duplicar lotes. Dejar al coloso en recuperación segura. |
| Furia durante un pago o al retirarse | No interrumpir sacudida, muda, presa o ataque activo. Revalidar al quedar libre. Si la espera supera 4 s, descartar el disparador y rearmar con golpes nuevos. |
| Falta de suelo o chunk descargado | Cancelar el remate sin daño sustituto. En el Búho, soltar con protección y omitir el derribo si no puede aterrizar. |
| Ataques demasiado frecuentes en grupo | Un solo frenesí por encuentro, sin recargas por entrar o salir. Limpiar objetivo, efectos y avisos al cancelar desde Desarrollo. |

**Por confirmar.** Lectura de la señal en móvil, momento del contacto con escudo, encaje real con el reloj, postura sobre desniveles y rendimiento multijugador. Los efectos de desgaste se limitarían primero a la ruptura. Dejar para después el deterioro permanente por fases, la interacción más compleja con el entorno, las variantes y la maestría del bestiario.

## Plan de desarrollo y entrega

| Hito | Alcance | Esfuerzo |
|---|---|---|
| 0 | Caracterizar la 0.1.160, simular cadencias y medir cuántos frenesíes cabrían sin quitar tiempo útil. Registro opcional de disparo, objetivo anónimo, acciones, contactos y causa de cierre. | Medio |
| 1 · MVP interno | Estado común, persistencia, curación segura y secuencia completa en Geoda y Crustáceo. Son los extremos de vida restante del último ensayo. | Alto |
| 2 | Adaptar el resto. Preparar en Blockbench un vídeo conjunto de anticipación, dos ataques y ruptura de las cinco especies antes de integrar gestos nuevos. | Alto |
| 3 | Combinar pruebas automáticas, servidor aislado y revisión independiente. Un solo paquete sincronizado, una grabación final. Conservar 2.3 como respaldo en Desarrollo. | Alto |

Antes de publicar, probar límites temporales, multigolpe, escudo, inmovilidad, órbita, cuatro participantes, pérdida de objetivo, reinicio en cada estado, pagos y cancelación. Exigir cero daño residual, una sola curación y ningún mineral extra. Comparar los tiempos y el daño con [las mediciones de 2.3](../../evidencias/0.1.160/README.md).

### Guion único de cliente

[Una grabación de los cinco ensayos](../pruebas/colosos_0_1_161.md). La aprobación del diseño cubre únicamente los ensayos breves 2.0. La validación en cliente corresponde al usuario.
