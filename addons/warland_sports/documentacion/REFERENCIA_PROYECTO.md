# Warland Sports: documento de referencia

**Warland Sports 1.10.38 (Lote C)** · A2 y C pendientes de ronda en Bedrock · Actualizado el 27 de noviembre de 2026.

Este documento es la **fuente de referencia** sobre decisiones de diseño, glosario, limitaciones conocidas y convenciones. Está pensado para que Codex lo consulte antes de tocar nada.

## 0. Cómo usar este documento

1. Léelo antes de empezar cualquier tarea.
2. **Si el código, el plan o este documento se contradicen, no lo resuelvas por tu cuenta.** Anótalo en la sección «Ítems ambiguos» de `PLAN_DESARROLLO.md` con tu duda concreta.
3. No añadas hechos que no estén aquí o en el código. Si necesitas una afirmación sobre Bedrock que no figura abajo, márcala como **por confirmar**; no la presentes como cierta.
4. Cada afirmación lleva una etiqueta de fiabilidad cuando importa:
   - **Confirmado:** el usuario lo verificó en juego.
   - **Código:** observado leyendo el código; no probado en juego.
   - **Por confirmar:** hipótesis o dato sin verificar.
5. Las simulaciones y comprobaciones locales no garantizan el comportamiento en Bedrock. Solo cuenta lo probado en juego.
6. Una decisión marcada como «en curso» o «implementada para prueba» **no equivale a comportamiento validado**.

## 1. Estado y estructura

