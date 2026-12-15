# Guadaña · referencia desde 8 s · 0.1.41

3 de diciembre de 2026. Solicitud: revisar `Arma.mp4` y tomar solo el movimiento de `gemini_generated_video_c55bff44.mp4` desde el segundo 8, excluyendo sus efectos. **Implementado, Por validar en cliente.** R15 nueva; R14/0.1.40 y entregas anteriores intactas.

## Lo observado

- `evidencias/Arma.mp4`, 37,80 s: en los ataques de aproximadamente 33,8–35,4 s la hoja sube y presenta una cara amplia antes de bajar/cruzar. No se deduce de estos fotogramas qué botones se mantuvieron pulsados ni que el cooldown impida todos los intentos de spam.
- Referencia, 10,03 s en total: se revisa exclusivamente 8,00–final. Entre aproximadamente 8,88 y 9,05 s cambia rápidamente del lado derecho al izquierdo; el mango queda inclinado, la hoja baja y se mantiene un instante. No muestra el regreso completo al reposo. El anillo y las partículas generadas **no se incorporan**.
- [Fotogramas de referencia](../../evidencias/0.1.41/referencia_detalle.jpg): orden por filas, 8,75 s en adelante a24fps. [Ataques reales](../../evidencias/0.1.41/arma_detalle.jpg): 33 s en adelante a8fps. [Identidad de los vídeos](../../evidencias/0.1.41/videos_revisados.json).

## Cambio aplicado

Preparación más contenida, cruce lateral a izquierda más amplio, inclinación del mango y remate bajo sostenido brevemente. Recuperación suave al reposo aceptado. No se deforma el arma. Los offsets no pretenden reconstruir una trayectoria física exacta del vídeo generado: son una adaptación al rig existente y su reloj de ataque nativo.

| Fase | Fracción del ciclo | Duración nominal |
|---|---:|---:|
| Preparación |25%|0,175 s|
| Cruce derecha→izquierda |25%|0,175 s|
| Recuperación |50%|0,350 s: sostén 0,070 s + retorno 0,280 s|

`SCYTHE_ATTACK_SECONDS=0.70` sigue siendo la única fuente de duración en `addon/tools/equipment_assets.mjs`, compartida por cooldown nativo y swing. Categoría `warland_venue:void_scythe_attack` intacta; no hay script nuevo.

| Vista | Yaw: preparar → rematar | Inclinación sobre pantalla | Posición de estudio XYZ: preparar → rematar |
|---|---|---|---|
| FP |−18° → +45°|+8° → −25°|`[-1.8,-0.25,-0.6]` → `[6,-2,1]`|
| TP |−18° → +40°|+5° → −22°|`[0,0,0]` → `[0,0,0]`|

FP: X positivo es izquierda en el preset de estudio, Y positivo arriba, Z positivo hacia delante. Son unidades del modelo, no bloques. TP gira el arma con el brazo nativo y conserva el agarre fuera del ataque; no edita al jugador ni su torso.

Compensación de jerarquía: `Rlocal = inversa(P) × Rz(inclinación) × Ry(yaw) × P × Rreposo`; posición local=`inversa(P) × desplazamiento`. P incluye el preset FP y `scythe_grip`; en TP incluye el brazo/grip. `scythe_art` no cambia. Conversión Euler continua y claves cada0,01 de fase; pruebas recomponen la orientación desde el JSON exportado. Durante el ajuste se detectó una transición Euler demasiado brusca y se redujo la inclinación del remate antes de entregar. Los tests de continuidad pasan con los valores finales.

Clips ligados a `math.clamp(c.owning_entity->v.attack_time, 0, 1)`. Rotación y posición offset exactamente cero en t=0 y t=1. No hay temporizadores ni controller nuevos. Reposos FP `[-160.67,74.25,79.02]`, `[0.66,2.19,0.86]`, escala0,8; TP `[-45,0,180]`, `[0,2.46,-1.33]`, escala implícita1: idénticos, sin alterar decimales.

## Estudio antes de probar

![Preparación, cruce, remate y reposo](../../evidencias/0.1.41/estudio_movimiento.png)

Aproximación ortográfica: cada pose se centra automáticamente, no representa el desplazamiento lateral absoluto, FOV, movimiento nativo del brazo ni latencia. Incluye el remate además de las tres poses solicitadas anteriormente. El brillo del render no sustituye al cliente; las texturas no se han editado.

