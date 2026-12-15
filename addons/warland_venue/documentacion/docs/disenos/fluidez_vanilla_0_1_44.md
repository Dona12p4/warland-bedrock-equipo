# Guadaña: comparación vanilla y avance por fotograma · 0.1.44

**Confirmación del usuario · 3 de diciembre de 2026:** «Ahora si». Fluidez visual de la guadaña 0.1.44: **Pasa [ind]**, por reporte directo. Dispositivo, modo gráfico y subcasos del guion no especificados en esta confirmación; no se extiende a spam, cambio de ítem, TP, efectos ni multijugador. No declara ningún hito Hecho.

3 de diciembre de 2026. El usuario sigue percibiendo falta de fluidez en la 0.1.43 y pide comparar con la lanza de Minecraft. **R19 implementada; fluidez aceptada [ind], subcasos pendientes.** No se afirma haber demostrado una causa única del entrecortado.

## Lo que usa vanilla

- El [clip adicional de impacto de lanza](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/animations/spear.animation.json) tiene **5 claves de posición**: 0 / 0,05 / 0,10 / 0,20 / 0,50 s. Dura 0,5 s. No es todo el ataque de lanza.
- La postura del attachable recibe variables públicas del jugador; el [controlador de jugador](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/animation_controllers/player.animation_controllers.json) alterna hold/use/attack y declara mezcla de salida de 0,2 s en FP. El [jugador](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/entity/player.entity.json) expone attack_time y las variables de lanza. Las curvas internas de todas esas variables no se encuentran definidas en los archivos públicos inspeccionados: **no se inventa un número total de claves del ataque principal**.
- La guadaña ya tiene **121 claves por canal**. Claves no equivalen a fotogramas. Su barrido de 180° dura 0,21 s: aproximadamente 6 fotogramas a 30 FPS o 13 a 60 FPS. Es un recorrido veloz aun con interpolación correcta; no se modifica el ritmo aprobado en este lote.

[Fuentes inspeccionadas y hashes](../../evidencias/0.1.44/comparacion_vanilla.json). El vídeo Arma ya inspeccionado consta en la [evidencia anterior](../../evidencias/0.1.43/video_revisado.json); no se atribuye una nueva grabación a este ajuste.

## Ajuste

R19 copia intactos modelo/export, arte, curvas Catmull-Rom y reposos de R18. Añade `reloj.mjs` como fuente del avance visual del attachable. La duración se recibe de **SCYTHE_ATTACK_SECONDS = 0.70**, la misma constante del cooldown y swing; no se crea otra constante de duración.

`attack_time` sigue iniciando y cancelando. Al comenzar, la fase visual adopta la fase nativa observada; después avanza `q.delta_time / duración` cada fotograma en FP/TP, incluso si dos lecturas nativas son iguales. Queda limitada a 1 y vuelve exactamente a 0 cuando termina el ataque nativo o deja de estar equipada. No repite ciclos por mantener una muestra fija. Detecta regreso de fin a inicio si el render no llegó a observar cero; pequeños retrocesos no reinician el corte. No contiene script de servidor, temporizador de daño ni cooldown nuevo.

La documentación define [delta_time como tiempo entre fotogramas](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/molangreference/examples/molangconcepts/queryfunctions?view=minecraft-bedrock-stable). El [esquema de attachable](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/attachablereference/examples/attachabledefinitions/attachable) admite initialize/pre_animation. Se conserva format_version 1.10.0 y no se usa la sintaxis de llaves nueva de 1.26.0. Los temporales viven en una única expresión, sin depender de sobrevivir entre expresiones distintas.

Es una corrección de avance temporal basada en una **hipótesis**, no una prueba de que attack_time se actualice a 20 Hz en el cliente. Si ya llega interpolado, la diferencia puede ser pequeña. No añade imágenes que el cliente no llegue a renderizar ni elimina tirones de la mano vanilla heredada.

## Comprobaciones y límites

**507 pruebas automáticas pasan**. Cinco casos nuevos ejercitan las expresiones generadas con fase nativa por escalones, render a 30/60/120/240 FPS, reposo, cancelación/cambio de arma, señal repetida, reinicio de ciclo y pausas largas. El evaluador comprueba el subconjunto aritmético usado, **no sustituye al intérprete Molang de Bedrock**.

[Comparación de paquete](../../evidencias/0.1.44/cambios_paquete.json): solo attachable y reloj de animación de Guadaña más tres archivos de versión; otros **151 archivos idénticos** a 0.1.43. Mismo BP de armas, bloqueo creativo, daño, durabilidad, scripts de combate, selección secundaria, texturas, geometría y Lanza. No modifica player.entity ni afecta a otros ítems.

Pendientes: fluidez real PC/móvil, cambio de slot mientras no se renderiza el attachable, ritmo con efectos que alteren la velocidad nativa de ataque y pérdidas de FPS. La fase visual nominal es 0,70 s; una cancelación nativa puede recortarla antes. No se usa query.modified_swing_duration porque su documentación exige formato >=1.21.120 y este lote conserva los formatos. Tampoco se garantiza que repartir los 180° en 0,21 s parezca lento/suave a bajo FPS.

## Prueba única · 20–30 s · un jugador

| Caso | Resultado esperado | Estado |
|---|---|---|
| Reposo FP | Mismo agarre fino84 | No probado |
| Tres ataques separados | Tumbar, barrer, recuperar sin pausas intermedias | No probado |
| Toques rápidos / mantener en móvil | Cooldown nativo; sin reinicios a mitad ni repetición fantasma | No probado |
| Cambiar de ítem a mitad y regresar | Sin pose residual; siguiente ataque completo | No probado |
| TP breve | Mismo recorrido; reposo intacto | No probado |

Anotar dispositivo, versión, FPS aproximados si disponibles, modo gráfico y texto literal de cualquier aviso. No hace falta repetir forja/mineral/meteorito. Hitos pendientes y resultado de cliente no se marcan Hecho.

## Archivos y ajuste

Fuente nueva `models_src/items/weapons/revision_19/`, particularmente `reloj.mjs`; generador `addon/tools/equipment_assets.mjs`; pruebas equipment_assets y scythe_render_clock. RP generado: attachables/void_scythe.json y animations/void_scythe.animation.json. Versiones, paquete, índices y esta evidencia actualizados. Revisión R18 y paquete 0.1.43 conservados íntegros para volver atrás.

La rapidez nominal y el cooldown siguen compartiendo SCYTHE_ATTACK_SECONDS. El arco sigue en sweep_degrees y las fases en barrido.config.json, sin cambios. No aumentar sampling_steps para intentar corregir FPS: ya hay suficientes poses para el recorrido actual.
