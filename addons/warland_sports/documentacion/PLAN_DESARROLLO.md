# Warland Sports: plan y seguimiento

La **1.10.46 de taquillas y camisetas** es la descarga oficial. El servidor de pruebas usa la **candidata 1.10.50**, con las seis señales deportivas en juego y el dash activo en práctica y partidos. [Prueba de los sonidos](warland_sports_manual.md#probar-los-sonidos-en-la-11049) [Controles del dash](warland_sports_manual.md#dash-en-práctica-y-partidos). [Prueba individual de la 1.10.47](PRUEBA_PRESENTACION_1.10.47.md) [Paquete de prueba y recorrido individual](PRUEBA_TAQUILLAS_CAMISETAS_1.10.46.md) La ronda de **A2 y C** figura en el historial de pruebas. [Historial de versiones](HISTORIAL_VERSIONES.md) · [Guion de la 1.10.39](PRUEBA_1.10.39.md) · [Decisiones del proyecto](REFERENCIA_PROYECTO.md) · [Historial de pruebas](CHANGELOG_PRUEBAS.md)

**Ronda de la 1.10.45.** El usuario detectó daño al detonar TNT por fuera del estadio. La corrección protege todos los bloques alcanzados por una explosión cercana. El daño de TNT lejana sigue activo. [Resultados de Bedrock](PRUEBA_PROTECCION_CANCHA.md)

**Prioridades visuales acordadas el 30 de noviembre de 2026.** El usuario aprueba el aspecto de la cancha con los vestuarios, incluidas las líneas y las texturas del terreno. El usuario aprobó las camisetas. El usuario también aprobó el acabado final de las taquillas. El usuario aprobó desarrollar las tres mejoras de presentación para probarlas individualmente. La 1.10.47 incluye las guías, el banco y el selector de sonidos personales. [Registro de la revisión](CHANGELOG_PRUEBAS.md#revisión-visual-del-30-de-noviembre-de-2026)

**Ronda abierta de la 1.10.44.** Probar la protección contra rotura y colocación manuales en los dos estadios. El usuario confirmó el acceso al campo y el cofre de Ender en la 1.10.43. [Diagnóstico, alcance y pruebas](REVISION_ESTADIO_1.10.43.md)

**Pausa acordada el 27 de noviembre de 2026.** Las pruebas y el desarrollo de mecánicas de fútbol y Ultimate se retomarán cuando el usuario tenga con quién probar. Quedan pendientes los escenarios abiertos de A2 y C y la recepción y el lanzamiento del disco con jugadores reales en la 1.10.40. El vestidor individual se entregó en la 1.10.41. El estadio exterior y las marcas de cancha se entregaron en la 1.10.42. La 1.10.43 añade la creación completa con una función y dos estadios listos para probar. El usuario autorizó una excepción para el dash compartido en práctica. La comodidad del dash ajustado pasó en prueba individual en celular y PC con Bedrock 1.26.66. El usuario dio por finalizada la prueba del dash en práctica y partidos en la 1.10.50. [Diseño, prioridades y criterios de prueba](VESTIDOR_Y_DASH.md) · [Publicación y limpieza de versiones](../servidor_pruebas_bedrock/LEEME_WARLAND.md#publicación-de-warland-sports-y-retirada-de-versiones)

**Congelación de reglas nuevas (D8):** levantada expresamente por el usuario el 12 de noviembre de 2026 para continuar el desarrollo. La ronda conserva pruebas pendientes y fallos conocidos; levantamiento no equivale a validación. Un ítem pasa a «Hecho» solo cuando el usuario lo nombre y el escenario correspondiente conste como «Pasa». El análisis de posesión sigue siendo una propuesta. Ver [registro de pruebas](CHANGELOG_PRUEBAS.md).

**Pausa del desarrollo general:** levantada expresamente por el usuario el 13 de noviembre de 2026. Se retoma el plan del addon; las pruebas y fallos pendientes conservan su estado.

Estados: **Por hacer** (sin implementar); **En desarrollo** (implementación abierta); **Por validar** (implementada con comprobaciones pendientes); **Hecho** (confirmada en juego y sin validaciones pendientes). Las versiones se indican cuando constan; si se omiten, el historial no precisa la versión inicial o no es aplicable. Las etiquetas indican confirmaciones en juego: [ind] individual, [multi] multijugador, [PC] y [móvil]. «Sin confirmaciones registradas» indica que no consta ninguna de esas etiquetas. Cuando una línea agrupa varias funciones, la etiqueta solo cubre la parte expresamente identificada como confirmada.

## Prioridad 1: controles, físicas y pruebas reales

- **Hecho · Dash en práctica y partidos (1.10.50).** El usuario confirmó que el movimiento se siente cómodo en ambos modos y aprobó su funcionamiento actual. [Resultado de la prueba](VESTIDOR_Y_DASH.md#dash-en-partidos-desde-la-11050)

- **Por validar** — Carga y barra de potencia de ambos deportes. Confirmadas individualmente y por el usuario con dos jugadores, uno en PC y otro en móvil, para balón y disco, con cargas del 20 %, 60 % y 100 %. Aceptación: cargas corta, media y máxima en PC y móvil, con dos jugadores, sin pérdida ni duplicación. Confirmación: [ind] [multi] [PC] [móvil].
- **Por validar** — Curvatura compartida, recto y martillo. Confirmados individualmente; aceptación: ambos sentidos, fuerza y comodidad móvil/PC sin perjudicar el tiro recto. Confirmación: [ind].
- **Por validar** — Reserva y restauración del objeto al lanzar. Aceptación: fallos y reintentos sin duplicar ni perder balón o disco, en ambas plataformas. Confirmación: sin confirmaciones registradas.
- **Por validar** — Caño, bloqueos y rebotes de fútbol. Caño confirmado individualmente; en multijugador el usuario lo percibe poco frecuente. Probabilidad aumentada en 1.10.22, pendiente de probar en juego. Aceptación: rival presente, distintas potencias, con y sin efecto, sin atravesar cuando no corresponde. Confirmación: [ind] [multi] [PC] [móvil] para el comportamiento anterior.
- **Por validar** — Portero: recoger en ambas áreas, colocar mirando al suelo y lanzar con carga; mapeo para cancha automática, versiones 1.8.0–1.9.1 y ajustes posteriores. Confirmado individualmente; el usuario también confirma que la carga del portero funciona con dos jugadores, uno en PC y otro en móvil, con cargas del 20 %, 60 % y 100 %. Aceptación: cargas corta/media/máxima, dos jugadores, PC y móvil, balón sobre línea y salto, sin duplicados. Confirmación: [ind] [multi] [PC] [móvil].
- **Por validar** — Restricciones del portero y origen del balón retenido. Confirmadas individualmente; aceptación: manos solo en área propia, sin colocar/lanzar en otra área y sin gol directo de mano, con rival. Confirmación: [ind].
- **Por validar** — Conducción y aviso de control de fútbol; mejora posterior a 1.9.1. Confirmados individualmente, incluida desaparición del aviso; aceptación: disputa, pérdida y recuperación del balón con dos jugadores en PC/móvil. Confirmación: [ind].
- **Por validar** — Disputa automática y robo durante la carga. Aceptación: rivales, compañeros, cambio de posesión, carga interrumpida y obstáculos sin teletransportes ni bloqueos. Confirmación: sin confirmaciones registradas.
- **Por validar** — Trayectorias y colisiones en terreno plano, desniveles y bloques parciales. El usuario confirma que las cargas funcionan en montañas, planicies y bioma nevado con dos jugadores, uno en PC y otro en móvil; con dos capas de nieve el disco queda oculto, pero el usuario confirma que se localiza con el aviso y se recoge; faltan comprobar los demás bloques parciales. Aceptación: aterrizaje y recogida coherentes sin modificar la cancha en PC y móvil. Confirmación: [multi] [PC] [móvil] para las cargas en los terrenos indicados.
- **Por validar** — Equipamiento en primera y tercera persona. El usuario confirmó que las botas y todos los modelos se ven bien sujetos al cuerpo. Quedan por desglosar las variantes, las vistas y los movimientos por plataforma.
- **Por validar** — Balón 3D suministrado y giro reducido. Diseño y movimiento aprobados individualmente; aceptación: escala, textura y giro en ambas plataformas y durante multijugador. Confirmación: [ind].
- **Por hacer** — Registrar problemas reproducidos y repetir las pruebas tras corregirlos antes de ampliar reglas; aceptación: resultado, versión, dispositivo y vídeo cuando exista. Confirmación: sin confirmaciones registradas.
- **Por validar** — Protección de cancha y objetos deportivos: en 1.10.31 el usuario confirma protección de la cancha y control de acceso, pero reporta que el cristal se rompe. En 1.10.32 marca «Pasa» y confirma que el cristal ya no se rompe y que las flechas y la caña no afectan al balón ni al disco. Ver [prueba de protección](PRUEBA_PROTECCION_CANCHA.md). Confirmación: [PC] [móvil] para los resultados indicados.

## Prioridad 2: organizador de partidos compartido

- **Hecho** — Lote B, 1.10.36: selector de duración, finalización única, anuncio y liberación de miembros. Relojes independientes y marcador visible por cancha. Confirmado en los casos 1, 2, 6 y 7 de la [prueba B](PRUEBA_LOTE_B.md), con el alcance indicado. Confirmación: [PC] [móvil].
- **Por validar** — Lote B/A2: pausa y recuperación con el mundo o servidor cerrado, salto del reloj del sistema y recarga. La ronda B reportó pausa por interruptor y continuidad durante desconexión de un jugador. Falta aislar parada del mundo y recuperación de sus puntos de control. Ver [prueba A2](PRUEBA_LOTE_A2.md).
- **Por validar** — Lote B/A2: salida del área del marcador, prioridad de carga y avisos, coexistencia con Ultimate. La ronda B confirmó independencia del marcador y tiempo por cancha. Estas tres comprobaciones no constan por separado. Ver [prueba A2](PRUEBA_LOTE_A2.md).

- **Por validar** — Equipos por etiquetas, práctica, guías, iconos y navegación del menú; controles separados en 1.10.15, iconos nuevos en 1.10.16. La confirmación parcial del menú anterior incluye los iconos de camiseta. Falta ratón/tacto, selección en ambos deportes e iconos nuevos. Confirmación: [ind].
- **Por validar** — Consulta de centros registrados, fichas y coordenadas; 1.10.11–1.10.12. Consulta del centro confirmada; falta PC/móvil y zonas descargadas. Confirmación: [ind].
- **Por validar** — Referencia personal de cancha, orientación y zonas de ataque; 1.10.17. La ruta entre dos estadios y su persistencia tras reconectar pasaron en móvil con Bedrock 1.26.66 y el addon 1.10.47. Quedan pendientes otra dimensión, PC y los cambios de lado de un partido. [Resultado individual](PRUEBA_PRESENTACION_1.10.47.md#orientación-hacia-la-cancha-guardada). Confirmación de la ruta y la reconexión: [ind] [móvil].
- **Por validar** — Sesión global Ultimate, lista de participantes y marcador/anuncio global; 1.10.18–1.10.20. El usuario confirma que el marcador conserva el resultado al finalizar; faltan participación, salida, desconexión y recarga. El marcador puede incluir jugadas ajenas a la sesión. Confirmación parcial: [multi] [PC] [móvil].
- **En desarrollo** — Partidos de fútbol por cancha y estado compartido por dimensión, centro y deporte; base 1.10.21. El usuario confirma marcadores independientes al anotar en cada cancha y conservar sus resultados tras finalizar; también confirmó el equipo global anterior al cambiar de cancha. El usuario confirma aislamiento de equipos, desconexión y recarga en 1.10.33; quedan pendientes centros no verificables y correcciones de autoría. Confirmación del comportamiento anterior: [multi] [PC] [móvil].
- **Hecho** — Lote A: lista de jugadores con equipo e indicador de desconectado; unirse, salir, cambiar equipo y pertenecer a un solo partido. Usuario confirma los casos 1, 2 y 8 en 1.10.33. Confirmación: [multi] [PC] [móvil].
- **Hecho** — Lote A: cierre libera miembros, persistencia al desconectar y recargar, y dos partidos simultáneos con marcadores independientes en los casos confirmados. Confirmación: [multi] [PC] [móvil].
- **Hecho** — Lote A: rechazo con aviso de gol de no miembro y práctica, dummy fuera de lista y tres modos de interruptores en los casos confirmados. Confirmación: [multi] [PC] [móvil].
- **Por validar** — Lote A: autoría, caño, proximidad y saque del portero; hay rechazos legítimos y un rechazo sin aviso. Caso de autor desconocido tras recarga no concluyente; centro descargado o retirado sin probar. Confirmación parcial: [multi] [PC] [móvil]. Ver [diagnóstico](diagnostico_lote_a.md).
- **Por validar** — Lote C, 1.10.38. Incluye caracterización de 1.10.37, extracción del ciclo y contrato compartido, partidos y afiliación por cancha, objetivos, saque, pivote, conteo y marcador. C empieza apagado. Contacto, textos/constantes y retirada de rutas antiguas quedan para después. Ver [diseño](diseno_lote_c.md) y [guion en Bedrock](PRUEBA_LOTE_C.md).
- **Por validar** — Aislamiento de Ultimate, saques, posesión y equipos por partido; base 1.10.21. D2, D5 y D6 quedan aplicados en C y pendientes de comprobación en Bedrock. Aceptación: dos partidos no comparten equipo, puntos, dirección ni saque y sobreviven a recarga; preservar práctica y datos anteriores. Confirmación: sin confirmaciones registradas.
- **Por hacer** — Migración explícita y reversible de marcadores históricos, y resolución de canchas solapadas; diseño documentado, implementación pendiente. Aceptación: ninguna asignación automática ambigua y recuperación del estado anterior. Confirmación: sin confirmaciones registradas.
- **Por validar** — Configurar puntos objetivo de Ultimate en C (5, 10, 15 o sin límite). Aceptación: valor visible y aplicado solo al partido elegido. Confirmación: sin confirmaciones registradas.
- **Por validar** — Marcador y objetivo de Ultimate visibles en C. Aceptación: información legible en móvil y PC, aislada por cancha. Confirmación: sin confirmaciones registradas.
- **Por hacer** — Ciclo completo de partido: pausa, reinicio y resultado aislados; inicio y fin parciales en 1.10.18/1.10.21. Pendiente de aplicar D2, D5 y D6; la congelación D8 fue levantada por el usuario. Aceptación: cada acción afecta solo al partido elegido y no interrumpe la práctica exterior. Confirmación: sin confirmaciones registradas.
- **Por validar** — Modo práctica sin iniciar partido. Confirmada individualmente para desplazamiento; falta coexistencia con partidos y canchas simultáneas. Confirmación: [ind].

## Prioridad 3: fútbol

- **Por validar** — 1.10.39: gol conducido al superar el borde pintado, roce diagonal con trayectoria estable, caño y rechazo de un desvío ajeno o de dummy. Falta reproducir en Bedrock la jugada exacta reportada a 0,63, con el aviso completo y la trayectoria. [Guion](PRUEBA_1.10.39.md).

- **Por validar** — A1: roce y caño pasaron con 0,45 y 0,60 en la ronda reportada. Con 0,75 se rechazó un roce a 0,63. El caso 5 quedó sin probar por permisos de recarga. Se reportó un cruce perdido en cadena de toques y saque. Ver [prueba A1](PRUEBA_LOTE_A1.md).
- **Por validar** — A2, 1.10.37: cruce completo incluso a baja velocidad, margen de contacto fijo en 0,60, controles A/B ocultos y protección contra saltos grandes del reloj. Probar en Bedrock con el [guion A2](PRUEBA_LOTE_A2.md).

- **Por hacer** — Mejorar dirección del cabezazo; el usuario indica que es difícil dirigirlo en juego. Diseño pendiente. Confirmación del problema: [multi] [PC] [móvil].

- **Por validar** — Patadas con carga, vaselina, cabezazo y efecto. Tiros individuales confirmados; faltan colisiones y equilibrio multijugador. Confirmación: [ind].
- **Por validar** — Atajadas, desvíos, sonidos y mensajes de portero. Guantes, recogida y aviso de área confirmados individualmente; faltan desvíos, salto, sonidos y PC/móvil. Confirmación: [ind].
- **Por validar** — Goles, bandas, córners, saque de meta, fuera de juego y faltas simplificados. Los avisos de banda se confirmaron; faltan destinatario, coordenadas y multijugador. Confirmación: [ind].
- **Por hacer** — Evaluar una marca temporal discreta de reanudación. Confirmación: sin confirmaciones registradas.
- **Por hacer** — Tanda opcional de penaltis para dos o más jugadores, cinco tiros y desempate. Confirmación: sin confirmaciones registradas.
- **Por validar** — Equilibrio del caño y efecto: caño ajustado en 1.10.22 tras feedback multijugador, pendiente de prueba en juego; efecto aún por revisar. Confirmación: sin confirmaciones registradas para el ajuste.

## Prioridad 4: Ultimate Frisbee

- **Por validar** — 1.10.39 con C activo: pivote de recepción al aterrizar, libertad de colocación antes del saque, disco de saque reservado al rival y captura aérea en una ranura distinta. La reserva en suelo es una adaptación de Warland. [Guion](PRUEBA_1.10.39.md).

- **Por validar** — Lanzamiento, recepción, curva y martillo. Lanzamiento individual y aspecto general confirmados; faltan pases multijugador y PC/móvil. Confirmación: [ind].
- **Por validar** — Puntos, extremos de ataque, saque manual tras punto y bloqueo hasta recibir/recoger. El usuario confirma aviso de cambio de lado y espera del saque contrario tras un punto; faltan comprobar el detalle de ambos equipos, zonas y recarga. Confirmación parcial: [multi] [PC] [móvil].
- **Por validar** — Intercepción, bloqueo de rival y detección continua de trayectoria; 1.10.19. El usuario confirma el bloqueo del marcador y que puede recoger el disco; faltan los casos concretos de intercepción y trayectorias rápidas, cortas, curvas y altas. Confirmación parcial: [multi] [PC] [móvil].
- **Por validar** — Aviso y recogida de disco caído, práctica añadida en 1.10.15. Usuario confirmó correcciones de 1.10.15 y ahora confirma el aviso; faltan detallar práctica, equipos, repeticiones y salidas. Confirmación parcial: [ind] [multi] [PC] [móvil] para los casos comunicados.
- **Por validar** — Conteo fijo de 10 segundos durante el partido: el usuario confirma que atacante y defensor lo ven y que el disco pasa al rival al agotarse. Faltan los casos de cambio de defensor, pausa, inventario lleno y práctica. Confirmación parcial: [multi] [PC] [móvil].
- **Por validar** — Desplazamiento como regla solo para participantes; 1.10.18. Confirmados individualmente entrenamiento libre, bloqueo, regreso, cambio de ranura y salida; faltan otros dispositivos, recarga y multijugador. Confirmación: [ind].
- **Por hacer** — Identificar salidas y determinar equipo que continúa. Pendiente de la ronda y del modelo de posesión. Confirmación: sin confirmaciones registradas.

## Prioridad 5: presentación y experiencia de usuario

- **Hecho · Gabinetes del vestidor (1.10.46).** Cada vestidor del servidor tiene doce puertas de dos bloques con el frente hacia el pasillo. Cada puerta abre el acceso personal de Ender. El usuario confirmó la revisión final tras el ajuste del parpadeo en móvil. [Guion de revisión](PRUEBA_TAQUILLAS_CAMISETAS_1.10.46.md)
- **Por validar · Camisetas visibles por equipo (1.10.46).** Aspecto aprobado por el usuario en la prueba individual. El jugador viste la camiseta roja o azul de su equipo con el torso libre. La comprobación desde la perspectiva de un compañero queda para la ronda multijugador. [Antecedente de los uniformes](diseno_jugadores_por_partido.md)
- **Hecho · Aspecto de la cancha.** El usuario aprobó las líneas, las texturas del terreno y el conjunto de cancha y vestuarios el 30 de noviembre de 2026. Confirmación individual. [Registro de la revisión](CHANGELOG_PRUEBAS.md#revisión-visual-del-30-de-noviembre-de-2026)
- **Por validar** — Menús 1.10.39: buscar, unirse, volver a mi partido, salida individual y finalización confirmada. Herramientas separadas, ayudas por tarea e iconos por acción. Faltan tamaño, foco y legibilidad en PC y móvil. [Inventario de iconos](DISENO_INTERFACES.md#catálogo-de-iconos-de-la-11039).

- **Por validar** — Portada suministrada como icono BP/RP. Comprobar aparición en Minecraft. Confirmación: sin confirmaciones registradas.
- **Por validar** — Barra compartida y confirmaciones. Revisar indicador de efecto y legibilidad en PC/móvil. Confirmación: sin confirmaciones registradas.
- **Por validar** — Texturas del equipamiento deportivo. Aspecto general aprobado individualmente; faltan plataformas, variantes y situaciones multijugador. Ver [dirección gráfica](DIRECCION_GRAFICA.md). Confirmación: [ind].
- **Por validar** — Recordatorio privado de zonas de ataque; 1.10.17. Comprobar claridad y cambios de lado sin modificar la cancha. Confirmación: sin confirmaciones registradas.
- **Por hacer** — Lenguaje visual coherente de equipos, posesión, puntos y reanudaciones. Confirmación: sin confirmaciones registradas.
- **Aprobadas las seis muestras.** El usuario distingue lanzamiento, chute, punto, captura, desvío y falta. También confirmó el gol de fútbol en juego. La 1.10.49 aplica las señales a las jugadas de ambos deportes. Falta escuchar las nuevas asociaciones durante el juego. [Recorrido en cancha](warland_sports_manual.md#probar-los-sonidos-en-la-11049)
- **Por validar · Primeros pasos y banco (1.10.47).** El usuario confirmó las tres guías con los iconos en botones y la explicación arriba. Para el banco se conserva la comprobación del asiento y el acceso a las taquillas en ambos vestidores. [Guion individual](PRUEBA_PRESENTACION_1.10.47.md)

## Herramientas de prueba

- **Por validar** — Fase 0: [auditoría del dummy](dummy/AUDITORIA_DUMMY.md) realizada por lectura de código; alcance y dudas pendientes de revisión. Confirmación: sin confirmaciones registradas.
- **Por validar** — Dummy, Fase 1: el usuario marca «Pasa» en Minecraft 1.26.62, addon 1.10.25 y móvil: confirma huevos, apariencias, persistencia, resistencia a golpes, ausencia de empuje y eliminación por comando; reporta que se puede atravesar al dummy. Confirmación: [ind] [móvil].
- **Por validar** — Dummy, Fase 2: el usuario marca «Pasa» en Minecraft 1.26.62, addon 1.10.26 y móvil: confirma creación y eliminación desde menú, estado inicial y persistencia del interruptor. Reporta orientación lateral y solicita separar las herramientas de desarrollo del menú deportivo. Confirmación: [ind] [móvil].
- **Por validar** — Fase 3: el usuario marca «Pasa» en 1.10.28, Minecraft 1.26.62, móvil y PC: confirma conteo de prueba, bloqueo del disco y balón, caño, interruptor y exclusión del dummy de participantes. El vencimiento conserva el disco. Ver [prueba](dummy/PRUEBA_FASE3.md). Confirmación: [ind] [PC] [móvil].
- **Por validar** — Fase 4: usuario marca «Pasa» en 1.10.29, Minecraft 1.26.62, PC y móvil; confirma seguimiento, patrulla, bloqueo, pases y configuración. En 1.10.30 marca «Pasa» en móvil: velocidad cómoda, interfaz más limpia y detención al apagar el interruptor. Ver [feedback y revisión](dummy/PRUEBA_FASE4.md). Confirmación de 1.10.29: [ind] [PC] [móvil]; de la revisión 1.10.30: [ind] [móvil].

## Referencias del proyecto

- [Manual y estado implementado](warland_sports_manual.md), [auditoría de arquitectura](auditoria_arquitectura.md) e [historial técnico inicial](CHANGELOG_PRUEBAS.md#archivo-arquitectura-inicial).
- [Diseño de partidos por cancha](diseno_partidos_por_cancha.md); [análisis de posesión Ultimate](diseno_posesion_ultimate.md); [guion multijugador](PLAN_PRUEBA_MULTIJUGADOR.md).
- [Guía Ultimate mundial](frisbee_ultimate/ultimate_field_test_guide.md), [cancha de fútbol](soccer/soccer_field_guide.md), [regresión A2](PRUEBA_LOTE_A2.md) y [prueba del Lote C](PRUEBA_LOTE_C.md).

## Ítems ambiguos

### Resueltas por decisiones o referencia

- **Posesión en Ultimate — D1:** mientras no exista identidad real de disco, cuenta el disco seleccionado de un participante de la sesión; un disco oficial único solo se desarrollará si las pruebas lo exigen.
- **Jugadas de partido — D2:** solo cuentan las de participantes unidos al partido; lo demás es práctica y no suma marcador.
- **Canchas solapadas — D3:** impedir el registro o avisar; no diseñar resolución por proximidad. Hasta entonces se mantiene `nearestCenter`.
- **Marcadores históricos — D4:** copiar, no mover; conservar el original como archivo de solo lectura, con migración explícita y reversible y sin asignación automática a una cancha.
- **Sesión Ultimate antigua — D5:** cerrar y confirmar la sesión al activar C. Al volver al mundial la sesión cerrada no se reabre. Las afiliaciones requieren unión nueva y no se migran participantes.
- **Práctica frente a partido — D6:** fuera de un partido iniciado es práctica, nunca toca marcadores y debe funcionar sin equipos ni partido.
- **Aviso de disco caído — D7:** repetir la prueba en práctica, con equipos y con repetición; la cobertura de la prueba anterior sigue sin conocerse.
- **Documento de referencia:** resuelto con [REFERENCIA_PROYECTO.md](REFERENCIA_PROYECTO.md).
- **Lote A — equivalencia y D2/D6:** resuelta por el usuario: ambos interruptores activados por defecto; equipos apagados conserva la lógica 1.10.32, y con equipos activos y puntuación apagada se conserva la puntuación anterior. Los controles de desarrollo son la excepción de interfaz.
- **Lote A — equipo de práctica:** resuelta por el usuario: etiquetas globales como color de práctica, sin afiliación ni puntos oficiales.
- **Lote A — autoría y gol:** resuelta por el usuario: sin gol ante autoría incierta o toque del dummy; se permiten autogoles de miembros. Autor desconocido se comunica a miembros conectados y diagnóstico.
- **Reloj del Lote B y entregas A1/B.** La [referencia](REFERENCIA_PROYECTO.md) recoge `Date.now()` con comprobaciones cada 20 ticks y las entregas separadas A1 (1.10.34), B (1.10.36) y A2 (1.10.37). Sigue pendiente comprobar la recuperación del reloj en Bedrock.
- **Lote B y versión base (D13).** Al apagar el control en 1.10.36 seguían las correcciones de autoría de A1. La equivalencia con 1.10.33 se limitaba a duración, cierre automático y presentación. Desde A2 se aplica D9 con el control oculto y la función activa.
- **Saque del portero y toque posterior (D12).** Un toque verificable de otra persona levanta la restricción del saque directo. El gol queda sujeto a la autoría y al cruce completo. La regresión del cruce lento tras el saque sigue en [A2](PRUEBA_LOTE_A2.md).

- **Decisiones de C:** 5/10/15/sin límite, 10 sugerido y empate manual. Una membresía por deporte y prioridad visual al disco seleccionado. Saque incierto queda pendiente y puede repetirse. Si falla guardar el modo tras el cierre mundial, se conserva ese cierre y se reintenta la activación. Reinicio global bloqueado con C activo. [Diseño aprobado](diseno_lote_c.md).


### Abiertas y diferencias pendientes

- **Medición preliminar BDS sobre 1.10.45, 27/11/2026.** Una ventana sin jugadores y con ocho balones estacionarios registró un intervalo de 8,627 s entre callbacks, coincidente con retrasos del muestreador Python. ¿Se reproduce con el host sin otras tareas y cuál es su causa? No se atribuye al addon ni se corrige código por este dato. Se recomienda repetir bajo condiciones controladas antes de elegir una optimización. [Datos y límites](optimizacion/medicion/informe.md).

- **Referencia y D18 — revisión del optimizador sobre 1.10.44 (27/11/2026).** El encargo exige D18, pero `REFERENCIA_PROYECTO.md` contiene D1–D17 y conserva encabezado 1.10.38; fuente, manifiestos y paquete actual coinciden en 1.10.44. ¿Debe el responsable autorizado formalizar D18 y distinguir la base histórica de la entrega actual? Se aplica el orden indicado por el usuario (contacto, constantes/textos, retirada solo tras validación y aprobación expresa), sin editar la referencia ni reinterpretar resultados en juego. [Evidencia y propuesta](plan_optimizacion.md).
- **Reproducibilidad de la entrega — revisión del optimizador sobre 1.10.44.** Dos empaquetados aislados producen contenido interior idéntico al paquete publicado, pero hashes ZIP distintos por metadatos temporales. ¿Se exige reproducibilidad del archivo completo o del contenido de los packs? Se recomienda normalizar metadatos como paso separado, con caracterización previa. No se modifica el empaquetador ni el paquete actual; [mediciones y alcance propuesto](plan_optimizacion.md).

- **Recepción aérea en C, revisión local de 1.10.38.** Un receptor con la bota seleccionada recibe el disco en otra ranura. Al aterrizar dentro de la zona correcta, `UltimateFieldPlay.ts:226-231` rechaza el punto pese a conservar el disco. La reproducción por eventos de lanzamiento y recepción deja 0 puntos con C y suma 1 en modo mundial. La comprobación de 1.10.39 identifica el disco recibido en cualquier ranura. Pasa localmente por eventos de lanzamiento y recepción con la bota seleccionada. Falta repetirlo en Bedrock.
- **D12 y entrega del aviso:** `SoccerTouch.ts:145-160` captura fallos tanto del envío individual como del mensaje global y, si todos fallan, deja solo un aviso en consola. ¿Cómo debe recuperarse o notificarse el rechazo cuando hay destinatarios conectados pero las entregas fallan, para cumplir la garantía de D12? Es una posibilidad observada en código, no un fallo confirmado en Bedrock.
- **D17 y limpieza al vencer:** `SoccerClockRuntime.ts:52-58` continúa tras un error de `releaseFinished` y puede retirar el reloj sin reintentar esa limpieza. La consulta de membresía deja de devolver los miembros de un partido terminado, pero podrían quedar registros persistentes. ¿Debe reintentarse la eliminación de esos registros y cómo probar el caso sin alterar el cierre único? No hay fallo confirmado en Bedrock.

- **Protección de cancha:** ¿se protegen los límites y objetos colocables especiales en PC y móvil? ¿Qué ocurre al expulsar cerca de canchas colindantes o sin una salida segura?
- **Ultimate y D2/D6:** ¿cómo se aplicarán la pertenencia y la exclusión de práctica de sus marcadores globales en un lote futuro?




- **Dummy y etiquetas:** las apariencias son fijas por tipo. Los dummies creados con el menú reciben la etiqueta correspondiente; los creados con huevos no. ¿Cómo mantener la apariencia sincronizada si las etiquetas se modifican después? Falta validación en Bedrock.





- **D1 frente a la implementación:** la referencia define posesión mediante disco seleccionado de un participante, pero el análisis indica que desplazamiento usa también cualquier disco del inventario. ¿Cuándo y cómo se alineará esa implementación con D1? La propuesta de identidad única en [el análisis](diseno_posesion_ultimate.md) sigue siendo solo una propuesta condicionada por D1 y D8.
- **Canchas solapadas (D3):** ¿se impedirá el registro o se emitirá un aviso? La decisión descarta resolver por proximidad, pero deja abiertas esas dos opciones; `nearestCenter` permanece mientras tanto.
- **Marcadores históricos (D4):** ¿cómo se resolverán los conflictos concretos durante una copia explícita y reversible? No se ha definido una asignación automática.
- **Práctica (D6):** ¿cómo se comprobará su coexistencia con partidos y canchas simultáneos? La confirmación individual de desplazamiento no cubre esa situación.
- **Disco caído (D7):** ¿incluyó la prueba anterior práctica, equipos y repeticiones? No consta; repetir y registrar los tres casos.
- **Referencia personal y escenario 9:** el guion espera que la referencia muestre el partido correspondiente, mientras la referencia del proyecto la describe para orientación y sin alterar marcadores ni equipos. ¿Qué información de partido debe mostrar realmente? Está pendiente de comprobar.
- **Terreno y persistencia:** ¿qué ocurre con canchas en chunks descargados o con el centro retirado? Falta prueba registrada.
