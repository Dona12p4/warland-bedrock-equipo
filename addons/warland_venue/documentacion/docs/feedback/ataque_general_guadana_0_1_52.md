# Guadaña: recarga desde el ataque, incluso al aire · 0.1.52

**Resultado posterior del usuario:** prueba breve completa **Pasa [ind]**; sustituye el estado pendiente de la tabla para sus tres casos. Dispositivo no especificado. Cambio de arma mantiene gasto/espera. La recarga al reconectar «Volvió a empezar completa»: incidencia A3 pendiente; no es una validación de persistencia. Forja: Irrompibilidad/Filo conservados en ambas armas, Pasa [ind] por reporte directo. Se autoriza continuar con Arco0.1.53.

**Nuevo ajuste Por validar en cliente.** Usuario confirma «ya esta bien las dos cosas»: HUD y separación del daño principal de0.1.51 **Pasa [ind]**. Dispositivo no especificado en esta confirmación; no se extiende a casos no probados. Ningún hito declarado Hecho.

## Cambio solicitado

La reserva de **14 ticks = 0,70 s a20TPS** ya comienza al recibir `playerSwingStart` con la Guadaña, aunque no haya daño. Considera `Attack`, `None` (movimiento sin origen determinado) y `Mine` (intento contra bloques); excluye usar/interactuar, construir, soltar, lanzar y gestos de eventos. No añade funciones de minería ni cambia la capacidad de romper bloques.

La duración sigue viniendo de `minecraft:cooldown.cooldownTicks`, generado desde `SCYTHE_ATTACK_SECONDS=0.70`. Se inicia la categoría nativa también al aire. El guard de daño de0.1.51 sigue activo. Movimiento y daño se correlacionan dentro del tick de inicio, permitiendo un único principal en ambos órdenes; no se abre una ventana de14ticks para introducir un segundo ataque. El aviso nativo se inicia una sola vez por reserva. Repetir clics no reinicia/prolonga el plazo. Copias, ranuras y salida breve no lo borran.

**Límites por confirmar:** `playerSwingStart` es un after-event: no puede cancelar retroactivamente el movimiento que ya comenzó. El bloqueo de repetición visible se pide al cooldown nativo y requiere prueba en cliente. Si el motor separa el movimiento y su primer daño entre ticks distintos, el guard puede rechazar conservadoramente ese primer impacto; el guion incluye ataque directo para detectar ese caso. La documentación no fija una correlación por ID ni garantiza orden entre esos eventos. La clasificación `None` cubre movimientos sin origen determinado; no se afirma que todos los clientes clasifiquen igual los golpes al aire.

Marchitamiento mantiene uso y recarga14s, golpe imbuido y coste; los dos secundarios conservan sus permisos. Lanza, HUD aceptado, geometría, texturas, poses, animaciones y JSON de ítems intactos. Sin nuevos interruptores. No se inicia Arco/Dagas con esta entrega.

## Evidencia técnica

- **550 tests pasan:** aire reserva sin daño; spam no prolonga; swing→daño y daño→swing del mismo tick preservan primer impacto y secundarios; inicio nativo único; tick14 permitido; ranura/copia/salida no saltan plazo; usar habilidad/otros gestos/Lanza no activan esta reserva. [Tests](../../evidencias/0.1.52/tests.log).
- **BDS1.26.62.1** carga el nuevo suscriptor; la sonda sin Player reserva un ataque al aire de forma programática y confirma daño rechazado en +1/+13 y permitido en +14. Conserva ensayo de principal y secundarios. No genera input de jugador ni valida la animación. [Resultado](../../evidencias/0.1.52/bds_cadencia_resultado.json), [log](../../evidencias/0.1.52/bds_cadencia.log).
- **63JSON /159 archivos**, cinco archivos de paquete modificados y154 idénticos a0.1.51. Cambian dos módulos JS y tres archivos de versión. [Comparación](../../evidencias/0.1.52/cambios_paquete.json), [build](../../evidencias/0.1.52/build.log).

Fuentes modificadas: `addon/src/equipment/AttackCooldown.ts`, `addon/src/bedrock/Equipment.ts`, tests `attack_cooldown` y `equipment_adapter`, sonda `tools/native_attack_cooldown.mjs`, package/lock y versión generada. Fuentes previas en `evidencias/0.1.52/respaldo_fuentes/`; paquete0.1.51 inmutable.

## Instalación

Instalada el 03/12 a las20:47. **159 archivos iguales** entre compilado, paquete, aislado y compartido; **1185 protegidos intactos**. Sports1.10.50 y Venue0.1.52 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_204702_89565054`. SHA `64de526aff3349245c4b3c66ba0257a4573648391192a429cefe2b1bb5c9de37`. [Verificación](../../evidencias/0.1.52/entrega_verificada.json).

## Prueba nueva única · un jugador · 15–20 segundos

| Orden | Acción / esperado | Resultado |
|---|---|---|
| 1 | Dar golpes al aire: cada ataque inicia la recarga corta; clics/toques rápidos no mantienen ataques continuos sin espera. | [x] Pasa [ind] · reporte del usuario |
| 2 | Tras un golpe al aire, intentar golpear un objetivo antes de0,70s: no daña. Esperar y repetir: sí daña. | [x] Pasa [ind] · reporte del usuario |
| 3 | Atacar directamente estando listo: el primer impacto sí daña y el siguiente espera; no debe perderse uno de cada dos golpes. | [x] Pasa [ind] · reporte del usuario |

Conservar como Pasa [ind] el HUD y cadencia contra mobs ya confirmados. No se pide repetir todo el lote. Si falla, indicar dispositivo, controles, texto exacto y entorno. Resultados: Pasa / Falla / Rechazo conservador / No probado.

## Qué sigue en el plan

1. Confirmar solo la ampliación al aire y el primer impacto de este lote.
2. Cerrar subcasos de la primera pareja que no constan confirmados: recargas tras reconexión/copia, costes insuficientes y sacrificio con Absorción, en un único lote si siguen pendientes. Las aceptaciones visuales y de uso general no se repiten.
3. **Siguiente desarrollo recomendado: Arco de Horizonte**, empezando por comprobar gravedad al25% durante40bloques y campo de anclaje. Después **Dagas de Sombra**, con especial atención a bloqueo de escudo y colisiones del dash. A7 sigue Por hacer; no hay código nuevo de estas armas.
4. **Antes de usar equipo valioso o PvP regional:** A2 debe resolver recuperación de forja personal ante cierre abrupto; Hito0A debe validar custodia de inventario/muerte y reglas regionales. Forja personal continúa cerrada. Esto no impide las sondas independientes de las armas siguientes.

## Fuentes oficiales consultadas

[PlayerSwingStartAfterEventSignal](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/playerswingstartaftereventsignal?view=minecraft-bedrock-stable) · [EntitySwingSource](https://github.com/MicrosoftDocs/minecraft-creator/blob/main/creator/ScriptAPI/minecraft/server/EntitySwingSource.md) · [changelog API2.5.0](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/changelog). Tipos instalados API2.6.0 y carga BDS comprobados.
