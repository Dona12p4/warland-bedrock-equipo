# Dagas: desplazamiento y pareja visible · 0.1.56

**Feedback posterior:** el usuario rechaza la fluidez y el agarre FP/TP; acepta las partículas [ind]. Corrección en [0.1.57](dagas_impulso_blockbench_0_1_57.md). Los resultados inferiores son el registro histórico de0.1.56.

**Corrección instalada, Por validar en cliente.** El usuario actualizó `Arma.mp4`: reporta dash incorrecto y una sola daga. Después propone revisar posible interferencia con Sports. Se inspeccionaron vídeo, código de ambos addons y Sports realmente instalado; Sports permanece solo lectura.

## Qué muestra el vídeo

Duración14,816749s. Primer intento alrededor de1,3s: recarga e invisibilidad se activan, pero las coordenadas83,66,598 no cambian en el intervalo observado1,0–2,3s. Segundo intento alrededor de12,6s: vuelve a comenzar recarga. El desplazamiento posterior no acredita el dash, pues también hay movimiento normal. **Falla [ind]** para desplazamiento según vídeo/reporte; la apariencia de una sola daga también queda rechazada. Dispositivo y versión de esta grabación no especificados; no inferir validación de daño, forja, móvil ni escudo. [Contacto](../../evidencias/0.1.56/arma_contacto.jpg), [detalle](../../evidencias/0.1.56/primer_dash_coordenadas.jpg).

## Causa y límite de la evidencia

La ruta de movimiento de0.1.55 pasaba `keepVelocity:true` a `Player.tryTeleport`, después de reservar recarga y aplicar invisibilidad. Su `catch` quitaba el dash sin mostrar ni registrar el error.

Los binarios BDS1.26.62.1 aislado y compartido son idénticos e incluyen literalmente `keepVelocity is not supported for player teleportation.` Esta restricción, la llamada del código y el resultado del vídeo son evidencia fuerte de la causa. **No se capturó la excepción con un Player**, porque el código anterior la ocultaba. La sonda anterior usó armor_stand y el doble de pruebas aceptaba esa opción: ninguno comprobaba la restricción específica de Player. [Huella y diagnóstico](../../evidencias/0.1.56/diagnostico.json).

Se retira por completo `keepVelocity` en la ruta Player; se mantiene comprobación del destino y rotación actual explícita. El encabezamiento horizontal sale del yaw, también mirando arriba/abajo. La distancia solo avanza tras leer una posición compatible con el destino. Una excepción cancela el intento, muestra `Paso Umbrío no disponible.` y registra una advertencia única. Conserva la recarga registrada; no reembolsa ni reintenta a ciegas.

`tryTeleport` documenta posibles errores y destinos bloqueados/descargados. La documentación genérica de TeleportOptions no describe esta excepción de Player. No atribuir el giro de cámara observado a la teletransportación sin prueba adicional. [Entity](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entity?view=minecraft-bedrock-stable), [TeleportOptions](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/teleportoptions?view=minecraft-bedrock-stable).

## Revisión de Sports

- `PracticeDash`: escucha doble pulsación de Saltar, exige modo Supervivencia/Aventura y `practiceDashField`; aplica un impulso solo dentro de cancha disponible.
- `DashEligibility`: rechaza inventario ajeno al deporte, incluidas Dagas. No reserva la propiedad de recarga de Venue ni recibe su botón Usar.
- `UltimateModule.beforeEvents.itemUse`: solo cancela sus propios discos durante recogida. `SoccerKickEngine.itemUse` filtra sus balones.
- `PitchProtection`: puede expulsar a quien entre en cancha protegida con equipo ajeno, mostrando aviso. Es una regla de Sports, no se desactiva para las Dagas. El vídeo no acredita que se haya activado.

**No se encontró interferencia que explique el fallo observado.** Esta lectura no valida todos los casos de convivencia ni acredita la ubicación registral exacta del vídeo. No se modifican fuentes, versión, packs o documentos de Sports.

## Pareja visual

Revisión nuevaR2: dos dagas visibles en FP/TP usando el mismo PNG aprobado. Un solo ítem y un solo golpe; no entrega otro objeto, no equipa nada en offhand ni añade daño. La representación izquierda se oculta cuando hay un objeto real en la mano secundaria, para dejar visible escudo/mapa/tótem. Las posturas y oclusión todavía necesitan cliente. Fuente: `models_src/items/weapons/shadow_daggers/revision_02`.

## Una prueba breve

Un jugador primero, fuera de cancha. Registrar dispositivo/versión y si había hierba, pared, agua, losa o escalera. Mantener resultados **Pasa / Falla / Rechazo conservador / No probado** y copiar avisos exactos.

| Caso | Esperado | Resultado |
|---|---|---|
| Reposo FP y TP | Dos dagas, agarre legible, centro libre | No probado |
| Escudo o mapa real en secundaria | Conserva objeto; oculta solo daga visual izquierda | No probado |
| Usar quieto en terreno plano | Hasta4bloques horizontal en8ticks; cambia coordenadas y comienza recarga10s | No probado |
| Mirar arriba/abajo y usar | Encabezamiento horizontal por yaw; conserva la mirada | No probado |
| Pared, valla o esquina | Frena sin atravesar, romper bloques ni quedar atascado | No probado |
| Cambio de ítem y recarga | Interrumpe movimiento; no reinicia ni elimina el vencimiento | No probado |
| Aire/borde bajo seguro | Registrar inercia/caída y fluidez; no asumir conservación de distancia de caída | No probado |
| Cancha con equipo deportivo, y prueba separada con Dagas fuera | Sports conserva su doble salto; Dagas usan Usar fuera de cancha | No probado |

Sin cambios de daño6, intervalo0,35s, durabilidad1561, Invisibilidad1s ni recarga10s. La pasiva de escudo continúa pendiente de prueba con dos jugadores. Ningún hito Hecho.

## Verificación de esta entrega

607tests pasan;76JSON y182archivos comprobados. Carga BDS aislada sin errores de contenido/script. Son9archivos nuevos/modificados y173idénticos a0.1.55. BP, PNG, forja y combate de otras armas conservados. Las pruebas de Node reproducen la restricción de Player mediante un doble; no son una ejecución real con Player. [Evidencia](../../evidencias/0.1.56/README.md).

Instalada0.1.56 junto con Sports1.10.50; TCP19132 abierto y sin errores nuevos de carga. **182archivos iguales** entre compilado/paquete/aislado/compartido, **1511protegidos intactos**. Respaldo `venue/integracion_servidor/respaldos/20261203_224654_827931966`. SHA `d9f54cdf03dbf7c8e18fb43e743d0dee9dff440d0dd7d1e6ec6380f154715629`. Cliente sigue Por validar.
