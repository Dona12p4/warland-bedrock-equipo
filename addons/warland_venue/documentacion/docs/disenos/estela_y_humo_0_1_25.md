# 0.1.25 · estela más visible y retirada de la nube tardía

Solicitud autorizada a partir de «Comprobacion.mp4»: mantener el aspecto general, eliminar la repetición del humo y ampliar humo/chispas de la estela. No se crean botones. Estado: Por validar la corrección en cliente.

## Evidencia

Vídeo de23,2667s,1920×1080, meteor_121 nocturno sobre una ladera con árboles y construcciones próximas. [Secuencia0–19,5s](../../evidencias/revision_feedback_0_1_24/contacto.jpg) y [final20–23s](../../evidencias/revision_feedback_0_1_24/final.jpg). Se distinguen pulsos sucesivos de humo aproximadamente entre13y15s. El usuario acepta el resto de lo mostrado **Pasa [ind]**, de forma provisional («por el momento»); dispositivo/cliente/modo de esta grabación por confirmar. No implica validar inventario ni cerrar Hito0A.

## Ajuste

Se conservan el polvo de contacto y la cobertura anticipada al primer bloque, separados seis ticks nominales, que forman la nube inicial. Se elimina el refuerzo durante colocación y, si ya se preparó cobertura, la nueva ráfaga al completar el cuerpo. Máximo nominal de polvo de fractura: cuatro→dos emisiones de104partículas; vida0,85s intacta. Registros sin preparación conservan la cobertura de respaldo del relevo. No cambia el anticipo de cuatro ticks ni el envío final4+2, la cámara, el daño ni los planes.

Estela de humo: tamaño de billboard0,65→1,15 pasa a1,10→1,85; radio0,85→1,35, color algo más claro. Chispas: tamaño0,24 pasa a0,55→0,35 durante su vida; radio1→1,65, magenta/cian más visibles. Mismos7humo y5chispas por tanda, intervalos de2ticks y vidas1,6/1s. Sin aumentar emisores ni añadir luces. Las superficies transparentes son mayores: coste de mezcla en móvil por confirmar, no se promete igualdad de FPS por mantener el conteo.

PNG, geometría, texturas aprobadas,24núcleos y terrenos idénticos a0.1.24. Fuentes nuevas de partículas en `addon/assets/particles`, conservando R4 histórico. Build genera RP y el paquete con las mismas fuentes.

## Verificación

428pruebas pasan, incluida una secuencia de contacto/preparación/progreso/cierre que exige ausencia de ráfagas tardías y conserva el envío final. Verificación de recursos y paridad completa en [evidencia](../../evidencias/0.1.25/README.md). No se repite la matriz de impactos BDS: mecánica y terreno byte a byte idénticos; carga compartida comprobada al instalar. Una sola caída grabada permite valorar ambos cambios.

## Aviso nuevo del usuario sobre plantas marinas

Log compartido00:06:57, meteor_122: «No se puede crear el cráter: el terreno no es seguro. No se ha modificado ningún bloque. El cuerpo R8 tocaría agua interna todavía no registrada para restauración (-2,1,-4; minecraft:seagrass)». [Registro exacto](../../evidencias/0.1.25/rechazo_seagrass.log).

Hecho: rechazo durante survey, antes de cualquier escritura. `WorldPort.blockValue` detecta isWaterlogged y `classifyTerrainSafety` asigna waterlogged; el plan protege esa celda. Confirma el rechazo por hierba marina señalado por el usuario. **Falla** respecto de la intención de permitir vegetación ordinaria; queda **Por hacer** la corrección de soporte de plantas acuáticas, incluyendo conservación del agua y partes de plantas al despejar/recuperar. No se elimina esa comprobación sin registrar lo necesario para restaurar. Se mantiene separado del [fallo de recarga acuática](../feedback/incidencia_recuperacion_agua_0_1_23.md); este lote visual no corrige ninguno de los dos.
