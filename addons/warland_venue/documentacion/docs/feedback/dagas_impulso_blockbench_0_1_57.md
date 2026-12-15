# Dagas: impulso nativo y modelo Blockbench · 0.1.57

**Feedback posterior:** alcance insuficiente y carrera sin aporte reportados; una daga visible con offhand vacía. Falla [ind]. [Corrección de movimiento0.1.58 y nueva preview pendiente de aprobación](dagas_preview_y_dash_0_1_58.md). Lo siguiente conserva la evidencia histórica.

**Corrección instalada; cliente No probado.** El usuario rechaza el desplazamiento entrecortado y el agarre de0.1.56, acepta las partículas y pide tomar como referencia el dash de Sports. Aprueba expresamente **impulso fluido con inercia natural**:4bloques es un objetivo del aporte, no un límite rígido de la posición final.

## Evidencia y decisión

Se revisa `Arma.mp4` actualizado (57,316733s), tramo de juego0–51s: las dagas aparecen alejadas del agarre y mal orientadas en FP/TP. Se observa desplazamiento; la falta de fluidez también está reportada por el usuario. **Falla [ind]** en fluidez y presentación; **Pasa [ind]** para las partículas, según su apreciación. No atribuirlo a Sports: no hay evidencia de interferencia. Dispositivo, versión y modo de esta nueva prueba no confirmados. [Contacto](../../evidencias/0.1.57/arma_contacto.jpg), [FP](../../evidencias/0.1.57/arma_fp.png), [TP](../../evidencias/0.1.57/arma_tp.png).

## Movimiento

`PracticeDash.ts` de Sports aplica un impulso horizontal0,39, con doble salto y requisitos de cancha/inventario/modo. Se toma ese mecanismo como referencia; Sports queda solo lectura. Dagas conserva **Usar**, invisibilidad1s, recarga10s persistente y ataque0,35s.

Se elimina el desplazamiento por teletransportes. `ShadowStep.ts` calcula aportes horizontales y `ShadowDaggers.ts` aplica `applyImpulse` leyendo posición/velocidad reales. Impulso inicial máximo0,39; refuerzos de suelo máximos0,20; velocidades objetivo por tick `[0.39, 0.5, 0.5, 0.5, 0.5, 0.35, 0.2, 0]`. Control limitado a8ticks (~0,4s a20TPS),32dashes simultáneos y corredor de hasta128celdas por consulta. En aire solo aporta el impulso inicial. Si, descontando el aporte anterior del cálculo, conserva al menos el85% de la velocidad proyectada previa, retira refuerzos durante el resto del gesto, aunque siga en suelo: evita amplificar la cola sobre hielo o con un empuje/input hacia delante. No atribuye toda esa velocidad al dash.

No escribe posición, rotación ni velocidad, ni añade fuerza vertical. Al completar el control, alcanzar4bloques de recorrido observado, cambiar de ítem/dimensión, morir, entrar en cámara o recibir un desplazamiento externo grande, deja de aportar; **la inercia existente sigue resolviéndose por el motor**. No se promete una parada exacta en hielo, aire o corriendo. La colisión nativa detiene el cuerpo; el corredor evita acelerarlo hacia sólidos y trata losas/escaleras conservadoramente. No atraviesa ni rompe bloques. Los empujes ajenos no se borran para lograr una distancia exacta.

