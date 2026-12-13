# Prueba parcial A1 — autoría de fútbol · 1.10.34

Ronda pendiente de validación. Usa BP y RP 1.10.34, dos jugadores en PC y móvil y dos canchas registradas. El Lote B (tiempo y marcador visible) sigue pendiente. Si un caso falla, sigue con los demás y anota el resultado, sin repetir toda la ronda.

**Graba la pantalla durante toda la ronda y transcribe el texto exacto de cada aviso de rechazo**, con la entidad cercana y la distancia que indique el diagnóstico. Sin esos textos no se puede calibrar.

Jugador A / dispositivo: TheDarkness6859 · B / dispositivo: Celular · Minecraft: 1.26.62 · vídeo: No hay xd

Resultado por caso: **[ ] Pasa · [ ] Falla · [ ] No probado** · marcador antes/después: ____ · aviso exacto y observaciones: ____.

**Pasa** = el gol suma 1 al equipo correcto. **Falla** = no suma, suma mal o no avisa.

## Orden recomendado

1 → 2 → 3 → 6 → 4 → 7 → **5 al final** (recargar el mundo desconecta a todos). Los casos 2, 3, 4, 5 y 6 necesitan a la segunda persona.

## Casos

1. **Preparación.** [Una persona] Abre herramientas de desarrollo y activa equipos por partido, puntuación solo de miembros y el diagnóstico **en A y en B**. Inicia un partido y únete. El margen de contacto se cambia desde herramientas y persiste en el mundo. Comprueba que existen los tres valores (0,45, 0,60 y 0,75). Tras cada cambio, da un toque nuevo antes de marcar. Resultado: Todo funciona correctamente en el menu, pero estas caracteristicas ya las probamos por lo que me gustaria que ya no sean una opcion de desarrollo si no un ajuste oficial sin necesdida de activarlo manualmente, como te dije con anterioridad.

2. **Escalera de distancia, roce y caño.** [Dos personas] B (miembro rival) se queda quieto. A patea hacia gol desde el mismo sitio, con un toque verificable previo en cada intento, y repite **tres veces** cada pasada:
   - a) rozando el cuerpo de B sin tocarlo; Pasa, detecta como gol.
   - b) a medio bloque de B; Pasa, ya no tira un mensaje sin saber quien metio el gol.
   - c) a un bloque de B. Pasa, no tira mensajes y suma directamente el gol al marcador
   Después A hace un **caño** a B tres veces. Repite todo con cada margen. Anota cuántos goles suman de cada tres:

   | Margen | a) Rozando | b) Medio bloque | c) Un bloque | Caño | Aviso exacto y distancia |
   |---|---|---|---|---|---|
   | 0,45 | 3/3 | 3/3 | 3/3 | 3/3 | Pasa correctamente suma al marcador y no tira avisos de dudosa autoria me parece bien de rango |
   | 0,60 | 3/3 | 3/3 | 3/3 | /3 | Pasa correctamente suma al marcador el gol de la persona sin dudar de la procedencia me parece bien de rango oficial de mod|
   | 0,75 | /3 | /3 | /3 | /3 |  marca un mensaje en el chat diciendo del posible contacto, dice la distancia horizontal 0.63 bloques; margen de caja 0.75 bloques, Motivo: autoria desconcida|

   Qué buscamos: el margen más bajo con el que pasa el roce a medio bloque y el caño, y con el que sigue rechazándose un contacto real. Si un contacto real (B toca el balón) llega a sumar, **anótalo como fallo grave**. Resultado: Todo funciona correctamente en un rango de 0,45 a 0,60, me parecen rangos buenos para que no tire eerrores como con el 0.75 me gustaria que entre esos rangos eligas uno para que funcione correctamente.

3. **Espectador y varios jugadores.** [Dos personas] Con el margen predeterminado (0,60), prueba un espectador quieto a 1–2 bloques del recorrido y luego varios jugadores cerca. Un miembro marca: sin contacto, se conserva la autoría y suma. Con contacto incierto, debe avisar y no puntuar. Anota el margen usado. Resultado: funciona correctamente, no da fallas de autoria.

4. **Saque del portero.** [Dos personas] El lanzamiento directo a portería no suma y emite aviso. Repítelo con un toque verificable posterior de un compañero o atacante miembro: puede sumar. Repite también **tras un rechazo, con el balón sobre o cerca de la línea**, y anota cada aviso: antes un intento así no emitió ninguno. Resultado: Cuando el prtero del mismo equipo lo tira para su porteria cuenta como gol, por lo que funciona correctamente, cuando un rival o aliado la toca y entra marca gol por lo que funciona correctamente, los unicos problema es que algunas veces la pelota pasa la raya del portero y no cuenta gol y tu lo intentas sacr chutando y cuenta el gol eso es un fallo.

5. **Autoría desconocida tras recarga.** [Dos personas; hazlo el último] El que lance usa PC. Escribe `/reload` en el chat **sin enviarlo**. Otra persona observa la meta. El miembro se coloca a unos 15 bloques de la portería, da una patada suave (~20 %) y envía el comando **de inmediato**. Repite hasta tres veces, con distinta fuerza (por ejemplo 20 % y 40 %). Si el balón cruza sin toque posterior, debe rechazarse con aviso y no anunciar gol. Si no llega a cruzar, marca «No probado» y explica cómo lo intentaste. Resultado: No se pudo usar el comando reload por permisos del servidor.

6. **Demás vías y regresión del Lote A.** [Dos personas] Con un rival o espectador cerca, prueba por separado: patada, vaselina, cabezazo, efecto, rebote y saque del portero con toque posterior. Confirma marcador y autoría. Añade lo que ya pasó en el Lote A, porque la detección cambió: gol normal, gol en propia, cadena de toques entre miembros, portero rival presente sin tocar el balón y desvío del portero que entra. El dummy que toca el balón no puede validar un gol. Anota cada resultado y aviso:
   - Patada: pasa · Vaselina: pasa · Cabezazo: imposible, muy dificil de meter y es muy dificil directamente hacer un cabezaso, necesita cosas muy especificas para que suceda · Efecto: pasa · Rebote: pasa · Saque + toque: pasa, cuando el portero se lo tira a un rival y rebota para adentro cuenta el gol y no duda de la autoria
   - Gol normal: pasa cuenta el gol · Gol en propia: pasa cuenta el gol · Cadena de toques: pasa, pero hay un pequeño problema el bloque de porteria no detecta bien el gol, ya que la pelota pasa por completo pero queda ahi, no cuenta el gol, pero cuando se intenta sacar pateandola cuenta el gol · Portero presente: pasa, es muy entretenido el portero funciona bien · Desvío del portero: funciona correctamente igual que la atajada.

7. **Persistencia y compatibilidad.** [Una persona] Cambia el margen, recarga y comprueba que se conserva. Prueba dos canchas con equipos independientes, jugador ajeno y práctica sin marcador, dummy fuera de la lista, Ultimate y los dos modos de compatibilidad del Lote A. Resultado: Pasa todo funciona correctamente en esta version.

## Al terminar

Envía un resumen con una línea por caso, la tabla del caso 2 rellena, el texto exacto de todos los avisos de rechazo y qué había cerca, más el enlace del vídeo.

La camiseta sigue la etiqueta global y puede diferir del equipo elegido para el partido: no es un fallo. La caja es aproximada y puede necesitar una segunda calibración; registra las situaciones de rechazo para revisarlas.
