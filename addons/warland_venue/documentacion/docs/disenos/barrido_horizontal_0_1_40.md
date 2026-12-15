# Guadaña · barrido horizontal y cooldown nativo · 0.1.40

3 de diciembre de 2026. Inspección explicada antes de editar; usuario aprueba el plan y precisa una constante de duración, categoría propia, combate intacto y esquema antes del cliente. Sustituye el ataque vertical0.1.39 por barrido horizontal. **Reposos aceptados se conservan; nuevo ataque/cadencia Por validar.**

## Inspección inicial verificada

- `addon/behavior_packs/items/astral_spear.json`: `minecraft:cooldown` categoría **spear**, tipo **attack**, duración **1,15s**; `minecraft:swing_duration.value=1.15`. El motor devuelve categoría canónica `minecraft:spear`,23ticks. Generado desde `models_src/items/weapons/referencias_oficiales/netherite_spear.jsonc` por `addon/tools/equipment_assets.mjs`. No `startCooldown` ni script de limitación del ataque normal. Pulso12s es otra recarga, persistida por habilidad en `src/config/Equipment.ts`, `src/bedrock/Equipment.ts` y `src/equipment/Cooldowns.ts`.
- Attachables/controladores de lanza: `resource_packs/attachables/astral_spear.json`, `animation_controllers/astral_spear.animation_controllers.json` y `animations/astral_spear.animation.json`. Controlador held elige FP/TP; las poses leen variables públicas nativas `fp_melee_spear_*`/`tp_melee_spear_*`. El impacto cinético usa `ticks_since_last_kinetic_weapon_hit` y un clip propio de0,5s. No usa raycast de daño de script para el golpe primario.
- Guadaña antes: daño del componente7, durabilidad2031, etiqueta axe, uso especial `warland_venue:scythe_use`, sin cooldown/swing propios. FP/TP verticales aditivos desde `c.owning_entity->v.attack_time`. Reposos separados. Daño principal nativo; script en `Equipment.ts` solo entra tras `world.afterEvents.entityHurt`, atacante Player, causa `entityAttack`, daño>0 y guard contra daño secundario recursivo.
- Barrido previo conservado: principal no recibe daño duplicado; hasta2 secundarios,4 de daño cada uno; WitherII3s solo principal al consumir imbuido. Selección frontal/visible y prioridades iguales. **El script no se dispara por animación, temporizador ni un clic al aire.** `Equipment.ts`, CombatPolicy, Cooldowns y su configuración mantienen bytes idénticos a0.1.39.

## Implementación y valores

Única fuente de duración: **`SCYTHE_ATTACK_SECONDS=0.70`** en `addon/tools/equipment_assets.mjs`. Alimenta `minecraft:cooldown.duration` y `minecraft:swing_duration.value`; la prueba verifica coincidencia. No se repite esa duración en el JSON de poses. Categoría **`warland_venue:void_scythe_attack`**, tipo **attack**, sin compartir categoría con la lanza. La única regla de combate cambiada es la cadencia pedida; daño, hitbox, durabilidad, habilidades y selección intactos.

El [componente oficial](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_cooldown) describe `category` como string sin lista de categorías reservadas y admite tipoattack desde1.21.130. Format1.26.20 cumple el mínimo y se mantiene. [Swing duration](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_swing_duration) es solo visual; por eso se usan ambos componentes, no solo swing. **Sonda en BDS real:** el ItemStack de la guadaña devuelve categoría personalizada exacta y14ticks; lanza mantiene23ticks. Esto acredita carga/registro, no bloqueo de clics en cliente.

Reposos FP/TP exactos de0.1.39/R13. Solo cambian los clips attack FP/TP; geometría, UV, textura y attachable idénticos. Animación1.8.0 e item1.26.20 intactos. R14 nueva, fuentes previas inmutables. Lanza entera sin cambios.

| Fase | Proporción | Duración nominal | Intervalo |
|---|---:|---:|---|
| Preparación |28%|0,196s|0–0,196s|
| Barrido |27%|0,189s|0,196–0,385s|
| Recuperación |45%|0,315s|0,385–0,700s|