## Parámetros para afinar

En `models_src/items/weapons/revision_15/barrido.config.json`:

| Quiero ajustar | Parámetro |
|---|---|
| Arco de giro | `fp.prepare_yaw` / `fp.sweep_yaw`; TP tiene valores propios |
| Inclinar más el mango al terminar | `fp.sweep_roll` más negativo; revisar continuidad Euler al regenerar |
| Llegar más hacia la izquierda | Aumentar `fp.sweep_position[0]` (6) |
| Subir/bajar el ataque | Segunda componente de `prepare_position` / `sweep_position` |
| Más avance | Aumentar `fp.sweep_position[2]` (1) |
| Remate más sostenido | `follow_through` (0,10 de fase); debe caber dentro de recuperación |
| Cruce más rápido | Reducir `phases.sweep`, compensar en `phases.recover`; suma1 |
| Ciclo/cooldown más rápido o lento | Única constante `SCYTHE_ATTACK_SECONDS` del generador; ambos cambian juntos |

Los [rangos locales exportados](../../evidencias/0.1.41/parametros.json) son compensados y no se deben ajustar por intuición. Cambiar fuente en nueva revisión, exportar desde Blockbench y compilar; no editar solo RP.

## Comprobaciones y alcance

500 pruebas pasan. La comprobación de Blockbench revisa huesos y tiempos; no acredita contacto con la mano: el control de separación no aplica a padres sin cubos y el suelo se excluye por tratarse de un attachable. JSON, IDs BP/RP, exportaciones, extremos cero, continuidad, reposos y matrices comprobados. Solo cuatro archivos del contenido entregable difieren de0.1.40: animación Guadaña y tres archivos de versión; los otros152 son idénticos. [Comparación](../../evidencias/0.1.41/cambios_paquete.json).

Efectos/sonidos, geometría, PNG, UV, BP de ambos ítems, attachables, lanza, daño, durabilidad, cooldown y scripts de combate íntegros. El barrido de script sigue dependiendo del daño principal, hasta2 secundarios ×4, selección frontal/visible previa, Marchitamiento principal al consumir imbuido. No se eligen objetivos por el lado izquierdo.

La sonda de categoría personalizada14ticks de0.1.40 se conserva como antecedente, no se presenta como una prueba nueva. Por ser un cambio exclusivamente de animación no se repite la forja. El registro BDS no demuestra bloqueo de spam. Plan B de `startCooldown` y alternativa de categoría `spear` siguen documentados en [0.1.40](barrido_horizontal_0_1_40.md), sin implementar.

## Prueba breve · un jugador · 20–30 s orientativos

Usar guadaña existente; preparar tres mobs juntos para el caso e. Anotar dispositivo, modo gráfico y cualquier aviso literal. No hay mensajes nuevos.

| Caso | Resultado esperado | Resultado inicial |
|---|---|---|
| a) FP reposo | Misma postura fino84 | No probado |
| b) Un ataque y regreso | Cruce rápido hacia izquierda, remate bajo inclinado, vuelta exacta | No probado |
| c) Toques rápidos / mantener en móvil | Cooldown limita, sin reinicio a medias ni pose colgada | No probado |
| d) Cambiar de ítem durante el cruce | Sin pose residual al volver | No probado |
| e) Golpe principal con secundarios | Barrido previo hasta2 secundarios; no daño nuevo | No probado |
| f) TP breve | Giro equivalente y agarre/reposo conservados | No probado |

Solo el usuario valida. No hay validación móvil inferida ni hito marcado Hecho.

## Archivos modificados

- Fuente nueva `models_src/items/weapons/revision_15/`: config, cálculo, claves, .bbmodel y copia4, exportación de animaciones, geometría idéntica, hashes, README.
- `addon/tools/equipment_assets.mjs`: selecciona R15. `addon/tests/equipment_assets.test.js`: compensación con inclinación, remate y regresiones de arte/reposos.
- `addon/resource_packs/animations/void_scythe.animation.json`: offsets attack FP/TP. Manifiestos BP/RP, scripts/config/Version.js, package.json/lock y release_manifest: versión/coherencia de entrega.
- Este informe, evidencia0.1.41, índices/plan/changelog/historial/guion y paquete nuevo inmutable. Copias de Venue de servidores sincronizadas al instalar.

Estado: **Por validar**. Hito0A, forja personal y las demás tareas siguen pendientes.
