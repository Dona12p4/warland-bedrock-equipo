# Forja con combustible y recuperación · 0.1.72

Implementación del tramo autorizado en `salida_forja_personal_A2.md`. El usuario eligió **solo operadores** para probar piezas sin marca. No se abre la forja personal al resto de jugadores ni se declara A2 Hecho. Armaduras, calendario y PvP regional siguen fuera de alcance.

## Precio y selección

Una fuente: `equipment/ForgePurchase.ts::FORGE_FUEL`, dos `minecraft:blaze_powder`. Las cuatro recetas añaden este coste a sus materiales existentes. Oferta y confirmación muestran el combustible; el plan comprueba todos los materiales antes de registrar/cobrar. No hay otra confirmación de combustible. Las futuras armaduras deberán usar el mismo contrato, no están implementadas en esta versión.

Una pieza válida: oferta → confirmación. Varias piezas: elección → confirmación. El operador ve piezas personales y muestras identificadas. Una pieza personal solo consume materiales/combustible sin marca; una muestra solo utiliza materiales/combustible marcados. No se mezclan. Dagas prefiere el kit de muestra completo si lo hay; si no, el operador puede fabricarlas con materiales propios. Para ensayar Dagas propias, guardar los materiales marcados fuera del inventario.

Permiso de operador revalidado al confirmar el consumo personal. Los demás siguen limitados a muestras. Repetir muestras entrega ocho ranuras: las siete anteriores más ocho polvos marcados para cuatro trabajos. Los recibos antiguos de 4/6/7 ranuras se siguen leyendo; no se completan ni repiten solos.

## Recuperación nueva, esquema 2

Los registros antiguos esquema 1 conservan `ForgeRecovery.ts` y el diario de mundo, sin cobrarles blaze ni reinterpretar sus cambios. Si un registro antiguo está en conflicto, no se inicia otra forja sobre él.

Las compras del campamento usan `PurchaseRecord` esquema 2, diario en DynamicProperties **del jugador**, bajo `warland_venue:forge_purchase`. La salida conserva un identificador propio de recibo. Se guarda intención, se cobran lingotes/combustible y se entrega al final. Las escrituras tienen comprobación posterior; un setter que falla después de aplicar no se repite a ciegas.

Al recuperar una operación pendiente:

- Todas las ranuras antes: abortar sin cobrar.
- Todas después: confirmar sin repetir cobro/entrega.
- Mezcla exacta antes/después: completar únicamente los cambios restantes.
- Cualquier tercer estado: bloquear solo las forjas del jugador, conservar registro y no escribir inventario. No hay devolución especulativa.

Para transformar una pieza, la recuperación utiliza la **pieza nativa que todavía está en la ranura**, vuelve a comprobar sus datos y genera el resultado con la misma prevalidación. No reconstruye una pieza perdida desde una copia parcial de NBT. Dagas se crea desde sus componentes conocidos. Si la salida ya está presente, no se vuelve a generar.

Un recibo terminado no vuelve a cobrar ni interpretar cambios posteriores legítimos del inventario. Las ventanas usan identidad de sesión para que una respuesta vieja tras reconectar no quite el bloqueo de una ventana nueva. Al reconectar se reintentan fallos transitorios pendientes; un conflicto real vuelve a quedar bloqueado.

## Evidencia y límites

Guardar recibo en el jugador reduce la separación con el inventario, pero **no es una garantía documentada de atomicidad en disco**. La [documentación de propiedades persistentes](https://learn.microsoft.com/en-us/minecraft/creator/documents/scripting/multiplayer-scripts?view=minecraft-bedrock-stable) confirma persistencia, no una transacción indivisible con inventario.

La sonda nativa usa una vagoneta con cofre: inventario y recibo en la misma entidad, adaptador real de compra. Cubre parciales guardados y cierres forzados únicamente del PID hijo de Venue Smoke. **No es un Player**: los resultados no validan automáticamente la persistencia de un jugador real, muerte, inventario movido mientras hay conflicto o rollback externo del mundo. No ampliar a todos los jugadores hasta cerrar la prueba humana y esos límites relevantes.

El lote de operadores usa piezas desechables. La custodia completa frente a inventarios ajenos/tercer estado sigue pendiente; se conserva evidencia y se detiene antes de sobrescribir. Pruebas técnicas, resultados nativos y cantidades finales: `evidencias/0.1.72/`. Guion humano: `docs/feedback/forja_personal_combustible_0_1_72.md`.
