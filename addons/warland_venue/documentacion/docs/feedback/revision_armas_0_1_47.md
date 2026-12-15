# Armas: elevación y reacción al sacrificio · 0.1.47

3 de diciembre de 2026. **Implementado; Por validar en cliente.** El usuario decide: «Siempre corazones rojos; reacción alternativa con Absorción». Se conserva el coste obligatorio de vida roja; no se declara validada la nueva presentación.

## Solicitud y vídeo

El usuario acepta la mejora de animaciones/partículas y pide dos ajustes: Pulso más ascendente y reacción de daño del personaje mientras paga Marchitamiento. `evidencias/Arma.mp4` actualizado a las 17:33, duración 180,350 s. Es el archivo más reciente; `Armas.mp4` era anterior. Se revisaron muestras de todo el vídeo y secuencias de tercera persona y del Pulso. [Contacto](../../evidencias/0.1.47/contacto.jpg), [tercera persona](../../evidencias/0.1.47/drenaje_36.jpg), [Pulso al final](../../evidencias/0.1.47/pulso.jpg).

Hecho por lectura: el drenaje de 0.1.46 usa `health.setCurrentValue`, que no invoca el daño nativo. El Pulso tiene impulso vertical 0,35. No atribuir al Pulso la muerte de un animal cuando también se ve ataque normal; el Pulso no llama a daño directo. El reporte del usuario confirma la mejora visual [ind]; el vídeo muestra controles PC, pero no certifica todos los casos del guion anterior ni móvil/multijugador.

## Cambios implementados

- `src/config/Equipment.ts`: `pulse.lift` pasa de 0,35 a **1,0**. Empuje horizontal 1,2, radio 4, Caída Lenta 60 ticks, coste 12 y recarga 12 s iguales.
- `src/bedrock/Equipment.ts`: sustituir cada resta directa por `applyDamage(1, {cause: EntityDamageCause.override})`, sin atacante. Cuatro pagos cada 4 ticks; total 4 HP, aproximadamente 0,8 s. No añade veneno/Wither al portador ni provoca daño secundario. Cancelación o error no fuerza una resta de salud de respaldo ni concede carga.
- Se conservan requisito inicial >4 HP, protección no letal de cada paso, identidad/ranura, interrupciones, recarga 14 s y carga 5 s después de completar. Arte, FP/TP, ataque nativo, partículas y selección de secundarios intactos.
- Con Absorción se usa la resta directa anterior: no se consume ningún corazón dorado ni se retira/reaplica el efecto. Se comprueba en cada paso, incluso si el efecto aparece o desaparece durante el drenaje. Creativo conserva también el coste directo anterior. Tras confirmar el pago, se añade sonido `game.player.hurt`, sacudida local 0,08 durante 0,12 s y gesto aditivo de torso de 0,16 s (fuente R21; X −3°, Z +6° máximos). El gesto comienza/termina en cero, no toca los huesos de las armas. La alternativa no simula tinte rojo ni aplica veneno real. La sacudida respeta la opción del cliente «Permitir sacudidas de cámara».

## Evidencia técnica y límites

529 pruebas automáticas pasan. Compilación: 63 JSON / 158 archivos. 7 archivos añadidos/modificados; 151 iguales a 0.1.46. Cambian Equipment, EquipmentEffects, configuración, tres archivos de versión y la animación corporal alternativa nueva. Los JSON de las armas, su arte y FP/TP aceptadas siguen idénticos. [Comparación](../../evidencias/0.1.47/cambios_paquete.json), [tests](../../evidencias/0.1.47/tests.log).

[Sonda BDS 1.26.62.1](../../evidencias/0.1.47/bds_drain_probe.log), aislada y sin Player:

| Caso | Resultado observado |
|---|---|
| Cuatro golpes `override` de 1 HP, separados por 4 ticks | Salud 20→16 y cuatro eventos `entityHurt`; no se pierde un golpe por el intervalo corto. |
| Con pechera de netherite mediante comando | Salud 20→16. No se afirma integridad de desgaste de armadura de Player. |
| Con Resistencia V | Salud 20→16. |
| Con Absorción II (8 HP dorados) | Los primeros ocho golpes no reducen salud roja; el noveno baja 1 HP. Cada golpe registra evento. |
| Ruta alternativa con Absorción | Salud roja 20→16, sin eventos de daño; una sonda posterior de nueve golpes confirma que los ocho HP dorados seguían intactos. Cuatro llamadas de animación aceptadas; no valida render. |
| Pulso 0,35 en vaca, espacio libre | Elevación máxima 0,913 bloques. |
| Pulso 1,0 en vaca, espacio libre | Elevación máxima 5,920 bloques, pico a los 12 ticks. |

