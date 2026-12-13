# Análisis y propuesta de posesión de Ultimate

Análisis estático de 1.10.21; no se ha implementado el modelo propuesto ni se ha probado dentro de Bedrock. El alcance del partido y los casos ambiguos se consultan en [PLAN_DESARROLLO.md](PLAN_DESARROLLO.md#ítems-ambiguos).

## Cómo se determina actualmente

- **Desplazamiento:** [`UltimateMovement.ts`](../warland3-addon/sports/ultimate_frisbee/src/ultimate/UltimateMovement.ts), `establishUltimatePivot`, `ultimateTravelBlocked` y `tickUltimateMovement`. Solo participantes de la sesión mundial (`inUltimateMatch`). `hasSelectedDisc` o `hasAnyDisc` comprueban objetos del inventario en [`DiscHolder.ts`](../warland3-addon/sports/ultimate_frisbee/src/ultimate/DiscHolder.ts); no se identifica un disco de partido. `giveDisc` fija pivote al entregar y un lanzamiento exitoso lo limpia. Pivote y sesión tienen propiedades dinámicas; el caché es temporal. Si no se detecta ningún disco durante 20 ticks se limpia; una lectura indisponible no se trata como ausencia.
- **Conteo:** [`UltimateStall.ts`](../warland3-addon/sports/ultimate_frisbee/src/ultimate/UltimateStall.ts), `tickUltimateStall`: precisa equipo global, disco seleccionado y rival a 3 bloques; no exige participación en la sesión. Mantiene el marcador actual mientras siga cerca, reinicia si cambia y pausa ante `ultimateTravelBlocked`. El vencimiento avisa, no transfiere posesión.
- **Vuelo, bloqueo y recepción:** [`UltimateModule.ts`](../warland3-addon/sports/ultimate_frisbee/src/ultimate/UltimateModule.ts), `launch`, mapa `flights` y ciclo de vuelo, con [`DiscPlayerContact.ts`](../warland3-addon/sports/ultimate_frisbee/src/ultimate/DiscPlayerContact.ts), `findDiscPlayerContact`. El vuelo guarda propietario y equipo al lanzar; un rival cercano puede desviar al principio y otra persona puede atraparlo. Se elimina el proyectil, `giveDisc` entrega un objeto y `onFlyingCatch` interpreta el resultado. `flights` vive en memoria; un vuelo puede eliminarse al superar 400 ticks.
- **Intercepción y puntos:** [`Scoring.ts`](../warland3-addon/sports/ultimate_frisbee/src/ultimate/Scoring.ts), `onFlyingCatch` compara el equipo del vuelo con `teamOf(catcher)`. `award` usa la zona, el centro y dirección global; recepción aérea espera aterrizaje mediante `pending` y `stillHasDisc` busca cualquier objeto del color en inventario. El rebote contra pared impide punto; el desvío de un jugador no establece posesión por sí mismo.
- **Disco caído:** el ciclo de `UltimateModule.ts` crea `warland:frisbee_dropped` al asentarse y llama a `onDiscLanded`; este solo avisa a jugadores cercanos, no asigna siguiente equipo. `playerInteractWithEntity` elimina la entidad, entrega el objeto y llama `onDiscPickedUp`; no hay registro global del titular ni regla completa de salida.
- **Saque tras punto:** `award`, `pullTeam`, `onFlyingCatch` y `onDiscPickedUp` en `Scoring.ts` guardan `warland:ultimate_pull_team` en el mundo; hasta que el equipo contrario recibe o recoge, `onFlyingCatch` retorna sin puntuar. Marcadores, extremos y saque son globales, no están asociados al disco o cancha. `UltimateMatch.ts` conserva una sola sesión mundial y pertenencia por jugador.

## Duplicaciones e inconsistencias observadas

1. Inventario completo, ranura seleccionada, datos del proyectil y `pullTeam` responden por separado a «quién tiene el disco»; ninguno identifica conjuntamente disco, titular y partido. Un jugador con varios discos puede cumplir el conteo o fijar pivote sin poseer el disco de partido.
2. El conteo puede funcionar fuera de la sesión, mientras el bloqueo por desplazamiento exige participación. Cambiar ranura elimina el conteo, pero no necesariamente el pivote. Esto describe el código, no una decisión sobre cuál debe prevalecer.
3. Los equipos y estado de saque son mundiales. Una recepción o recogida ajena al partido puede afectar un saque pendiente global; una sesión global no representa dos canchas independientes.
4. El balón de fútbol usa el centro más cercano horizontalmente (`SoccerField.ts`, `nearestCenter`); el diseño pide selección explícita en solapamientos. La pertenencia de jugador y equipo sigue global aun cuando el marcador de fútbol sea por cancha.
5. `stillHasDisc` verifica color en cualquier ranura, no identidad del disco de una recepción aérea. `pending` y `flights` son memoria temporal; su recuperación tras recarga/desconexión requiere definición y pruebas.
6. En recepción y recogida se elimina la entidad antes de `giveDisc`; si la entrega falla, el código no demuestra una reversión completa. Es un riesgo derivado de lectura estática, pendiente de reproducir, no un fallo confirmado en juego.
7. El disco caído no determina por sí mismo la salida ni el siguiente equipo. No debe interpretarse el aviso como cambio de posesión confirmado.

## Propuesta para discusión, no implementación

Un agregado por **partido y cancha** conservaría una identidad estable de disco oficial, versión de sesión, equipo titular si está confirmado, jugador titular si corresponde, última acción y ubicación/dimensión. Una única transición validada generaría eventos consumidos por reglas e interfaz. Los otros discos permanecerían en entrenamiento, sujetos a la definición pendiente.

| Estado propuesto | Evento y transición candidata | Consumidores |
|---|---|---|
| Preparado para saque | Inicio de punto → saque pendiente | Marcador, dirección, equipos y menú |
| En mano | Recogida o recepción válida → titular explícito | Pivote, conteo y controles de lanzamiento |
| En vuelo | Liberación confirmada → proyectil con identidad y lanzador | Colisiones, marcador y salida |
| Desviado en vuelo | Bloqueo/deflexión → conserva trayectoria e identidad | Recepción, intercepción y aterrizaje |
| En suelo | Contacto con suelo → ubicación y estado pendiente de resolución | Recogida, avisos, cambio de posesión según regla acordada |
| Pendiente de recepción aérea | Captura en aire → confirmar o cancelar al aterrizar | Puntuación, titular, saque |
| Interrumpido / recuperación | Desconexión, recarga, error o entidad desaparecida → estado explícito recuperable | Restauración, prevención de duplicados, menú |
| Punto / fin | Recepción válida en zona → punto y cambio de lado; fin explícito → resultado | Marcador, saque y participantes |

Las transiciones deben ser atómicas o recuperables cuando una entrega al inventario o creación/eliminación de entidad falle; se guardarían identificadores y esquema versionado, no referencias de entidad entre sesiones. Cada regla consultaría el mismo estado y emitiría un evento sin actualizar por su cuenta otra noción de posesión. Antes de diseñar recuperación o migración hay que decidir los ítems ambiguos y ejecutar la ronda multijugador; no se asume que los datos históricos globales pertenecen a una cancha concreta.
