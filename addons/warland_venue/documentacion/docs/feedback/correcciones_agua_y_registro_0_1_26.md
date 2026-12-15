# Corrección de agua y registro · 0.1.26

Solicitud expresa: revisar `evidencias/errores.mp4`, corregir plantas marinas y desbloquear el servidor. El usuario observa que otro lugar seco sí permite completar el impacto. Es una corrección del comportamiento aprobado, sin nuevo menú ni cambios visuales.

## Evidencia del fallo

- `meteor_123` y `meteor_124`, 03/12 a00:23: rechazo de `minecraft:seagrass` por «agua interna todavía no registrada para restauración». Antes de escribir.
- `meteor_125`, parcela83,64,723:600destinos; despeje538/538; formación entra en `building` y a00:24:38 aparece `Error: phase`. El vídeo muestra actor/estructura superpuestos y recuperación/minado bloqueados. No demuestra un fallo independiente de texturas o cámara.
- Al reiniciar con copia del mundo, recuperación detenida en86,60,722: `minecraft:dirt -> minecraft:water`. Se repone únicamente esa tierra si todavía hay agua, usando la comprobación nativa `execute if block`; después se reintenta la recuperación. La siguiente reposición condicionada en85,60,722 no se ejecuta porque el agua ya había cambiado. El recuperador termina y a00:36:06 informa «Sin evento activo». No se borra el diario ni se restaura un mundo antiguo.
- Prueba de regresión reproduce `Error: phase`: avanzar por celdas previamente despejadas dejaba `pendingEnd` detrás de `cursor`; guardar el siguiente conflicto fallaba también. Se mantiene la ventana coherente al avanzar, conservando el validador estricto.

[Registro original](../../evidencias/0.1.26/bloqueo_previo.log) · [Recuperación autorizada](../../evidencias/0.1.26/recuperacion_comandos.jsonl) · [Estado libre](../../evidencias/0.1.26/desbloqueado_estado_final.log).

## Corrección

1. Diario7 registra `waterlogged` de `minecraft:seagrass` y `minecraft:kelp`, comprobando componentes nativos. Los diarios anteriores siguen siendo legibles; un lector antiguo rechaza el nuevo esquema en vez de perder el agua secundaria.
2. El despeje de esas plantas deja agua; la retirada de roca que las sustituye también. La restauración usa permutación y `setWaterlogged`. La sonda reconoce una columna cubierta de kelp como agua.
3. Se aceptan cambios naturales acotados: planta a agua, cambio de edad válido del kelp y hierba doble inferior a simple. No concede permiso sobre inventarios, otros datos ni lava.
4. Si entra agua en un hueco de aire **ya despejado y confirmado** por Venue, el cuerpo puede formarse allí; una excavación final conserva el agua. La recuperación deja esa inundación sin reponer tierra sobre ella. Un bloque sólido o contenedor ajeno sigue siendo conflicto.
5. El cursor de formación mantiene su ventana de persistencia válida al pasar por celdas ya confirmadas, incluso antes de guardar una pausa o conflicto.

La API estable expone `Block.isWaterlogged` y `Block.setWaterlogged(boolean)`. [Documentación oficial](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/block?view=minecraft-bedrock-stable). La sonda nativa confirma hierba simple/doble y kelp con agua secundaria y su escritura; el primer ciclo detectó además cambio natural de edad del kelp tras cortar la punta, corregido y conservado como evidencia de fallo inicial.

## Límites y estado

436pruebas automáticas y ciclos nativos documentados. **Por validar** con jugador, sin hito Hecho. La incidencia histórica de comparación de pared acuática de0.1.23 conserva su investigación independiente; no se considera cerrada por estos casos. No se modifica custodia ni PvP regional (Hito0A), apariencia, cantidades, daño, distancia o temporización visual.
