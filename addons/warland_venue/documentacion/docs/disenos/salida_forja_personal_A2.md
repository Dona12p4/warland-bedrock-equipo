# Abrir la forja al equipo personal · propuesta de siguiente tramo

**Decisión posterior, 0.1.73:** el usuario confirma nombres, encantamientos y blaze con operador y autoriza materiales propios para todos. Sustituye la limitación de acceso anterior, sin dar por comprobadas recuperación de Player ni interrupciones. [Resultado](../feedback/forja_publica_0_1_73.md).

**Actualización 0.1.72:** tramo autorizado e implementado para prueba **solo de operadores**, como eligió el usuario. Combustible ya incluido; esquema 2 reanuda estados conocidos. Diez escenarios nativos pasan, sobre una entidad con inventario, no Player. La apertura pública, casos ambiguos y comprobación real de Player siguen pendientes. [Implementación](forja_combustible_recuperacion_0_1_72.md) · [Guion vigente](../feedback/forja_personal_combustible_0_1_72.md). Lo que sigue describe la propuesta previa y sus requisitos, no implica que todos estén cerrados.

La interfaz 0.1.70 fue aceptada por el usuario. Simplificación 0.1.71 implementada. **Este documento describe lo pendiente; no habilita equipo personal ni declara resuelto A2.**

## Lo verificado

`Forge.ts` acepta piezas/materiales marcados. Ya comprueba encantamientos, nombre, lore, propiedades expuestas y desgaste proporcional antes de cobrar; revalida ranuras y sesión al confirmar. `ForgePlan.ts` coloca la salida al final y `ForgeRecovery.ts` registra el progreso.

`applyForge` escribe varias ranuras y el diario en pasos separados. `recoverForge` reconoce antes/después cuando puede, pero un estado parcial termina en `conflict`: bloquea nuevas forjas y **no repone ni completa objetos**. Las pruebas actuales de cortes simulados comprueban esa negativa conservadora, no ausencia de pérdida ni orden durable entre inventario y diario. Un diario `committed` tampoco vuelve a inspeccionar inventario: hay que estudiar guardados desordenados sin interpretar cambios legítimos posteriores como fallo.

La documentación de [Container.setItem](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/container?view=minecraft-bedrock-stable#setitem) describe escritura por ranura; no establece una transacción durable junto con DynamicProperties. No se promete atomicidad por ejecutar en un tick.

## Trabajo del agente antes de pedir otra prueba humana

1. Diseñar una recuperación con custodia/recibo durable y resolución idempotente de operaciones parciales, conservando piezas nativas completas. **Propuesta**, no solución técnica ya demostrada: comprobar primero qué soporte nativo permite el BDS instalado; no asumir que mover objetos a otro contenedor vuelve atómico el proceso.
2. Ensayar con objetos desechables en el servidor aislado: fallo antes/después de cada escritura, corte de proceso en cobro/entrega/confirmación, recarga, repetición de recuperación y discrepancias del guardado. Registrar estado real antes/después y saldo de piezas/materiales. No cortar el servidor compartido para estos ensayos.
3. Resolver el caso parcial sin duplicar, cobrar dos veces, perder la pieza o sobrescribir objetos posteriores del jugador. Si hay un estado ambiguo, documentar límite y vía de resolución comprobable; bloquear por sí solo no acredita recuperación completa.
4. Integrar el combustible obligatorio ya aprobado: **2 polvos de blaze (`minecraft:blaze_powder`) por trabajo**, para las cuatro armas y, cuando se implementen, todas las armaduras. Mostrarlo en oferta y confirmación; validar y cobrar junto con pieza/lingotes. Una sola definición del coste alimentará UI, plan y pruebas. El esquema actual solo contempla lingotes: diseñar evolución del diario sin reinterpretar operaciones antiguas; conservar su lector/recuperación.
5. Probar distintas recetas, combustible/materiales repartidos, inventario lleno, datos compatibles/incompatibles y aislamiento entre jugadores. Conservar rechazo **antes** del cobro si no se pueden transferir todos los datos exigidos o falta combustible. El ensayo de corte también debe cubrir el cobro de blaze.
6. Solo tras demostrar recuperación y cobro completo: preparar el lote controlado que acepte piezas sin marca. No quitar ahora `sample()` para simular que A2 está terminado. El kit de ensayo futuro incluirá combustible suficiente; no se modifica silenciosamente el kit publicado de siete ranuras.

## Tu siguiente prueba, después de esa implementación

Una sesión de 5–10 minutos en mundo de pruebas con piezas desechables obtenidas normalmente o de creativo, **sin marca de muestra**. No hace falta arriesgar equipo de supervivencia valioso.

| Caso | Participantes | Resultado requerido | Inicial |
|---|---|---|---|
| Pieza con nombre, encantamientos compatibles y desgaste | 1 | Cobra cantidades exactas, conserva datos y desgaste; entrega una sola arma | No probado |
| Materiales insuficientes o encantamiento incompatible | 1 | Rechaza antes de cobrar; inventario idéntico | No probado |
| Combustible: 0, 1 y 2 polvos; incluir dos pilas separadas | 1 | Con 0/1 rechaza sin consumir nada; con 2 confirma una vez y cobra exactamente 2. Cancelar conserva el combustible | No probado |
| Inventario lleno y pilas repartidas; incluir Dagas | 1 | Entrega segura o rechazo previo, sin pisar otros objetos | No probado |
| Cambiar/mover pieza con la ventana abierta; cancelar | 1 | Cero cobro y ninguna pieza distinta consumida | No probado |
| Desconectar/reconectar y reinicio coordinado en fase instrumentada | 1 + agente operando entorno aislado | Recupera exactamente una operación: ni pérdida ni duplicado. No basta reconectar después del éxito | No probado |
| Dos personas compran a la vez | 2 | Costes/resultados/recibos separados; un conflicto no bloquea al otro | No probado |

Después, tu aceptación expresa permite abrir la forja personal en el alcance comprobado. No sería necesario volver a validar el modelo del herrero ni terminar armaduras, calendario o PvP regional para este lote acotado. **El combustible sí es requisito antes de abrir la forja personal**, recordado expresamente por el usuario en este tramo. El límite de dos forjas por visita sigue aprobado para el evento público; no se cambia por simplificar la interfaz.