Curva smoothstep por tramos, muestreada cada0,01 de progreso y claves en límites de fase. **Rotación y posición offset exactamente `[0,0,0]` en t=0 y t=1.** Se conserva el reloj `math.clamp(c.owning_entity->v.attack_time, 0, 1)`. Sin controller nuevo ni estados/timers de ataque propios; al retirar el attachable deja de mostrarse. El comportamiento al reequiper durante una fase nativa restante se incluye en prueba humana. No se utiliza `query.is_using_item` para lanzar barridos ni se retrasa daño para alinearlo artificialmente con la animación.

### Máximos en espacio de estudio

| Vista | Yaw preparación → fin de barrido | Posición preparación → fin de barrido (XYZ) |
|---|---|---|
| FP |−32° → +58° (arco90°)|`[-2.5,0.6,-1.2]` → `[3.5,-0.35,1.6]`|
| TP |−20° → +40° (arco60°)|`[0,0,0]` → `[0,0,0]`|

FP: X negativo=derecha, positivo=izquierda; Y arriba; Z positivo=avance. Son unidades del modelo/preset, no desplazamiento físico del jugador. TP conserva contacto en mano y acompaña al swing nativo del brazo con giro local del arma: no se edita `player.entity` ni se añade una animación de torso que afecte otros ítems. El brazo vanilla continúa activo, por lo que la trayectoria compuesta final necesita cliente.

Compensación: `R_local = inversa(R_padre) × Ry(yaw) × R_padre × R_reposo`; restar Euler de reposo tras elegir representación continua. Posición local=`inversa(R_padre) × desplazamiento`. FP usa padre del preset más `scythe_grip`; TP padre del brazo más grip. `scythe_art` conserva su giro y todos sus cubos. Las pruebas recomponen matrices desde el JSON exportado y verifican yaw/posición de estudio: no se suman ejes locales a ciegas. Los rangos locales compensados (menos intuitivos) están en [parámetros](../../evidencias/0.1.40/parametros.json).

## Imagen antes de probar

![Preparación, mitad y final en reposo](../../evidencias/0.1.40/estudio_tres_poses.png)

Es una **aproximación ortográfica**, no captura de Minecraft. Cada render tiene encuadre automático; el lateral se anota en texto. No reproduce FOV, brazo nativo, latencia ni móvil. La última pose corresponde at=1, ya en reposo, no al final del cruce.

## Qué cambiar

| Ajuste | Fuente / número |
|---|---|
| Ciclo más rápido/lento y cooldown más corto/largo | `SCYTHE_ATTACK_SECONDS` en el generador:0,70; mueve ambos tiempos juntos para que coincidan. Ejemplo0,60 acelera,0,80 ralentiza. |
| Solo cruce más rápido dentro del mismo ciclo | En `barrido.config.json`, bajar `phases.sweep` y subir `phases.recover` por la misma cantidad; suma de fases1. |
| Arco más amplio | `fp.prepare_yaw` más negativo y/o `fp.sweep_yaw` más positivo. TP se afina con sus propios valores. |
| Más avance | Aumentar `fp.sweep_position[2]` desde1,6. |
| Más alto/bajo durante ataque | Subir/bajar la segunda componente de `fp.prepare_position` y `fp.sweep_position`; reposo no cambia. |
| Más desplazamiento lateral | Primera componente: preparación más negativa y fin más positiva. |

Poses en `models_src/items/weapons/revision_14/barrido.config.json`; cálculo en `calcular_barrido.py`. Al cambiar poses, regenerar claves, aplicarlas al .bbmodel, exportar animaciones y actualizar `exportacion.json` antes de compilar. No editar solo RP generado. Para cambiar duración basta constante+build. Los archivos publicados no se sobrescriben: usar nueva revisión/versión.

## Riesgos abiertos y plan B (NO implementado)

