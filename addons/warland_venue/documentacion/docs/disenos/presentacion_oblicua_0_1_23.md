# Presentación0.1.23 · inclinación, aterrizaje y sombreado

El usuario solicita más partículas al aterrizar, textura más iluminada sin que el bloque emita luz y una caída menos vertical. Son refinamientos autorizados del evento; no se añade menú ni nuevas recompensas. Estado: Por validar en cliente.

## Trayectoria

Antes: altura habitual120 con desplazamiento lateral19,31, aproximadamente9,1° desde la vertical. Ahora se usa lateral min(altura×0,4;40), aproximadamente18,4° a120 de altura. Mismo rumbo, curva temporal, punto de contacto, asentamiento y control de cámara. En alturas reducidas la proporción alcanza21,8°. La cámara continúa mirando la posición efectiva.

El corredor destructivo y sus puertas se calculan con la misma función que mueve la entidad. La reserva temporal pasa a48 bloques alrededor del centro, hasta49 chunks según alineación; cantidad acotada y retirada al terminar. Cámara y cuerpo quedan incluidos. El barrido de recuperación cubre la nueva reserva. Se mantiene protección de contenedores y límites por tick.

Campo persistente propio `obliqueEntry`, sólo en eventos nuevos. Diario 6 para que lectores antiguos se detengan; registros anteriores sin el campo conservan trayectoria, reserva y planes previos. No se reordena un plan ya guardado. Se verifican serialización, vuelta a cargar, límites y lectores anteriores.

## Aterrizaje

Ráfagas finitas: polvo de fractura80→104 por emisión, escombros44→80, onda80→112 y48 chispas nuevas. Incremento máximo164 partículas en la secuencia nominal (dos ráfagas de polvo). Conservan vidas breves0,8–1,2s; sin emisores continuos, colisiones ni esperas nuevas de cámara. Texturas de partículas existentes; PNG sin cambios.

## Iluminación visual

Los PNG de0.1.22 permanecen idénticos. Los materiales de roca y núcleo usan `face_dimming:false` y `ambient_occlusion:0.35`, reduciendo el oscurecimiento de las caras. Núcleo antes emitía luz 8; ahora ambos bloques emiten0. No se añade PBR ni se exige Vibrant Visuals. Materiales de entidad conservados; la mejora de este tramo afecta el sombreado de los bloques y la trayectoria.

La API estándar documenta estos controles de sombreado, no una propiedad de bloque universal autoiluminada independiente del ambiente. Por tanto, no se promete brillo pleno en oscuridad total. Se busca una textura más visible sin iluminar el entorno; percepción real con gráficos sofisticados y móvil Por confirmar. Formato de bloques y mínimo de motor1.26.20 para el exponente numérico de oclusión.

Fuentes oficiales consultadas: [material_instances](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_material_instances?view=minecraft-bedrock-stable), [opciones de iluminación](https://learn.microsoft.com/en-us/minecraft/creator/documents/customblockrenderlighting?view=minecraft-bedrock-stable), [emisión instantánea](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/examples/particlecomponents/emitter_rate_instant?view=minecraft-bedrock-stable).

## Comprobación

423 pruebas automáticas pasan. Ensayo BDS aislado focal: ladera, obstáculo en trayectoria, contenedor tardío y recarga durante caída. Resultado y límites en [evidencias](../../evidencias/0.1.23/README.md). No equivalen a validar partículas ni sombreado de cliente. Una sola prueba humana breve de caída/nocturno, sin repetir minado/custodia ya fuera del alcance. Hito 0A continúa pendiente.