La API documenta que `applyImpulse` suma a la velocidad actual; no fija la distancia recorrida ni garantiza la percepción de fluidez del cliente. [Entity.applyImpulse](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entity?view=minecraft-bedrock-stable#applyimpulse).

**Medición nativa y corrección del doble:** la primera sonda detectó que el guard confundía el primer frame tras aplicar el impulso con retención alta: el actor recorría solo0,859bloques. Una segunda sonda con aportes conocidos comprobó que `getVelocity` inmediato no cambia y que la siguiente lectura incluye el aporte anterior. Se corrige la retención como `(velocidadActual − impulsoAnterior) / velocidadAnterior`, solo con base suficiente. Esa resta es un cálculo; **nunca se resta velocidad al jugador**.

**Estimación del modelo corregido:** con el orden medido y retención0,546 sobre suelo,2,1185bloques en8ticks y2,1923en40; en aire con0,91,2,2956y4,2337; suelo deslizante simulado0,91,2,8862y5,4250. El control tiene4como objetivo/límite para seguir aportando, pero **no garantiza recorrer4**: puede quedarse corto desde quieto o sobrepasarlo por inercia. No extrapolar el actor o estos coeficientes a Player, sprint, hielo, agua o vuelo creativo. Distancia y sensación quedan para la prueba del usuario.

## Modelo

R3 nueva en `models_src/items/weapons/shadow_daggers/revision_03`: `.bbmodel` editable mediante MCP Blockbench, geometría de cubos con grosor y pivote en el mango, sustituyendo `texture_meshes`. Reutiliza el PNG aprobado sin cambiar sus bytes.28tiras por daga,84cubos en el recurso; como máximo56visibles al alternar las copias izquierdas FP/TP. Orientaciones calculadas con la jerarquía completa, conservando prioridad del objeto real en mano secundaria.

Dos dagas **visuales**, un ítem/ataque: no equipa un objeto extra ni duplica daño. Las vistas de estudio son aproximaciones con anclajes de referencia; **no sustituyen el cliente**, sus brazos, skins o FOV. [Fuente y estudios](../../models_src/items/weapons/shadow_daggers/revision_03/README.md).

PNG, partículas, BP, ataque, forja y otras armas permanecen iguales al paquete0.1.56; comprobado por hashes de los recursos y archivos conservados. R1/R2 y paquetes publicados permanecen como respaldo, sin añadir botones al menú.

## Una prueba agrupada

Un jugador, primero fuera de cancha; no requiere otra persona. Registrar dispositivo, cliente, modo, suelo y avisos exactos. Resultados **Pasa / Falla / Rechazo conservador / No probado**.

| Orden / caso | Esperado | Resultado |
|---|---|---|
| 1. FP y TP quieto, caminar y golpear | Dos dagas con agarre legible, puntas correctas y centro libre | No probado |
| 2. Objeto real en secundaria | Se conserva visible; se oculta la daga visual izquierda | No probado |
| 3. Usar quieto sobre suelo plano, Supervivencia; repetir en Creativo sobre suelo | Desplazamiento por impulso, sin saltos de TP; partículas aceptadas e invisibilidad1s, HUD `Paso Umbrío · 10 s` y cuenta atrás | No probado |
| 4. Correr y usar; salto desde un borde bajo seguro | Registrar distancia e inercia; no espera un tope exacto en4bloques ni una frenada brusca | No probado |
| 5. Pared y esquina | No atraviesa ni rompe; si el corredor impide activar: `Paso Umbrío: camino bloqueado.` | No probado |
| 6. Cambiar de arma durante el impulso, volver y reconectar | Cesa aporte adicional, no reinicia movimiento ni vencimiento; impulso ya aplicado termina naturalmente | No probado |
| 7. Otra arma y dash deportivo en su cancha, por separado | Conservan sus controles y comportamiento | No probado |

Si un impulso nativo falla: `Paso Umbrío no disponible.` y una advertencia diagnóstica por intento. Un desplazamiento externo incompatible: `Paso Umbrío interrumpido.`. No se reembolsa a ciegas un coste ya reservado.

Pasiva de escudo pendiente de prueba con dos jugadores; no habilitada. Forja personal, reconexión de la primera pareja y Hito0A conservan sus pendientes. Ningún hito Hecho.


## Verificación técnica

615 pruebas pasan;76JSON y182archivos comprobados. Sonda final en BDS aislado: impulso horizontal, corredor sólido y recuperación de425celdas; armor_stand recorre2,19226bloques sobre piedra. Carga final limpia de errores de contenido/script. No valida Player ni garantiza4bloques; la distancia depende de la física y necesita cliente.8archivos del paquete cambian y174son idénticos a0.1.56, incluidos BP, PNG, partículas, forja y otras armas. MCP del modelo:0errores/0advertencias; estudio aproximado. [Resultados](../../evidencias/0.1.57/README.md).

La primera sonda detectó y permitió corregir el guard; sus resultados se conservan. Un intento posterior rechazó la fixture antes de mutarla con `Fixture ocupada`, sin distinguir bloque ausente. El harness ahora espera carga de forma acotada y distingue coordenada/material; la sonda final pasó. No se alteró el addon para ignorar ese rechazo.

Instalada0.1.57 junto con Sports1.10.50; TCP19132 abierto, sin errores nuevos de carga. **182archivos iguales** entre compilado/paquete/aislado/compartido y **1521protegidos intactos**. Respaldo `venue/integracion_servidor/respaldos/20261203_232104_378128473`. SHA `76ad6548295a018f4a16e0d132cff2445b8dcb0ef926f4b1ec04863199d380e0`. **Cliente Por validar; ningún hito Hecho.**
