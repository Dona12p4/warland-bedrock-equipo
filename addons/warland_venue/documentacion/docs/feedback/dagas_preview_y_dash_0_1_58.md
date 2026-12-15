# Dagas: pareja pendiente de aprobación y dash desde suelo · 0.1.58

**Ajuste posterior0.1.59:** el usuario reduce la recarga a5s. Para probar el mismo movimiento, usar el [guion vigente](dagas_recarga_0_1_59.md). Los valores10s inferiores describen0.1.58.

**Movimiento instalado; diseño R4 pendiente de aprobación.** El usuario pide mejorar el diseño y **ver una preview antes de integrarlo**, recordando que son **dos dagas**. La propuesta R4 se mantiene fuera del generador y del paquete. La corrección de movimiento se prepara por separado, conservando todos los recursos visuales instalados de R3.

## Qué se comprobó

`Arma.mp4` actualizado dura32,850068s. Se analiza solo el juego0–21,5s; el tramo posterior de escritorio no se incorpora a las evidencias. La vista FP muestra una sola daga visible, filo muy dentado, punta poco definida y mango corto. **Diseño y representación de la pareja: Falla [ind]** según vídeo/usuario; el usuario confirmó después que la mano secundaria estaba vacía. La ausencia de la izquierda no se explica por un objeto secundario real.

En el intento alrededor de9,3s las coordenadas enteras pasan aproximadamente de70,64,610 a72,64,611 y se estabilizan con la recarga activa. Eso acredita un movimiento corto, **no una medida precisa en bloques** ni una prueba de controles. El usuario reporta alrededor de un bloque y falta de aporte corriendo: **Falla [ind]** para alcance/utilidad al correr; aprecia mejor fluidez. Dispositivo/versión de este vídeo no especificados. [Contacto](../../evidencias/0.1.58/arma_contacto.jpg), [intento quieto](../../evidencias/0.1.58/dash_quieto.jpg).

Causas verificadas en0.1.57: el arranque calcula `max(0, 0.39 − velocidadHaciaDelante)`, por lo que puede aportar cero al correr; además, el guard de retención interpreta el input mantenido como inercia y retira refuerzos. No basta con que el actor nativo recorra2,19bloques: no cumplía la sensación ni el objetivo de la habilidad en Player. Sports aplica su impulso0,39 tras un segundo salto **en el aire**, por lo que no es una calibración directa para salir desde suelo.

## Pareja visual R4: propuesta, no integrada

Dos dagas de la misma familia: hoja más estrecha con curva suave, punta afilada, lomo oscuro, filo violeta fino, guardia compacta y mango legible. Se construyen piezas y biseles en Blockbench en lugar de volver a extruir el serrucho del sprite. Se reutiliza el atlas PNG aprobado; no se añade otro ítem, daño ni sistema.

La preview debe mostrar la **pareja completa**, detalle de volumen y estudio FP de ambas manos. Este último es una composición aproximada, no una captura ni garantía del anclaje en Minecraft. **Requiere aprobación del usuario antes de integrar R4.** [Fuente y preview](../../models_src/items/weapons/shadow_daggers/revision_04/README.md).

**Mano secundaria vacía confirmada por el usuario:** queda descartada la ocultación legítima por un objeto real. Falta distinguir un fallo de condición/evaluación Molang de uno de encuadre o anclaje. La preview no cierra ese diagnóstico y no se elimina ni mueve ningún objeto para forzar el par. El parámetro `'off_hand'` es válido según [Molang oficial](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/molangreference/examples/molangconcepts/queryfunctions/query_is_item_equipped?view=minecraft-bedrock-stable).

## Corrección de movimiento instalada

Arranque aditivo incluso corriendo, impulsos horizontales acotados y una ventana de12ticks para alcanzar aproximadamente4bloques desde suelo. Conserva inercia natural, sin teletransportar, borrar velocidad, cambiar mirada ni añadir fuerza vertical. Suelo deslizante conocido/aire/agua retiran refuerzos para no multiplicar la cola. Conserva4emisiones de partículas en los ticks2/4/6/8, invisibilidad1s, recarga10s, ataque0,35s, forja y estadísticas.

