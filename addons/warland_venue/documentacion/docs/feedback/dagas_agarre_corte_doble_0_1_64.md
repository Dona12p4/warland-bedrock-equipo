# Dagas · agarre FP y corte doble visual 0.1.64

**Instalada en 0.1.64; presentación R9 Por validar.** El usuario valora «Ya está mejor» la revisión anterior y pide mangos FP como espada, tamaño un poco mayor y participación visual de ambas dagas al atacar. No equivale a validar cada caso pendiente de R8.

## Evidencia y alcance

El usuario actualizó `Arma.mp4` durante la tarea: 4/12/2026 19:29:18, duración 14,0465 s. [Registro](../../evidencias/0.1.64/feedback.json), [reposo FP](../../evidencias/0.1.64/fp_reposo_nuevo.png), [secuencia FP, 8–12 s](../../evidencias/0.1.64/ataques_actual.jpg), [TP](../../evidencias/0.1.64/tp_actual.jpg). En reposo aparecen los mangos completos, separados del borde inferior; al atacar, el movimiento nativo arrastra la pareja y deja una daga fuera de encuadre mientras la otra se ve de canto.

R8 sólo tenía un clip de reposo. Las dos dagas FP dependen de la raíz de mano principal; en TP cada daga tiene su binding de mano. El ataque vanilla mueve principalmente el brazo derecho, y faltaba movimiento propio de la izquierda. La corrección agrega un corte visual coordinado por cada golpe, no dos impactos de daño ni alternancia de objetivos.

Se conserva el diseño aprobado, geometría, UV, textura, IDs, daño, durabilidad, cadencia de 0,35 s, cooldown de dash de 5 s, forja y otras armas. La izquierda continúa siendo cosmética y se oculta si la secundaria contiene un objeto real.

## Presentación

R9 baja ambos mangos FP y los inclina ligeramente hacia el centro para aproximar el agarre de una espada. Escala FP 0,85→0,95 (+11,8 %); reposo TP y su escala 1,10 permanecen idénticos a R8.

El corte usa el `attack_time` público del propietario, sin reloj de script adicional. Ambas dagas participan con un pequeño desfase visual; los offsets regresan exactamente a cero en los extremos. TP gira cada daga alrededor del mango sin trasladar el punto de agarre. **Los brazos del avatar conservan su movimiento vanilla**: no se sustituye el recurso global del jugador ni se afirma que el brazo izquierdo tenga una animación nueva.

Además del corte propio se atenúa el movimiento heredado en FP. La [fórmula vanilla publicada](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/animations/player_firstperson.animation.json) usa `first_person_item_rotation_factor`, un valor interno no expuesto al attachable; no se presupone que pueda leerse desde el propietario. La compensación emplea una envolvente estimada a partir de `attack_time`, con intensidad limitada. **No es una cancelación exacta demostrada**: el vídeo del cliente debe confirmar que ambas dagas permanecen visibles durante el corte. No se consulta ningún hueso o variable privada ni se cambia el formato del recurso para habilitar nuevas API.

La [documentación de animaciones de Mojang](https://mojang.github.io/bedrock-samples/Animations.html) describe la evaluación por frame y la suma de canales. Las transformaciones se calculan en el marco de huesos existente. El estudio aproxima los padres nativos; no reproduce todos los movimientos del cliente, FOV o skin.

Valores de la fuente: preparación 20 %, corte 35 % y recuperación 45 % del ciclo nativo de 0,35 s; izquierda desfasada el 8 % del ciclo (aprox. 28 ms). 65 muestras interpoladas, con reposo exacto al inicio y al final. Rotación local del corte FP llega a unos 42° en el eje principal; TP recorre 22° y conserva su posición de agarre. Ganancia de compensación FP 0,70; conserva un 30 % de la rotación estimada. No se alcanza ningún límite de la compensación.

Para afinar, la fuente es `revision_09/calcular_ataque.py`: `FP_SCALE` controla tamaño; las posiciones y rotaciones de reposo están en `build()`; `fp_rotation_phases`/`fp_position_phases` y `tp_pitch_phases` controlan el gesto. `GAIN` controla la atenuación del padre estimado. No cambiar la cadencia para ajustar sólo la presentación. Una revisión publicada se conserva; cualquier ajuste posterior debe hacerse en otra revisión.

[Fuente R9 y estudios](../../models_src/items/weapons/shadow_daggers/revision_09/README.md). R8 y paquetes publicados se conservan como respaldo.

## Una prueba visual breve

Reconectar al servidor con el recurso actualizado. Usar las dagas existentes; secundaria vacía al comenzar. No hace falta repetir la forja.

| Caso | Esperado | Resultado |
|---|---|---|
| FP reposo y caminar | Mangos hacia los extremos inferiores, leve inclinación como espada, tamaño algo mayor y centro libre | No probado |
| FP un ataque y varios seguidos | Las dos dagas participan, regresan al reposo y mantienen la cadencia actual | No probado |
| TP frontal y lateral | Corte propio de las dos dagas; punto de agarre fijo en cada mano, sin cambiar reposo | No probado |
| Cambiar ítem o cámara durante el corte | Sin pose colgada ni dagas invisibles al volver | No probado |
| Ocupar y vaciar secundaria | Conserva el objeto real; izquierda cosmética se oculta y reaparece | No probado |

Registrar Pasa / Falla / Rechazo conservador / No probado, dispositivo y cámara; FOV y skin si se conocen. No se marca ningún hito Hecho. Pasiva de escudo, forja personal, recarga al reconectar de primera pareja e Hito 0A continúan pendientes.

## Entrega técnica

625 pruebas pasan; 5 archivos cambiados y 177 idénticos a 0.1.63. 1903 protegidos intactos. Carga aislada y compartida sin errores nuevos. [Verificación](../../evidencias/0.1.64/entrega_verificada.json). Presentación en cliente No probado.