No son alturas garantizadas para otros mobs/jugadores, resistencia al empuje, techos, pendientes o agua. Caída Lenta sigue durando 3 s; no garantiza salvación en desniveles grandes. La sonda acredita los eventos y trayectoria, no el parpadeo rojo/sonido/cámara del cliente.

Exploración: una primera sonda no pudo crear un husk por dificultad Pacífica. Se corrigió exclusivamente el entorno aislado: dificultad temporal Normal y restauración al finalizar. Otra sonda comprobó `applyDamage(0)`: devuelve false, no crea evento; se descartó como reacción cosmética. Los logs exploratorios se conservan junto al definitivo.

## Decisión sobre corazones dorados

Respuesta expresa: «Siempre corazones rojos; reacción alternativa con Absorción». Implementada con dos rutas de pago, nunca combinadas en un mismo paso. Fallos de sonido, animación o sacudida no reintentan ni duplican el coste. Si el daño nativo es rechazado, se interrumpe sin forzar salud por otra vía; mantiene la recarga y lo ya pagado. Los daños nativos pueden ser observados por otros sistemas, como el registro de daño reciente de la cámara. La reacción exacta y la interacción con invulnerabilidad/otros addons deben verificarse en cliente.

No hay un interruptor nuevo de Desarrollo. Respaldo: fuentes en `evidencias/0.1.47/respaldo_fuentes/` y paquete publicado 0.1.46 inmutable.

## Prueba breve · un único vídeo

Una persona, Supervivencia, suelo abierto y al menos 8 bloques libres encima, armas existentes, salud suficiente. Aproximadamente 1–2 minutos; una grabación continua. No repetir el estudio de poses.

| Caso | Acción / esperado | Resultado |
|---|---|---|
| P1 | Pulso frente a un mob a 2–3 bloques: sube claramente y cae con amortiguación. No golpear con ataque normal en esa toma. | [ ] No probado |
| P2 | Guadaña en TP: activar quieto y observar reacción de daño durante cuatro medios corazones; carga solo después. Repetir en FP tras 14 s. | [ ] No probado |
| P3 | Cambiar de ranura durante drenaje: no sigue cobrando, no concede carga; conserva recarga y coste ya pagado. | [ ] No probado |
| P4 | Con Absorción disponible, repetir Usar: baja vida roja, conserva dorada, reacción alternativa y carga al final. Registrar si está permitida la sacudida de cámara. Si no hay Absorción disponible, dejar este caso No probado. | [ ] No probado |

Registrar dispositivo, versión, caso/minuto, corazones rojos/dorados antes y después, aviso literal y elementos cercanos. Estados: Pasa / Falla / Rechazo conservador / No probado. El guion previo sigue pendiente solo en los subcasos no confirmados.

## Fuentes oficiales

- [Entity.applyDamage](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entity?view=minecraft-bedrock-stable): daño nativo y retorno booleano.
- [EntityDamageCause](https://github.com/MicrosoftDocs/minecraft-creator/blob/main/creator/ScriptAPI/minecraft/server/EntityDamageCause.md): causa `override`; la documentación no garantiza por sí sola inmunidad, absorción ni reacción visual, por eso se hizo la sonda.

Avisos conservados: `§c[Drenando vida: 0/2 corazones]`, `0.5/2`, `1/2`, `1.5/2`; después `§d[Corte imbuido: 5s · golpea un objetivo]`. Interrupción: `[Venue] Drenaje interrumpido: sin carga. Se mantienen la recarga y la vida ya consumida.` Error/rechazo nativo: `[Venue] La habilidad no pudo completarse. Conserva la recarga; avisa al administrador.`

Archivos fuente modificados: `addon/src/config/Equipment.ts`, `addon/src/bedrock/Equipment.ts`, `addon/src/bedrock/EquipmentEffects.ts`, `addon/tools/equipment_assets.mjs`, pruebas de adaptador/recursos, versión package/package-lock. Nuevos: `models_src/items/weapons/revision_21/`, `addon/tools/native_drain_probe.mjs` y `addon/tools/smoke_drain.py`. Recursos compilados exactos en la comparación de paquete. Documentación actualizada: informe, README, plan, changelog, historial, especificación de armas e índice de funciones/documentos/paquetes.

Fuentes complementarias: [sacudida y preferencia del cliente](https://learn.microsoft.com/en-us/minecraft/creator/commands/commands/camerashake?view=minecraft-bedrock-stable), [PlayAnimationOptions](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/playanimationoptions?view=minecraft-bedrock-stable), [sonido vanilla oficial](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/sounds/sound_definitions.json).