Se mantiene `applyImpulse`: [la API oficial](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entity?view=minecraft-bedrock-stable#applyimpulse) describe que suma impulso, pero no garantiza una distancia determinada en Player. No se cambia a `applyKnockback` sin evidencia de ventaja para este caso. No se confunde el actor nativo con un jugador.

## Prueba única del movimiento

Un jugador, terreno plano y despejado, primero quieto en Supervivencia. Esperar recarga antes de repetir. Registrar dispositivo, versión, superficie y avisos exactos. La prueba del **nuevo diseño** queda para después de su aprobación/integración.

| Caso | Esperado | Resultado |
|---|---|---|
| Quieto → Usar | Impulso visible hacia delante, cercano al objetivo4; termina por inercia sin TP | No probado |
| Correr → Usar, manteniendo avanzar | Aporte perceptible sobre la carrera; no se anula por estar moviéndose | No probado |
| Pared y esquina | No atraviesa ni rompe; puede mostrar `Paso Umbrío: camino bloqueado.` | No probado |
| Hielo o borde bajo seguro | Impulso sin refuerzos que acumulen inercia; no promete parada exacta en4 | No probado |
| Cambiar de ítem durante dash | Cesa aporte, conserva inercia y vencimiento; no retoma el gesto al volver | No probado |

HUD: `Paso Umbrío · 10 s` con cuenta regresiva; fallo nativo `Paso Umbrío no disponible.`; desplazamiento externo incompatible `Paso Umbrío interrumpido.`. Pasiva de escudo, forja personal, primera pareja al reconectar y Hito0A siguen pendientes. Ningún hito Hecho.

## Valores y evidencia final del candidato

- Arranque suelo:0,45 aditivo; aire/agua/hielo:0,39. Techos horizontales para seguir aportando:0,85/0,55; no reducen una velocidad externa que ya los supere.
- Refuerzo máximo0,30 por tick, crucero0,55 y retención estimada0,6. Ventana12ticks (~0,6s a20TPS); retirada progresiva final y cese del aporte al recorrer4bloques. No es una parada rígida en4.
- `getAllBlocksStandingOn` identifica apoyo sólido y excluye hielo normal/compactado/azul/escarchado; aire, agua, vuelo, planeo y datos de apoyo desconocidos permiten solo el arranque. No usa velocidad sostenida como prueba de hielo. El suelo custom desconocido no recibe refuerzos.
- Partículas originales en ticks2/4/6/8. Se conservan todos los BP de ítems y recursos visuales/sonidos/partículas; R4 no se compila.

**617 pruebas pasan**,76JSON/182archivos comprobados. Solo5archivos de paquete cambian (dos scripts, Version y ambos manifiestos);177idénticos a0.1.57. [Evidencia](../../evidencias/0.1.58/README.md).

Sonda BDS aislada con el mismo lector de suelo y controlador: armor_stand sobre piedra **4,43747bloques**,8aportes; sobre hielo **3,56311**,un aporte. Caso de carrera sintética: arranque0,45 y6aportes; el recorrido6,55176incluye los impulsos que simulan seguir avanzando, **no es distancia atribuible solo al dash**.425celdas restauradas, actor/tickingarea retirados; segunda carga sin sonda ni errores de contenido/script. Player y controles reales **No probado**.

Instalada0.1.58 junto con Sports1.10.50; TCP19132 abierto, sin errores nuevos de carga. **182archivos iguales** entre compilado/paquete/aislado/compartido, **1627protegidos intactos**. Respaldo `venue/integracion_servidor/respaldos/20261203_233659_797696550`. SHA `7ac9ea17d1995bf06ef1e084d9f37b7e2e3e657b030c80fd3c69c833bbbfdeff`. **Cliente Por validar; diseño R4 no integrado.**
