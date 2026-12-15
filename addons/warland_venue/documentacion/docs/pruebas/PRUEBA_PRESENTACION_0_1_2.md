# Venue 0.1.2 · prueba de presentación

**Estado inicial: No probado por el usuario.** Un solo paquete para PC/móvil; se puede hacer todo en el mismo mundo. No sobrescribir los resultados del [guion anterior](PRUEBA_METEORITO_0_1_0.md).

Preparación: confirmar `Venue 0.1.2` con `/warland_venue:estado`, aceptar los recursos nuevos y abrir Desarrollo. **Presentación V2 ON** por elección expresa del usuario; no cambia los demás interruptores guardados. Para este ensayo: Evento, Excavación y Reducido ON. Cámara ON solo si quieres probarla, con autorización de sesión propia; diagnóstico opcional OFF. Empuje se puede dejar OFF. No estar en otra actividad que controle la cámara.

Se conserva la exigencia actual de parcela plana y sólida de laboratorio; flexibilizarla queda para después. Usa un sitio ya preparado fuera de construcciones y deportes. El centro es la superficie, no el fondo. Observar a **15–30 bloques horizontales**, con al menos seis corazones y sin daño en los últimos diez segundos. No entrar en la caja central durante preparación/caída/construcción: aún cancela con C02. Tras un ciclo completo queda el cráter; para otro ciclo completo hace falta otra parcela válida. Cancelar antes de terminar la construcción recupera la anterior si no hay conflictos.

A = administrador que prueba; B = segundo jugador para compatibilidad, solo en los casos indicados. No atribuir [multi] a una prueba con una sola cuenta. Orden recomendado: 1 → 2 → 3 → 4 → 5; después 6–8 cuando corresponda. Los casos 2–4 comparten **un mismo impacto**.

| Caso / quién | Acción y esperado | Resultado |
|---|---|---|
| 1 / A | Sin evento, abrir menú desde chat; cerrar voluntariamente no debe reabrirlo. Cambiar reducido y volverlo a ON: acuse con valor real. Cancelar sin evento: P07. Si otra pantalla impide abrir, P05/P06, nunca silencio indefinido. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| 2 / A; B opcional | Autorizar cámara y arrancar desde 15–30 bloques. Grabar desde antes de «El firmamento se fractura…». Esperado: cuerpo baja desde el cielo, cámara lo sigue hasta el asiento, caída e impacto audibles una vez, polvo cubre el relevo. Anotar cualquier salto, cuerpo suspendido o cámara que mire fuera. B sin autorización conserva su cámara. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| 3 / A | Tras el relevo, recuperar control (máximo 8 s), bajar y salir por ambas rampas, comprobar sello 10 s, pico de diamante/netherite y núcleo. La corrección no cambia cantidades de recompensa. No usar `/kill` para este caso. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| 4 / A | Dejar terminar el minuto o cancelar; recoger drops y salir del centro. Esperado: C04, cráter conservado y sin entidad visual, cámara o sonido atascados. Anotar objetos/mobs que hagan esperar la retirada. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| 5 / A | En parcela válida, iniciar y cancelar durante caída o construcción. P08 y después C06; terreno previo recuperado, sin meteorito en el cielo. Entrar en el centro sigue produciendo C02; **no se prueba una política nueva de terreno/ocupación**. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| 6 / A | Caso de omisión: sesión autorizada, cámara ON, observar a unos 59 bloques. P02 indica alcance; no cámara ni audio de impacto a esa distancia. Sin evento, V2 OFF permite comparar con ruta anterior; volver a ON al terminar. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| 7 / A móvil | Repetir 2–4 en otra parcela válida con los mismos ajustes y distancia. Registrar versión del cliente, modelo del dispositivo, volumen, tirones y vídeo continuo. Comparar seguimiento, sonido y relevo con PC. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| 8 / A+B | B practica Sports fuera del ámbito, sin autorizar Venue; A ejecuta 2–4. B conserva cámara, controles, marcador y reloj. Documentar versiones de ambos addons y actividad real; ver solo un menú no acredita un partido completo. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |

Avisos exactos (los números variables deben copiarse con su valor observado):

| Clave | Texto |
|---|---|
| P01 | `[Venue] Cámara V2: seguimiento de caída. Se devolverá al terminar (máximo 8 s).` |
| P02 | `[Venue] Cámara y audio omitidos: estás a {distancia redondeada} bloques; alcance 30. Acércate antes de iniciar (mínimo 15 bloques del centro).` |
| P03 | `[Venue] Cámara omitida: autoriza tu sesión en Desarrollo (10 min).` |
| P04 | `[Venue] Cámara omitida: el punto de vista no está cargado o está obstruido.` |
| P05 | `[Venue] Menú pendiente: cierra el chat o la otra pantalla.` |
| P06 | `[Venue] No se pudo abrir el menú: la pantalla sigue ocupada. Cierra las pantallas y vuelve a usar el comando.` |
| P07 | `[Venue] Sin evento activo: no hay nada que cancelar.` |
| P08 | `[Venue] Cancelación solicitada. La retirada espera si hay jugadores, objetos o criaturas en el centro.` |
| P09 | `[Venue] Ajuste reduced: ON.` (cambia clave/valor según la orden) |
| C02 | `Impacto cancelado: hay jugadores u objetos en la zona de excavación.` |
| C04 | `Limpieza terminada. El cráter permanece en el terreno.` |
| C06 | `[Venue] Cancelación terminada. Terreno previo recuperado en las celdas propias.` |

Otros motivos posibles: `[Venue] Cámara omitida: necesitas al menos 6 corazones.`, `[Venue] Cámara omitida: recibiste daño en los últimos 10 s.`, `[Venue] Cámara interrumpida: el cliente no aceptó el control o cambió tu situación.`, `[Venue] Ya tienes un menú pendiente.`. Empuje opcional: `[Venue] Empuje omitido: se requiere suelo seguro, estar a 11–20 bloques y al nivel de la parcela; comprobación limitada por tick.`

```text
Caso / fecha / Pasa–Falla–Rechazo conservador–No probado:
Jugador(es), dispositivo, versión cliente y addons:
Centro, posición al aparecer, dimensión y qué había cerca:
Ajustes, texto EXACTO de avisos, esperado/observado:
Vídeo/captura, sonido/volumen, recuperación y rendimiento observado:
Confirmación: [ind] [multi] [PC] [móvil] (solo las aplicables):
```

El ensayo de inventario 0A se realiza **sin evento activo**: la invulnerabilidad del laboratorio impide una muerte real y altera `/kill`/tótem. La conservación de las muestras no demuestra protección de todo el inventario. PvP/producción siguen bloqueados.