- Dos deportes: **fútbol** y **Ultimate Frisbee**, para Bedrock en PC y móvil. Comparten sistemas (potencia, efecto, reserva de objetos, menú) y mantienen reglas propias.
- **Lote A (1.10.33).** Confirmados en PC y móvil con dos personas la pertenencia, la lista, el cambio de partido, los partidos simultáneos, la persistencia, el cierre y los tres modos de interruptores. La ronda detectó fallos de autoría y avisos que motivaron A1 y A2 (D12).
- **Lote A1 (1.10.34).** Correcciones de autoría, caño y saque de portero. El usuario reportó que el roce y el caño funcionan con los márgenes de 0,45 y 0,60 bloques. Eligió 0,60 y reportó cruces perdidos en la raya tras una cadena de toques y tras un saque. El cruce con recarga de scripts quedó sin probar.
- **Lote B (1.10.36).** Confirmados en PC y móvil el selector de duración, la finalización única, el anuncio, la liberación de miembros y la independencia del reloj y del marcador visible por cancha. Son los resultados que figuran como «Hecho» para B. Quedan por validar el cierre real del mundo y su reapertura, la recarga, los saltos del reloj, la salida del área del marcador, la prioridad de cargas y avisos y la coexistencia con Ultimate.
- **Lote A2 (1.10.37).** Corrige el cruce en la raya, fija el margen en 0,60 y oculta los tres controles de A y B. La compilación y 24 pruebas locales pasaron. La ronda en Minecraft sigue pendiente con [el guion de A2](PRUEBA_LOTE_A2.md).
- **Lote C (1.10.38).** Implementa Ultimate por cancha y empieza apagado. La revisión local confirmó TypeScript, 25 pruebas y coincidencia de los 50 scripts y ambos packs con el paquete. Una reproducción adicional detectó que una recepción en salto se rechaza al aterrizar si el disco entra en otra ranura y el receptor conserva seleccionada la bota. Este fallo sigue abierto. [Guion de C](PRUEBA_LOTE_C.md).
- En A1 se registró Minecraft 1.26.62. El [servidor dedicado de pruebas](../servidor_pruebas_bedrock/LEEME_WARLAND.md) documenta Bedrock 1.26.62.1.
- Documentos de trabajo en `sports_data/` incluyen `PLAN_DESARROLLO.md`, `CHANGELOG_PRUEBAS.md`, `PLAN_PRUEBA_MULTIJUGADOR.md`, `diseno_posesion_ultimate.md`, `diseno_partidos_por_cancha.md`, `diseno_jugadores_por_partido.md`, `diagnostico_lote_a.md`, `auditoria_arquitectura.md`, `diseno_lote_c.md` y `diseno_cabezazo.md`.
- Dummy de pruebas: `dummy/DUMMY_PRUEBAS.md`, `dummy/AUDITORIA_DUMMY.md`, `dummy/PRUEBA_FASE*.md`.
- Guiones de prueba en `sports_data/` incluyen `PRUEBA_PROTECCION_CANCHA.md`, `PRUEBA_LOTE_A.md`, `PRUEBA_LOTE_A1.md`, `PRUEBA_LOTE_B.md`, `PRUEBA_LOTE_A2.md` y `PRUEBA_LOTE_C.md`.
- Otros documentos de consulta incluyen `warland_sports_manual.md`, `DIRECCION_GRAFICA.md`, `frisbee_ultimate/ultimate_field_test_guide.md` y `soccer/soccer_field_guide.md`. Las instrucciones iniciales y las revisiones sustituidas se reunieron en [el historial documental](CHANGELOG_PRUEBAS.md#consolidación-documental-del-27-de-noviembre-de-2026).
- Código: `warland3-addon/sports/ultimate_frisbee/src/`, con subcarpetas `core/` (p. ej. `Teams.ts`, `FieldMatch.ts`, `ActionBar.ts`), `bedrock/` (p. ej. `SportsMenu.ts`, `FieldMatches.ts`, `SoccerMatchData.ts`, `TestDummyTools.ts`, `FieldReference.ts`), `soccer/` (`SoccerField.ts`, `SoccerKickEngine.ts`, `SoccerPossession.ts`, `SoccerFootContact.ts`, `SoccerTouch.ts`, `SoccerMembership.ts`, `SoccerPhysics.ts`, `GoalkeeperSystem.ts`, `KeeperBall.ts`, `index.ts`) y `ultimate/` (`UltimateModule.ts`, `UltimateMovement.ts`, `UltimateStall.ts`, `UltimateMatch.ts`, `Scoring.ts`, `DiscHolder.ts`, `DiscPlayerContact.ts`).
- Los JS de `behavior_packs/scripts/` son **compilados** de `src/`: no son código fuente que editar.
- Las pruebas estáticas y automáticas dan evidencia local. La validación de juego requiere que el usuario registre los escenarios en clientes Bedrock de PC y móvil. Se prefieren lotes grandes con un guion por entrega para aprovechar cada ronda (D9 y D10).

## 2. Glosario

| Término | Significado en este proyecto |
|---|---|
| **Prueba individual** | Verificación por una sola persona en un dispositivo. No cubre multijugador ni otras plataformas. |
| **Ronda multijugador** | Sesión planificada con 2 o 3 jugadores en PC y móvil, según `PLAN_PRUEBA_MULTIJUGADOR.md`. |
| **Lote** | Conjunto grande de funciones que se entrega y se prueba en un solo ciclo, con su guion de prueba (D9, D10). |
| **Cancha registrada** | Cancha de fútbol dada de alta por su centro. Se identifica por deporte, dimensión y centro (y altura para distinguir construcciones superpuestas). |
| **Cancha automática** | Cancha detectada y mapeada por el addon (incluye el mapeo de las áreas). |
| **Centro de cancha** | Coordenada con la que se registra una cancha. Su comprobación **no** verifica que la cancha completa exista. |
| **Zona protegida** | Zona de una cancha registrada con protección de bloques y control de acceso (D15). |
| **Ficha** | Pantalla de detalle de un centro registrado. Desde ella se guardan coordenadas y se inicia o cierra un partido de fútbol. |
| **Área** | Zona de portería donde el portero puede usar las manos. |
| **Portero** | Jugador con guantes equipados, con recogida, colocación y saque del balón dentro de su área. |
| **Saque directo del portero** | Lanzamiento con la mano del portero (`directHandThrow`). No es gol por sí solo; se limpia con un toque verificable de otra persona (D12). |
| **Ranura** | Ranura seleccionada del inventario del jugador (la que sostiene el objeto en mano). Por confirmar. |
| **Pivote** | Punto fijado al entregar o recibir el disco. Si el jugador se aleja más de 3 bloques con disco, se bloquea el lanzamiento hasta volver a 2,5 bloques. Un lanzamiento válido lo limpia. |
| **Desplazamiento** | Regla aproximada de Ultimate basada en el pivote. Solo afecta a participantes de la sesión. |
| **Conteo (stall)** | En Ultimate, durante un partido: cuenta obligatoria de 10 s, visible para atacante y defensor a 3 bloques. Al agotarse transfiere el disco seleccionado al defensor si tiene ranura libre; si no, avisa y reintenta. No se activa en práctica. Ver D16. |
| **Sesión (mundial) de Ultimate** | Sesión única del mundo que se abre y cierra desde el menú; cada jugador se une o sale voluntariamente (`inUltimateMatch`). |
| **Partido** | Estado persistente por deporte, dimensión, centro y serial, con marcador propio e inicio desde la ficha. Ultimate lo usa con C activo. |
| **Membresía** | Pertenencia de un jugador a un partido, con equipo propio. Se guarda por `Player.id` y es independiente por deporte con C activo. |
| **Equipo del partido** | Rojo o azul según la membresía del jugador en ese partido. |
| **Color de práctica** | Etiqueta global rojo/azul usada para comparar compañeros, rivales y dummies en práctica. No da membresía ni puntos. |
| **Huella de toque** | Registro del último contacto verificable de un miembro con el balón, necesario para validar un gol (D12). |
| **Rechazo conservador** | Gol legítimo que no suma porque no se puede verificar la autoría, y que se avisa con un motivo. No es un fallo, pero se anota con el texto exacto del aviso y qué había cerca. |
| **Cruce** | Paso completo del balón por la línea de meta. Cada cruce debe producir una única decisión: gol o rechazo con aviso (D12). |
| **Práctica** | Todo lo que ocurre fuera de un partido iniciado. Nunca toca marcadores (D6). |
| **Referencia personal** | Cancha elegida por un jugador y persistente, usada para orientación (distancia, altura, aviso de dimensión). No altera marcadores ni equipos. |
| **Zonas / extremos de ataque** | Extremos hacia los que ataca cada equipo en Ultimate. Cambian tras cada punto. |
| **Saque pendiente** | Estado tras un punto: el siguiente no puntúa hasta que el equipo contrario recibe o recoge el disco. Se guarda en `warland:ultimate_pull_team` (global). |
| **Disco caído** | Entidad `warland:frisbee_dropped`, creada al asentarse un disco en el suelo. Solo genera aviso; no asigna posesión. |
| **Equipos rojo / azul** | Ultimate usa las etiquetas globales `warland_red` y `warland_blue` (rojo tiene prioridad si hay ambas). En fútbol, el equipo oficial sale de la membresía (D11). |
| **Marcador global** | Marcador del mundo anterior a los partidos por cancha (`warland:soccer_red_score`, `warland:soccer_blue_score`). Se conserva hasta una migración explícita (D4). |
| **Caño** | Tiro bajo y centrado ante un rival cercano, con probabilidad según la fuerza. Si falla o no se cumple, hay bloqueo normal. |
| **Efecto** | Curva aplicada según el giro de cámara durante la carga. Componente compartido; físicas propias por deporte. |
| **Dummy** | Entidad de prueba `warland:test_dummy` que simula un jugador pasivo (rojo, azul o neutro) para pruebas con una sola persona. No es un jugador real: no puntúa, no participa en sesiones ni partidos, y solo es reconocida por las reglas cuando su interruptor de pruebas está activo (D14). |
| **Herramientas de prueba/desarrollo** | Menú **separado** del menú deportivo. Contiene el dummy y los interruptores de desarrollo. |
| **Interruptor de desarrollo** | Ajuste persistente del mundo, en el menú de desarrollo, que activa o desactiva un cambio de un lote (D9). |
| **Posesión** | En Ultimate, aún sin modelo único (ver sección 5). |

## 3. Decisiones tomadas

D1 a D7 se acordaron el 11 de noviembre de 2026 a partir de propuestas aceptadas por el usuario. D9 a D13 se aprobaron junto con el diseño del Lote A. D12 (ajustada) y D17 se aprobaron tras la ronda del Lote A. Pueden revisarse, pero **no se revisan por iniciativa de Codex**.

**D1. Posesión en Ultimate.** Mientras no exista identidad real de disco, la posesión es el **disco seleccionado de un participante de la sesión**. La identidad de un disco oficial único solo se desarrollará si las pruebas lo exigen.

**D2. Qué jugadas cuentan para un partido.** Solo las de participantes unidos al partido. Lo demás es práctica y no suma marcador.
*Estado:* en fútbol, implementado y confirmado en el Lote A para no miembros y práctica (ver D11 y D12). En Ultimate sigue pendiente (Lote C).

**D3. Canchas solapadas y centros no verificables.** No se elige cancha por proximidad. Con dos canchas elegibles solapadas, se avisa y se suspenden altas y goles ambiguos, conservando ambos registros. Si un centro no es verificable (ausente o chunk descargado), se conservan los datos y no se permiten altas, cambios de equipo ni partidos nuevos en él. Hasta entonces `nearestCenter` (distancia horizontal) queda como está.

**D4. Marcadores históricos.** **Copiar, no mover.** El original se conserva como archivo de solo lectura. La migración es explícita y reversible. Nunca se asigna un marcador antiguo a una cancha de forma automática.

**D5. Sesión global antigua de Ultimate.** La decisión aprobada aplica el cierre al activar C. Se confirma el cierre de cualquier sesión mundial activa antes de habilitar el modo por cancha. Se conservan los marcadores históricos y se exige nueva unión explícita. Al volver al modo mundial, la sesión cerrada permanece cerrada. Si se crea otra sesión mundial, se vuelve a cerrar al activar C. Si falla guardar el modo después del cierre, se consulta el estado confirmado y se permite reintentar. [Diseño aprobado](diseno_lote_c.md).

**D6. Práctica frente a partido.** Práctica es todo lo que ocurre fuera de un partido iniciado y **nunca toca marcadores**. Debe poder usarse sin crear equipos ni iniciar partido.

**D7. Disco caído.** Repetir la prueba con lista explícita de casos: práctica, con equipos y repetición.

**D8. Congelación de reglas nuevas: levantada.** El usuario levantó la congelación el **12 de noviembre de 2026** y la pausa del desarrollo general el **13 de noviembre**. Levantar no equivale a validar. Un ítem pasa a «Hecho» solo cuando el usuario lo nombre y el escenario correspondiente conste como «Pasa». **Codex no levanta ni reimpone la congelación por su cuenta.**

**D9. Red de seguridad para lotes grandes.** Cada cambio incompatible se entrega detrás de un **interruptor de desarrollo** con la ruta anterior, que reproduce la versión base declarada del lote. Va en el menú de desarrollo separado.
- **El valor por defecto lo decide el usuario en cada lote.** En el Lote A fue **activado**, porque cada ciclo de prueba usa un mundo nuevo y los ajustes se pierden.
- Apagar no deshace lo ya ocurrido.
- Los diagnósticos son opcionales, apagados por defecto y separados de los avisos esenciales.
- Si una parte del lote es de alto riesgo, se aísla con un interruptor propio.
- La única excepción de interfaz respecto a la versión base es el propio control de desarrollo.
- **Los interruptores son temporales.** Se retiran solo tras validar todas sus ramas y con la **aprobación expresa del usuario**, en una versión posterior con guion de regresión. Se conservan membresías, seriales y marcadores; se leen los valores antiguos durante la transición y no se borran propiedades históricas automáticamente. El diagnóstico puede conservarse como herramienta independiente. D9 sigue vigente para los lotes futuros.
- **A2 (1.10.37).** Por instrucción del usuario, «Equipos por partido de fútbol», «Puntuación solo de miembros» y «Duración y marcador de fútbol» funcionan de forma permanente y sus controles están ocultos. Se leen los ajustes históricos y se aplica el modo activo aunque estuvieran en `false`. El código de las rutas anteriores y los datos históricos se conservan. Su retirada sigue pendiente de una ronda con los controles ocultos y de aprobación expresa.

**D10. Guion de prueba por lote.** Cada lote grande incluye un guion único con resultado por escenario, versión y dispositivo, y distingue dummy de jugadores reales. Pasar las pruebas automáticas **no** lo da por validado. En los casos con rechazos, se anota el texto exacto del aviso y qué había cerca.

**D11. Equipos de fútbol por partido (Lote A).**
- Una membresía corresponde a deporte, dimensión, centro y serial del partido.
- Una persona pertenece como máximo a **un partido activo de fútbol**. Unirse a otro sustituye la afiliación, con confirmación.
- Equipo y membresía se conservan al desconectar y recargar; la lista indica quién está desconectado. Terminar el partido libera a sus miembros.
- Estar físicamente en la cancha no une al partido. El iniciador no se une automáticamente: se le ofrece unirse (rojo, azul o no ahora) tras iniciar.
- Las etiquetas globales pasan a ser **color de práctica**: sirven para comparar jugadores y dummies, sin membresía ni puntos. Ninguna etiqueta crea membresía al actualizar.
- Con C apagado, Ultimate usa las etiquetas globales y la sesión mundial. Con C activo, emplea afiliación y equipo por partido, independientes de fútbol.
- La camiseta sigue el color de la etiqueta global y puede no coincidir con el equipo del partido. Los uniformes por equipo quedan para otro lote.

**D12. Puntuación, autoría y avisos en fútbol.**
- Solo suma una jugada con último contacto verificable de un miembro de ese partido. La práctica y las intervenciones ajenas no alteran marcadores.
- Un autogol válido suma al equipo del lado de la portería. La falta de autoría comprobable **no** asigna un gol por proximidad.
- Un toque de dummy invalida la autoría para puntuar, pero no impide caño, rebote ni recepción de prueba.
- **Detección de contacto.** Se conserva la huella cuando el tramo del balón evita las cajas de contacto verificables de cuerpo y cabeza. Se invalida ante un cruce de caja sin contacto atribuible, un fallo de lectura o varios candidatos incompatibles. **Una variación de velocidad no basta** para decidir quién tocó. Desde 1.10.37 el semiancho horizontal se fija en **0,60 bloques** por decisión del usuario. El selector se retiró y el diagnóstico conserva el valor, la entidad, la distancia y el motivo cuando están disponibles.
- **Caño:** si el balón no toca al rival, se conserva al tirador verificado; con contacto real o incierto, se aplica D12.
- **Saque directo del portero:** se limpia únicamente con un toque verificable de otra persona por cualquier vía; un toque verificable del atacante posterior **habilita el gol**. La cercanía o un caño sin contacto no lo limpia.
- **Avisos:** cada cruce produce una única decisión (gol o rechazo con motivo). **Ningún rechazo queda sin aviso cuando hay destinatario**: al actor o, sin actor identificable, a los miembros conectados y a quienes tengan el diagnóstico. Se agrupan duplicados del mismo cruce; no se suprime una jugada distinta. Si falla el marcador, se comunica resultado incierto. Se implementa la versión mínima que cumpla esta regla.
- **Cruce en A2.** Las pruebas locales cubren el paso completo hacia la portería en un tramo inferior a 0,06 bloques, el rearme tras rechazo, la cadena de toques y el saque. En ellas, sacar el balón hacia el campo conserva el marcador. Falta repetir los casos en Bedrock.

**D13. Línea base de equivalencia.** El Lote A usó 1.10.32 y el dummy usó 1.10.24. En el Lote B, apagar el interruptor devolvía duración, cierre automático y presentación a la base 1.10.33, con las correcciones de autoría de A1 activas. La base aprobada de C es 1.10.37 para fútbol y Ultimate global con C apagado.

**D14. Dummy de pruebas.**
- Es una herramienta de pruebas, no un jugador. Queda excluido de listas, membresías, sesiones, partidos y marcadores.
- Es **atravesable** (el usuario lo aceptó). Su vencimiento de conteo en Ultimate no transfiere el disco. Su receptor simulado no puntúa ni realiza el saque.
- Las apariencias son fijas por tipo. Los dummies creados desde el menú reciben su etiqueta de equipo; los creados con huevo, no.

**D15. Protección de cancha.** Las baldosas, porterías y bloques de la zona protegida resisten explosiones y roturas. El control de acceso **expulsa sin eliminar ni trasladar objetos** a quien lleve u obtenga objetos ajenos al deporte. Se permiten botas, guantes, balones y discos del addon y los menús deportivo y de pruebas. La etiqueta `warland_field_editor` exime al editor.

**D16. Conteo de Ultimate.** Obligatorio en partido, de 10 s, visible para atacante y defensor, con consecuencias. Se eliminó su ajuste. En práctica no se activa. Implementado desde 1.10.24; sustituye al antiguo conteo orientativo. En la ronda del Lote A, el conteo, la transferencia y la puntuación funcionaron correctamente (**Confirmado**); sigue pendiente validar cambio de defensor, pausa e inventario lleno.

**D17. Duración y marcador de fútbol (Lote B).**
- Duración por partido, elegida en la ficha antes de iniciar: **1 minuto (prueba)**, 5, 10, 15 o 20 minutos, o **sin límite** (cierre manual, como hasta ahora). Por defecto 10. Empate permitido. El marcador empieza a cero.
- El reloj arranca al confirmar el inicio. Al llegar a cero, el partido finaliza **una sola vez**, bloquea nuevas puntuaciones de ese serial, anuncia el resultado y libera a sus miembros sin tocar otros partidos.
- El reloj mide con `Date.now()` y guarda el tiempo restante cada 20 ticks. Al cargar, toma nuevas referencias para reanudar desde el punto guardado. Se espera que el tiempo permanezca pausado con el mundo o servidor cerrado. Sigue pendiente confirmarlo en Bedrock, así como la recuperación tras una caída. Los partidos antiguos sin duración siguen hasta el cierre manual. La operación de cierre es idempotente por serial.
- **Marcador visible.** `Rojo 2 - 1 Azul · 07:35` en la barra de acción para miembros conectados dentro del área de su cancha más un margen. Las cargas y los avisos urgentes tienen prioridad. El resto de jugadores usa la ficha. El dummy queda excluido. La salida del área, la prioridad y la convivencia con Ultimate siguen pendientes de prueba en juego.
- **Control de duración y marcador.** En B, apagarlo pausaba el tiempo guardado y devolvía los nuevos partidos a cierre manual. Desde A2 funciona de forma permanente según D9. El diagnóstico sigue disponible por jugador y apagado por defecto.

**Decisiones anteriores que siguen vigentes:**
- El marcador global se mantiene hasta una migración explícita (D4).
- El desplazamiento es una **adaptación aproximada**: aún no identifica un disco oficial único ni detecta pérdidas de posesión.
- Fuera de juego y faltas están simplificados y no cubren todas las infracciones.
- La dirección del cabezazo es una mejora pendiente de diseño (`diseno_cabezazo.md`); no se cambia en el Lote B.

## 4. Limitaciones conocidas de Bedrock y del entorno

Solo lo observado en las pruebas o en el código. No hay aquí documentación general de la API.

- **Orden de eventos de uso variable.** `itemUse`, `itemStartUse` y los eventos de suelta/finalización pueden llegar en distinto orden, tarde o no llegar, según plataforma. Observado: el saque del portero se disparaba en torno al 22 %; la potencia llegaba sola al 100 %; hubo un primer evento de uso retrasado que hubo que ignorar. El saque y la carga del portero hoy funcionan (**Confirmado**, también con dos jugadores).
- **Lecturas de inventario que pueden fallar.** Una lectura indisponible no debe tratarse como ausencia del objeto (**Código**).
- **Estado temporal en memoria.** `flights` y `pending` no sobreviven a una recarga o desconexión. Un vuelo se elimina al superar 400 ticks (**Código**).
- **Persistencia.** Pivote y sesión usan propiedades dinámicas; el caché es temporal. Guardar identificadores y esquema versionado, no referencias de entidad entre sesiones (**Código**). La afiliación del Lote A sobrevivió a desconexión y recarga (**Confirmado**).
- **Escritura de estado del mundo.** `WorldState.set` conserva escrituras pendientes en memoria y puede devolver sin confirmar persistencia (**Código**). Una escritura confirmada por lectura no garantiza durabilidad tras una caída súbita. El límite de tamaño de una propiedad y el rendimiento están **por confirmar**.
- **Reloj.** `Date.now()` mide el tiempo transcurrido entre comprobaciones de 20 ticks. En A2 se usa el avance estimado de la simulación si el tiempo de pared retrocede o difiere del tiempo estimado por al menos dos segundos. Una pausa larga y un salto hacia delante pueden ser indistinguibles. Las pruebas locales simulan cierre, recarga y saltos del reloj. Falta verificar la recuperación en Bedrock. [Registro de pruebas](CHANGELOG_PRUEBAS.md).
- **Identidad del jugador.** `Player.id` fue estable entre desconexión y recarga en la ronda del Lote A (**Confirmado** en ese caso). Otros escenarios están por confirmar.
- **Contactos del motor.** Los contactos automáticos del motor o de proyectiles quizá no emitan un evento atribuible a un jugador (**Por confirmar**). Las cajas son aproximadas. A1 aporta resultados para roce y caño. A2 debe comprobar que se rechaza un gol cuando el último toque real es de un no miembro o de un dummy. La persistencia de datos en la entidad del balón tras descargar o recargar también está por confirmar.
- **Recogida no atómica.** En recepciones y recogidas se elimina la entidad antes de `giveDisc`; si la entrega falla, no hay reversión demostrada. Riesgo **no confirmado en juego**.
- **Chunks descargados.** Las fichas y la comprobación del centro pueden verse afectadas por zonas no cargadas. Escenario aún no probado.
- **Gravedad del motor.** El tiro con efecto conserva la gravedad del motor; no se simula toda la trayectoria. Falta medir el recorrido real en Bedrock.
- **Modelos y equipables.** La jerarquía de equipables con huesos del jugador se implementó, pero su resultado visual y táctil solo se ha confirmado en pruebas individuales. Las camisetas siguen la etiqueta del equipo global, no el equipo del partido.
- **Colisión del dummy.** Un jugador puede atravesarlo (**Confirmado**).
- **Pendiente de confirmar:** qué otras APIs o comportamientos difieren entre PC y móvil. Se rellenará con las rondas de prueba.

## 5. Riesgos y problemas ya identificados

**Ultimate mundial**, según el análisis inicial de `diseno_posesion_ultimate.md`

1. Cinco mecanismos responden por separado a «quién tiene el disco»: inventario completo, ranura seleccionada, datos del proyectil, `pullTeam` y `stillHasDisc`. Ninguno identifica conjuntamente disco, titular y partido.
2. El desplazamiento usa cualquier disco del inventario, mientras D1 habla del disco seleccionado de un participante. Pendiente de alinear.
3. Una recepción o recogida ajena al partido puede afectar a un saque pendiente global.
4. `stillHasDisc` comprueba el color del disco en cualquier ranura, no su identidad.
5. El disco caído no determina la salida ni el siguiente equipo.
6. **Fallo abierto:** el usuario reportó un pivote en el área que desapareció tras rehacer el partido, y dudas sobre puntos y cambio de extremos. No consta resolución. Es relevante para el Lote C.

En C, el pivote usa la afiliación, la cancha y el serial propios. Su comportamiento real sigue pendiente de ronda. La revisión de 1.10.38 reprodujo un fallo de puntuación aérea en `UltimateFieldPlay.ts`, líneas 226–231. Al recibir con la bota seleccionada, el disco entra en otra ranura y el punto se rechaza al aterrizar. El mismo caso conserva el disco y suma en el modo mundial. Las pruebas de C colocan el disco en la ranura seleccionada y omiten esta variante.

**Fútbol, antecedentes de A1 y A2**

7. **Roce sin toque:** `invalidateUncertainContact` (`SoccerTouch.ts`) invalidaba la huella si otra entidad estaba a 0,9 bloques o menos, sin comprobar contacto real. Confirmado por el usuario: un gol que roza a un jugador no cuenta.
8. **Caño:** se registraba el contacto sobre el rival atravesado aunque no tocara el balón. Confirmado por el usuario: el gol del caño no contaba.
9. **Saque del portero y toque de un compañero:** no sumó, y en un segundo intento no hubo aviso. La causa exacta no está demostrada. La pista más plausible es que, tras un rechazo, el gol se desarma y solo se rearma al salir de la línea.
10. El caso de autor desconocido tras recargar quedó no concluyente en A y sin probar en A1. A2 incluye una receta con `reload` desde la consola.
11. El toque posterior del atacante habilita un gol cuando es verificable y se cumplen las demás condiciones de D12. Sigue por comprobar que cuenta al cruzar lentamente la raya tras el saque.
12. **Fallos simulados en A2.** Si fallan los avisos personales y el aviso general, el rechazo queda en consola. Si falla liberar miembros, puede retirarse el reloj sin reintentar la limpieza. Si falla el anuncio de fin, se conserva el reloj a cero y se reintenta. Se registraron para corregirlos por separado. [Registro de pruebas](CHANGELOG_PRUEBAS.md).

## 6. Convenciones

- **Idioma:** español en toda la documentación.
- **Estados** (`PLAN_DESARROLLO.md`): Por hacer, En desarrollo, Por validar, Hecho.
  - *Hecho* exige confirmación en juego, que el usuario lo nombre y **ninguna** validación pendiente.
  - *Por validar* es todo lo implementado «para prueba» o con validaciones pendientes.
  - Lo bloqueado por una decisión sin resolver se marca **Por hacer (bloqueado por decisión)** y nombra la decisión.
- **Registro de pruebas:** siempre dispositivo, versión de Minecraft, versión del addon, resultado y vídeo si existe. En un rechazo, el texto exacto del aviso.
- **Etiquetas de confirmación** en cada línea del plan: `[ind]` individual, `[multi]` multijugador, `[PC]`, `[móvil]`.
- **Historial y feedback** van en `CHANGELOG_PRUEBAS.md`, no en el plan. En «Ítems ambiguos» solo van **dudas reales**, no feedback ni decisiones ya tomadas.
- **No renombrar** archivos referenciados desde otros documentos. Si mueves algo, actualiza los enlaces.
- **Identificadores existentes:** etiquetas `warland_red`, `warland_blue`, `warland_field_editor`; entidades `warland:test_dummy`, `warland:frisbee_dropped`; propiedades `warland:soccer_centers_*`, `warland:soccer_red_score`, `warland:soccer_blue_score`, `warland:ultimate_*`, `warland:ultimate_pull_team`; menú `warland:sports_menu`; `/function warland_sports/help`. La lista completa sigue por confirmar.
- **Herramientas de prueba.** El menú separado incluye el dummy, el diagnóstico de fútbol por jugador y el interruptor de C apagado por defecto. Con C activo ofrece su diagnóstico. Los tres controles de A y B siguen ocultos según D9.
- **Cada lote** entrega su guion de prueba y actualiza el plan con ítems «Por validar» (D10).
- **No inventes resultados de prueba** ni marques nada como validado sin evidencia.
- **No edites este archivo.** Si detectas un error o algo desactualizado, anótalo en «Ítems ambiguos» y propón el texto al usuario.

## 7. Trabajo en curso y previsto

- **Entregas separadas.** A1 (1.10.34) corrigió la autoría y permitió calibrar márgenes. B (1.10.36) entregó duración, reloj, cierre y marcador. A2 (1.10.37) corrige la raya y reúne la regresión de A1/B con la activación permanente de las reglas de fútbol. [Guion A1](PRUEBA_LOTE_A1.md) · [Guion B](PRUEBA_LOTE_B.md) · [Guion A2](PRUEBA_LOTE_A2.md).
- **Auditoría de arquitectura.** Carga, efecto, reserva de objetos, equipos por etiquetas y almacenamiento inyectable se reutilizan. La membresía por partido, la autoría y el reloj de A/B tienen reglas específicas de fútbol. La auditoría de 1.10.36 identificó el ciclo `SoccerField` ↔ `SoccerTouch` y el acoplamiento de reglas con adaptadores de Bedrock. [Auditoría](auditoria_arquitectura.md).
- **Lote C implementado en 1.10.38 y por validar.** Incluye el registro y membresía compartidos y la extracción de `FieldRegistry` que rompe el ciclo de fútbol. Su control empieza apagado, D5 se aplica al activarlo y el reinicio global queda bloqueado mientras C está activo. La revisión mantiene abierto el fallo de recepción aérea descrito en la sección 5. [Diseño del Lote C](diseno_lote_c.md).
- El contacto compartido, la centralización amplia de constantes y textos y la retirada de rutas antiguas se posponen. Las correcciones a los fallos de avisos y cierre siguen su propio seguimiento.
- El vestidor individual está disponible desde la 1.10.41. En la 1.10.43 el usuario confirmó el control de entrada a la cancha. La prioridad del estadio es proteger frente a rotura y colocación manuales. [Alcance y referencias](REVISION_ESTADIO_1.10.43.md)
- **Cabezazo.** El diseño preliminar compara cámara, movimiento, preparación explícita y reflexión. La elección sigue pendiente. [Diseño del cabezazo](diseno_cabezazo.md).

## 8. Lo que este documento no sabe

- Si existen limitaciones de la API de Bedrock distintas de las observadas arriba.
- La lista completa de etiquetas, funciones e identificadores del addon.
- Qué ocurre en canchas con chunks descargados o centro retirado.
- Si las cajas de contacto del Lote B reproducen bien los contactos reales del motor, y si el reloj conserva el tiempo en caídas bruscas.

Si necesitas alguno de estos datos para una tarea, **no lo supongas**: anótalo como duda.
