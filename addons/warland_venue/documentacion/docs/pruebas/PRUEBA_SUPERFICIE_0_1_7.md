# Lote único · Venue 0.1.7

Estado: **Por validar**. No repetir los guiones anteriores. A: operador; B opcional para comprobar cámara global y convivencia. Usar el mundo de pruebas. Conservar Evento, Excavación, Cámara y Cuerpo adaptado ON; V3 es oficial. Duración reducida sigue opcional, no se activa al actualizar.

| Orden / caso | Quién y preparación | Resultado esperado | Resultado |
|---|---|---|---|
| 1 · aleatorio lejano | A pulsa Desarrollo → Lanzar meteorito aleatorio (128–256 bloques). B puede estar junto a A. Grabar desde antes de la caída. | Un único sitio: al menos 128 bloques de cada jugador del Overworld y como máximo 256 del más cercano. Carga temporal y comprobación antes de animar. Cámara acompaña hasta el relevo real, luego vuelve; entidad desaparece. No aparece otra caída automática. | No probado |
| 2 · pendiente/acantilado | A autoriza una parcela fija en borde o pendiente de pruebas; puede observar fuera de las celdas del cuerpo. | Masa apoyada y recortada al relieve. Suelo original intacto: sin foso, escalera ni pilares artificiales. No aviso de peldaños. Cámara no desciende dentro de pared ni se corta por duración absoluta. Valorar la silueta y transición; no todos los precipicios deben conservar la esfera completa. | No probado |
| 3 · limpiar con gente cerca | Tras el caso 1 o 2, A/B se quedan junto al meteorito; pulsar Cancelar y limpiar. Una toma sirve para revisar retorno y retirada. | Limpia sin exigir abandonar el entorno, sin TP ni manipular inventarios. Desaparecen entidad y bloques propios; el relieve se conserva, pero árboles/construcciones sustituidos por la masa no reaparecen. Si alguien ocupa exactamente una celda sólida por restaurar o un apoyo sobre lava/sin suelo seguro, avisa de esa celda concreta; apartarse resuelve esa excepción. | No probado |
| 4 · vegetación o líquido | Opcional en la misma sesión: parcela con copa dentro del cuerpo o lecho de agua/lava. | La masa se acomoda, sin drenar el líquido ni exigir peldaños. Los obstáculos sustituidos quedan destruidos tras confirmar el evento; una cancelación antes de terminar de formarse recupera las celdas previas. Conserva contenedores y datos especiales. Limpiar no deja roca propia ni cubeta de aire. No se espera ver a través de lava. | No probado |
| 5 · convivencia | B realiza una actividad de Sports mientras A ejecuta caso 1, lejos de la cancha. | Anotar cámara, retorno, menú/partido de ambos. Nether/End reciben aviso; no son centros de selección. | No probado |

Si falta B o móvil, marcar No probado. La retirada del apoyo que causa una caída tiene protección propia; muerte/respawn e inventario de Player siguen pendientes y este lote no los declara validados.

## Avisos literales

- `[Venue] Buscando un sitio aleatorio a 128–256 bloques del jugador más cercano. Se cargará temporalmente una sola escena.`
- `[Venue] Un jugador se acercó al sitio elegido. Se buscará otro antes de iniciar la caída.`
- `[Venue] No se encontró un sitio disponible a 128–256 bloques de los jugadores. No se inició ningún impacto; puedes volver a intentar.`
- `[Venue] Cámara automática: caída de Impacto Astral. Volverás al jugador al terminar el relevo.`
- Solo si deja de avanzar: `[Venue] La presentación dejó de avanzar. Devolviendo la cámara al jugador.`
- `[Venue] Cancelación solicitada. La retirada continúa aunque haya jugadores cerca.`
- `[Venue] Limpieza terminada. Se retiró el meteorito conservando el relieve previo.`
- Excepción local: `[Venue] Retirada parcial: una celda que debe restaurarse está ocupada. Se conserva esa celda hasta quedar libre.`
- Apoyo peligroso: `[Venue] Retirada parcial: un apoyo ocupado evita una caída a lava o sin suelo comprobado. Baja a terreno seguro para retirar ese apoyo.`

## Resultados del usuario

Por caso: **Pasa / Falla / Rechazo conservador / No probado**; dispositivo/modelo, versión Minecraft, posiciones/distancias, modo de juego, qué había cerca, vídeo y texto exacto de avisos. No se asignan [ind] [multi] [PC] [móvil] desde pruebas automáticas. Pendiente.