1. **Categoría personalizada:** documentación y registro BDS verificados. Falta confirmar que el cliente respeta la categoría para ataques reales y entre copias. Si falla por la categoría, alternativa más simple: usar `spear`; compartiría enfriamiento con las lanzas, por lo que requiere decisión del usuario. No se aplica ahora.
2. **Bloqueo de spam:** pendiente toques rápidos, mantener pulsado en móvil y cambio de ítem. No se declara validado por los14ticks de ItemStack ni por tests. El objetivo es que el cooldown nativo impida aceptar otro golpe y reiniciar la fase durante0,70s.
3. **Plan B solicitado:** solo si la prueba demuestra que el bloqueo nativo no funciona, evaluar `ItemCooldownComponent.startCooldown(player)` por script exclusivamente para la guadaña, reutilizando la misma duración del componente generado. No está implementado. Habrá que verificar el disparador y que ese arranque realmente bloquea ataque y reinicio de animación; no prometer que una llamada after-event cancela retroactivamente un golpe.
4. **Fuera de alcance:** preferir objetivos secundarios del lado izquierdo para coincidir con el barrido visual. Mejora posterior, sin cambios actuales de selección. La animación no es una hitbox nueva.
5. Swing vanilla también se usa al minar; condiciones/efectos de velocidad pueden modificar su percepción. No se modifica minería ni se intercepta el jugador.

## Tabla breve · un jugador · 20–30s orientativos

Preparar antes: guadaña existente y tres mobs ordinarios juntos; salud suficiente si se comprueba imbuido. No repetir forja. Registrar PC/móvil, versión y modo gráfico; el caso móvil queda No probado si solo hay PC.

| Caso | Resultado esperado | Resultado |
|---|---|---|
| a) FP reposo | Igual a fino84 aceptado, sin cambio de escala/ángulos | No probado |
| b) Un barrido | Armar a derecha, cruzar a izquierda, volver exactamente al reposo | No probado |
| c) Toques rápidos y mantener pulsado (móvil) | Cadencia limitada; animación no reinicia a medias ni queda colgada | No probado |
| d) Cambiar de ítem a mitad y volver | Ítem retirado deja de animarse; sin pose residual | No probado |
| e) Golpe principal con secundarios | Hasta2 secundarios reciben el barrido existente; Wither solo principal si estaba imbuida | No probado |
| f) TP breve | Giro equivalente, agarre/reposo fuera del ataque conservados | No probado |

Resultados permitidos: Pasa / Falla / Rechazo conservador / No probado. No hay avisos nuevos. Si falla, indicar instante, texto literal si aparece, dispositivo y qué había cerca. Las pruebas no cambian el estado a Hecho sin declaración del usuario.

## Archivos modificados / nuevos

- Fuente nueva `models_src/items/weapons/revision_14/`: `guadana.bbmodel`, copia4, geometría idéntica, export de animación, `barrido.config.json`, `calcular_barrido.py`, claves `barrido.json`, hashes y README.
- Generador `addon/tools/equipment_assets.mjs`; tests `addon/tests/equipment_assets.test.js`; sonda `addon/tools/native_equipment.mjs` registra categoría/ticks.
- Cambio funcional generado: `addon/behavior_packs/items/void_scythe.json` y `addon/resource_packs/animations/void_scythe.animation.json`.
- Versiones: package.json/lock, BP/RPmanifest, scripts/config/Version.js y release_manifest.
- Este informe, evidencia0.1.40, índices README/plan/funcionalidades/armas/guion, changelog e historial. Paquete0.1.40 y SHA nuevos; copias de Venue en servidores sincronizadas.
- `Equipment.ts`, selección/barrido de script, partículas, attachables, geometrías, texturas, UV, daño/durabilidad y recursos completos de lanza: **sin cambios de contenido**.

499 pruebas pasan;61 JSON/156 archivos. Sonda BDS PREPARE_PASS/RELOAD_PASS: categoría Guadaña personalizada14ticks y lanza23ticks; sin Player, no mide spam. [Evidencia](../../evidencias/0.1.40/README.md). Respaldo fuenteR13 y paquete0.1.39; no sobrescritos.
