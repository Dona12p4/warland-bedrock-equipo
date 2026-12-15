# Corrección de presentación · 0.1.2

Estado: **Por validar**. Alcance autorizado: corregir presentación; terreno después. El usuario eligió expresamente **Presentación V2 activada para este lote**. Evento, cámara, empuje, reducido y diagnóstico conservan sus valores existentes; en un mundo nuevo siguen OFF. Se mantiene la ruta anterior al apagar V2 en Desarrollo, sin evento activo.

## Evidencia y solución

La [auditoría independiente](../../evidencias/revision_pruebas_2026_12_01/auditoria_ayudante.md) identifica cámara fija, blanco demasiado alto, radio de 30 bloques frente a 59,414 en el vídeo, comandos sin acuse y relevo de 558 celdas que abre tarde la superficie. La causa única de la animación inmóvil **no está demostrada**. No se modifica la geometría, textura ni exportación R3 aprobada.

V2 mueve una entidad propia con las posiciones de raíz de R3: +48 bloques al aparecer, contacto en F32/1,6 s nominales y asiento en −6. El clip corporal derivado elimina esa traslación para no duplicarla; recibe un frame entero 0–80 sincronizado. La API aplica propiedades al siguiente tick: posible desfase de un tick y suavidad de red **por confirmar en cliente**. No se guarda el diario entero por cada frame.

La cámara consentida mantiene un punto despejado a (+24,+18,+24) y cambia el encuadre hacia el cuerpo cada dos ticks. Se devuelve al terminar/cancelar, cambiar de dimensión, daño/salud insegura o alcanzar ocho segundos. El área de carga V2 cubre XZ ±32; se comprueba capacidad antes de aparecer y se retira al finalizar. Audio: síntesis original de la maqueta R3, convertida a OGG mono y separada en caída/impacto; nombres propios, no espacial, ganancia por distancia y alcance de 30 bloques. No modifica sonidos vanilla/Sports. Mezcla, volumen y sincronía **por confirmar**.

Se recomienda observar a **15–30 bloques**: la exclusión de ocupantes es una caja XZ ±10, por lo que 11 bloques radiales no bastan en diagonal. La autorización individual de cámara no detecta por sí sola otro addon que controle al jugador: sigue siendo obligatorio no autorizarla durante un partido u otra actividad de cámara. Si no procede, el jugador recibe el motivo.

El plan conserva los mismos destinos finales, 24 núcleos y dos salidas: excavación de aire primero, de arriba abajo; cuerpo después, de abajo arriba. Solo se ordena antes de persistirlo. No se introducen estados temporales de bloques. Se conservan ocho celdas y 32 operaciones máximas por tick. La capa superficial de aire ocupa los primeros once ticks; el total sigue rondando 3,5 s tras contacto a 20 TPS. Tres emisiones finitas de 32 partículas prolongan el polvo hasta el relevo; apariencia y coste móvil **por confirmar**.

Los formularios reintentan únicamente `UserBusy`, como máximo ocho intentos separados cinco ticks; `UserClosed` termina. Una apertura pendiente por jugador y permiso revisado en cada intento. Ajuste/parcela/exclusión/cancelación/recuperación dan acuse del resultado, incluidas las órdenes sin operación pendiente.

## Recuperación y límites

- Estados 0.1.1 sin bandera siguen siendo legibles; sus eventos conservan V1 y su orden persistido. La preferencia V2 ON aprobada solo afecta a nuevos eventos. Estado muestra preferencia y variante efectiva.
- Cancelación/recarga durante preparación recupera condicionalmente celdas escritas. El barrido de visuales cubre ambos identificadores propios y todo el recorrido, incluso un corte entre spawn y guardado del ID.
- Al retomar tras carga tardía, la pose siempre se ajusta al frame acotado, incluso después de F80. Sin entidad visual se entra en recuperación, sin continuar silenciosamente.
- Un espectador desconectado o fallo opcional de cámara/audio no debe cancelar la construcción del resto.
- **No se implementa pausa por ocupación:** C02 y recuperación permanecen. Cambiar esa política corresponde a otro alcance. Tampoco cambian terreno admitido, daño de laboratorio, inventario, PvP, producción o equipo.

## Fuentes verificadas

[Animación y `anim_time_update`](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/visualreference/actor_animation.v1.8.0?view=minecraft-bedrock-stable), [propiedades de entidad](https://learn.microsoft.com/en-us/minecraft/creator/documents/introductiontoentityproperties?view=minecraft-bedrock-stable), [cámara con posición y blanco](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/camerasetposoptions?view=minecraft-bedrock-stable), [sonidos personalizados OGG](https://learn.microsoft.com/en-us/minecraft/creator/documents/addcustomsounds?view=minecraft-bedrock-stable), [esquema oficial Mojang de sonido no espacial](https://github.com/Mojang/bedrock-schemas/blob/main/schemas/rp/sounds/index.schema.json), [motivos de cierre del formulario](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/formcancelationreason?view=minecraft-bedrock-stable). Firmas contrastadas con tipos instalados `server` 2.6.0 y `server-ui` 2.0.0; no se usan capacidades posteriores como `Player.stopSound`.

El [guion único de este lote](../pruebas/PRUEBA_PRESENTACION_0_1_2.md) separa resultados automáticos de aprobación visual. No se marca ningún hito Hecho.
