# Suavizado de la guadaña · 0.1.43

3 de diciembre de2026. Usuario: «Ya esta mejor solo falta agregar mas key frame para que no se vea tan lagueado mira el vide de Arma». Se conserva la secuenciaR17 aprobada: tumbar, barrer180°, recuperar. **Ajuste implementado, Por validar en cliente.**

## Vídeo revisado y límites

Se revisó la nueva `evidencias/Arma.mp4`,26,1167s,actualizada16:41. El contenedor indica240fps, pero eso no significa240 imágenes distintas. En13,8–14,8s un filtro aproximado sobre imagen reducida conserva51 imágenes, con separaciones frecuentes de16,7/33,3ms. [Identidad del vídeo](../../evidencias/0.1.43/video_revisado.json), [secuencia](../../evidencias/0.1.43/ataque_13_8s.jpg).

Se ve el golpe después de la carga violeta y la transición rápida hacia el barrido. **No se demuestra** que el origen sea exclusivamente escasez de claves, lag de servidor o un reloj nativo por ticks. La fuente ya tenía101 claves por canal. No se promete que aumentar claves elimine fotogramas repetidos de grabación/render ni pausas del cliente.

## Cambio acotado

Nueva fuenteR18 en Blockbench: **121 claves por canal** (antes101), con interpolación **Catmull-Rom** explícita en rotación y posición de los clips attack FP/TP. El muestreo pasa de100 a120 intervalos por fase normalizada; el ciclo sigue durando0,70s. No son121FPS prometidos: las curvas se evalúan con el reloj del cliente.

Se mantienen fases30/30/40%, barrido180°, misma función objetivo y offsets cero al empezar/terminar. Mismo reloj `math.clamp(c.owning_entity->v.attack_time, 0, 1)`, sin suavizador temporal nuevo, temporizadores ni retraso añadido. Reposos FP/TP exactos deR17; geometría, textura/UV, daño, durabilidad, cooldown, efectos y Lanza intactos. Sigue `can_destroy_in_creative=false`; no se cambia supervivencia.

La [especificación oficial de animaciones1.8.0](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/visualreference/actor_animation.v1.8.0?view=minecraft-bedrock-stable) admite `lerp_mode:catmullrom` y el reloj de animación empleado. Se mantienen los formatos existentes. El generador lee la fuenteR18 y exportaciones sincronizadas, no un parche aislado del RP.

## Evidencia

502 pruebas del addon pasan y6 comprobaciones de fuente pasan. Verifican número de claves, interpolación explícita, reposos/arte intactos, extremos cero, fases y cooldown conservados, plano/barrido recompuestos desde el export y BP idéntico. El export redondea tiempos a4decimales; se acota la tolerancia de reconstrucción para ese redondeo, sin declararla exactitud infinita.

[Comparación numérica](../../evidencias/0.1.43/comparacion_curvas.json),2001 muestras por vista contra la trayectoria matemática aprobada, usando Catmull-Rom estándar:

| Error máximo de orientación | R17 lineal | R18 suave |
|---|---:|---:|
| FP |0,145°|0,031°|
| TP |0,150°|0,049°|

El error de posición FP baja aproximadamente de0,00565 a0,00115 unidades del modelo. Es una simulación de curvas, **no una medición de rendimiento ni validación de Bedrock**. La interpolación cúbica puede desviarse mínimamente entre claves; la desviación medida permanece dentro de esos límites.

[Comparación del paquete](../../evidencias/0.1.43/cambios_paquete.json): solo cambia animación de Guadaña y3 archivos de versión; otros152 archivos idénticos a0.1.42. No se modifican scripts de combate, alcance, daño secundario, selección ni partículas. Blockbench revisa huesos/tiempos sin errores; no valida el agarre del cliente.

## Prueba única breve · 15–20s

Con la guadaña existente, mirar a un punto fijo y hacer tres ataques separados, después varios toques rápidos y un cambio de ítem durante el ataque. Un vistazo en TP. Resultado esperado: misma secuencia/ritmo, transiciones más suaves, regreso al reposo y sin estado residual. **Resultado inicial: No probado**. Anotar dispositivo, versión, modo gráfico y texto literal si aparece algún aviso. La mejora de fluidez requiere valoración del usuario.

No se obliga a repetir forja, bloques ni los lotes anteriores porque no cambian. Si persiste el entrecortado, el siguiente diagnóstico debe contrastar el avance real de fase y la cadencia del render, antes de seguir multiplicando claves. Eso no se implementa en este lote.

## Archivos

Fuente nueva `models_src/items/weapons/revision_18/`: modelo y copia4, configuración, cálculo, claves, exportación, hashes y comprobaciones. Generador `addon/tools/equipment_assets.mjs` apunta aR18; tests adaptados al formato de claves suaves. Versiones en package.json/lock, manifiestos, scripts/config/Version.js y release_manifest. Nuevo paquete/SHA0.1.43, documentos y evidencias. R17/R16 y entregas anteriores intactos. **Nada se marca Hecho ni validado por pruebas automáticas.**
