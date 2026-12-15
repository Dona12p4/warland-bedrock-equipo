# Golpe de Guadaña y lectura de habilidades · 0.1.39

3 de diciembre de 2026. El usuario acepta la postura0.1.38 («Así está bien») [ind], sin inferir dispositivo; solicita recogida del arma, golpe vertical y retorno, además de efectos más claros para las dos habilidades. Se interpreta «doblar» como inclinar el arma completa, no deformar la hoja/mango. **Postura0.1.38 aceptada; nuevas animaciones/efectos Por validar.**

## Cambios y límites

**Guadaña:** conserva exactamente fino84 en reposo y el agarre TP. Dos clips aditivos FP/TP recogen, bajan y recuperan el arma alrededor del agarre. No desplazan el pivote, no deforman cubos y no cambian textura. El progreso normalizado del ataque marca las fases:0 reposo,0,18 recogida,0,42 bajada,0,72 recuperación,1 reposo. Intensidad adicional FP−26°/+52° y TP−15°/+30° en el plano vertical de estudio, compensando las transformaciones heredadas. Curva suave muestreada cada0,02 de fase, sin saltos Euler; 51 claves por clip. No son tiempos en segundos.

El runtime usa `math.clamp(c.owning_entity->v.attack_time, 0, 1)` como reloj de animación. [Player oficial](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/entity/player.entity.json) declara `variable.attack_time` pública; [documentación](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/molangreference/examples/molangconcepts/queryfunctions/query_modified_swing_duration) la identifica como progreso del swing. No se edita el jugador ni se duplica daño/raycast. También debe reaccionar al golpe al aire y puede verse al minar porque comparte el swing vanilla. Daño nativo sigue siendo inmediato: la anticipación es visual, no se retrasa el golpe ni se cambia su cadencia. El balanceo nativo del brazo sigue activo; verticalidad y comodidad finales requieren cliente.

**Pulso Gravitatorio:** abanico turquesa horizontal ±45° desde el lanzador,28 partículas, velocidad9,5 y vida0,42s (~3,99 bloques en simulación ideal). Indica emisión/dirección del pulso; no representa una barrera ni confirma aciertos. Cada objetivo al que realmente se aplica Caída Lenta recibe8 motas ascendentes, vida0,7s. Sigue sin daño extra. El abanico es decorativo y no colisiona con paredes; las consultas de visibilidad/protección del combate permanecen iguales.

**Corte de Marchitamiento:** ráfaga violeta de16 partículas al pagar los4HP; luego3 motas cada10ticks mientras la misma pieza siga imbuida y sostenida. La ventana mecánica continúa5s; se corta al consumirla, expirar, morir o salir. Cambiar a otra copia no muestra la carga de la anterior. Action Bar exacta nueva: `§5[Corte imbuido: próximo golpe aplica Marchitamiento]`. Al aplicar Wither al principal:12 trazos verticales violeta, vida0,6s y sonido breve al portador. Si el efecto falla o es inmune, no se muestra esa confirmación. Secundarios dañados por el barrido:6 chispas breves por objetivo; no reciben el marcador de Wither.

Todos los emisores son finitos y reutilizan la textura de partículas existente. Sin emisor constante ni búsquedas nuevas de objetivos. Máximos por ejecución: pulso28+8×8=92 partículas; Corte16 de carga y hasta unas10 ráfagas de3 motas durante5s,12 al impacto principal y hasta2×6 secundarias por barrido. Las motas quedan en posiciones de emisión y no se atan a entidades. Se atenúan en menos de0,7s; no se dibuja humo opaco delante de la mira.

El adaptador visual está separado en `src/bedrock/EquipmentEffects.ts`; errores de partículas se absorben y no alteran coste, recarga o selección. IDs en `src/config/Equipment.ts`; recursos generados en `tools/equipment_effect_assets.mjs`. [API MolangVariableMap](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/molangvariablemap) transporta la dirección horizontal al emisor; [velocidad vectorial](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/particlecomponents/minecraftparticle_initial_speed) está documentada.

## Conservación y respaldo

Sin cambios de estadísticas, costes, recargas, controles, forja ni protección. Guadaña mantiene4HP/14s/WitherII3s y lanza12durabilidad/12s/CaídaLenta3s. Lanza conserva geometría, textura y todas las animaciones nativas. Guadaña conserva geometría, textura y clips de reposo deR12. Nuevos clips enR13; R12/paquete0.1.38 inmutables como respaldo. No se añade interruptor: es presentación compatible y se conserva el menú simplificado aprobado.

## Verificación

496 pruebas pasan. Pruebas de regresión: reposos idénticos, deltas de ataque0 al inicio/final, continuidad de claves, dirección y límites de partículas, rechazo sin coste/efecto, cargas por pieza, extinción tras consumo/salida y errores visuales sin alterar combate.61 JSON/156 archivos verificados. [Sonda BDS aislada](../../evidencias/0.1.39/README.md): carga y reinicio limpio, forja nativa y conservación de datos pasan; sin Player, no mide ataques/controles/animaciones. No sustituye prueba humana. Los renders de fases usan preset de referencia, sin swing nativo ni FOV real.

## Un solo recorrido de prueba

Con las armas existentes, un jugador; segundo jugador opcional para observar TP. Orden: guadaña normal → pulso → Corte. Desactivar overlays FP de estudio si se habían instalado. Registrar dispositivo, versión y modo gráfico. Estimación2–3min, sin repetir forja.

| Caso | Esperado | Resultado |
|---|---|---|
| Guadaña quieta, dos golpes al aire y dos a un mob | Reposo fino84 intacto; recoger/bajar/volver sin tirones ni quedar girada. Revisar TP si es posible | [ ] No probado |
| Lanza Agacharse+Usar con mobs delante y uno detrás | Onda frontal turquesa; motas ascendentes solo en afectados. Detrás no confirmar impacto. Mantener controles nativos de lanza | [ ] No probado |
| Corte Usar, esperar1s y cambiar momentáneamente de copia | Paga2corazones, ráfaga y motas de carga; otra copia sin esas motas. Texto de próximo golpe | [ ] No probado |
| Golpear al principal con la pieza imbuida | Trazos violetas y Wither en principal; carga desaparece. Secundarios solo chispa de barrido | [ ] No probado |
| Reactivar durante recarga y esperar una carga sin golpear5s | Sin cargo/ráfaga adicional por rechazo; la carga expirada deja de emitir | [ ] No probado |

Textos conservados: `§b[Pulso Gravitatorio: {segundos}s]`, `§5[Corte de Marchitamiento: {segundos}s]`, `[Venue] Necesitas más de 2 corazones para activar Corte de Marchitamiento.`. Para fallos copiar aviso literal y anotar qué había cerca. Resultados: Pasa / Falla / Rechazo conservador / No probado. Nada se marca Hecho.
