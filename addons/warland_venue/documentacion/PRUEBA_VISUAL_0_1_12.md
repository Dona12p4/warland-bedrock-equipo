# Venue · guion visual vigente

[Inicio](README.md) · [Qué se corrigió y límites](docs/disenos/diseno_relevo_0_1_12.md)

**Mecánica 0.1.12 oficial desde 0.1.13 por decisión del usuario.** Incluye los cambios posteriores de empuje obligatorio y sonido lejano. El recorrido 0.1.20 fue aceptado por el usuario en «prueba.mp4»; el resto se conserva como referencia, sin exigir repetir pruebas ya aportadas. Un administrador puede hacerlo solo. Segundo jugador únicamente si se comprueba recepción simultánea de cámara. No hay interruptores de versión: terreno, cráter, despeje y relevo son automáticos. No exige permisos personales de cámara. Modo reducido disponible (sello 10 s, evento 1 min), sin modificar automáticamente tu preferencia actual.

Registrar dispositivo/modelo, versión del cliente, número de jugadores y qué había cerca. Resultados: **Pasa / Falla / Rechazo conservador / No probado**, con avisos exactos. Este guion sustituye el recorrido visual anterior; no repite las pruebas de inventario.

## Prueba actual0.1.26 · agua y plantas, un solo lote

Un administrador. Preferir una orilla con terreno sólido, agua y hierba marina/kelp en la trayectoria. Registrar dispositivo, versión, modo gráfico, acompañantes y bloques cercanos. No hace falta repetir la revisión estética ni las pruebas de inventario.

|Orden|Acción|Esperado|Resultado|
|---|---|---|---|
|1|Lanzar en la orilla con plantas marinas.|Sin rechazo por `seagrass`/`kelp`; caída y formación terminan sin actor superpuesto ni `Error: phase`.|[ ]|
|2|Esperar apertura y picar un núcleo con herramienta admitida.|Un Fragmento Astral; el evento no queda en recuperación.|[ ]|
|3|Limpiar y abrir Estado.|«Limpieza terminada. Se retiró el meteorito; el cráter y la destrucción del impacto permanecen.» y «Sin evento activo.»; se puede iniciar otro.|[ ]|

Resultados: Pasa / Falla / Rechazo conservador / No probado. Copiar aviso exacto ante cualquier fallo. Los contenedores siguen excluidos; no hace falta arriesgar uno propio para esta prueba.

## Referencia0.1.25 · una caída

Un administrador, una grabación breve desde la caída hasta la devolución de cámara. Registrar dispositivo, cliente, modo gráfico y entorno; copiar el aviso exacto si aparece un rechazo.

|Acción|Esperado|Resultado|
|---|---|---|
|Observar la caída.|Estela de humo y chispas magenta/cian más grandes y visibles.|[ ]|
|Observar contacto y formación.|Cobertura inicial, sin nueva nube al terminar de aparecer el cuerpo; control devuelto.|[ ]|

Pasa / Falla / Rechazo conservador / No probado. No repetir minado/inventario para este ajuste. Plantas marinas y recuperación acuática siguen pendientes: este paquete no cambia terreno.

## Referencia0.1.24 · grietas y relevo

Una grabación breve por un administrador, preferiblemente nocturna. Registrar dispositivo, cliente, modo gráfico y entorno; copiar cualquier aviso inesperado exactamente. Sin avisos nuevos.

|Orden|Acción|Esperado|Resultado|
|---|---|---|---|
|1|Iniciar un evento nuevo y observar contacto/cambio de forma.|Humo cubre el comienzo de aparición de bloques, refuerzo breve y control devuelto. Sin nube que se repita indefinidamente.|[ ]|
|2|Acercarse a roca y núcleo.|Roca oscura de «Diseño», grietas magentas más luminosas; suelo vecino no iluminado por el bloque.|[ ]|

Pasa / Falla / Rechazo conservador / No probado. No se exige repetir minado, muerte ni limpieza para este ajuste. Contraste visual dependiente del ambiente; no se promete autoemisión total en oscuridad. Caída/inclinación aceptadas en la muestra0.1.23 se conservan.

## Referencia0.1.23 · una caída y aspecto nocturno

Un administrador; una sola grabación. Mantener preferencias actuales. Registrar dispositivo, cliente, modo gráfico y qué había en el recorrido. Pasa/Falla/Rechazo conservador/No probado; copiar exacto cualquier aviso inesperado.

| Orden | Acción | Esperado | Resultado |
|---|---|---|---|
|1|Iniciar una caída y dejar terminar la cámara.|Desplazamiento lateral más visible; despeje coincide con la entidad, contacto en el punto final y control devuelto.|[ ]|
|2|Observar el aterrizaje.|Más escombros, onda y chispas breves; sin nube persistente ni espera adicional de cámara.|[ ]|
|3|Mirar roca y núcleo de noche y su suelo vecino.|Menor sombreado de textura; ninguno ilumina el terreno como una lámpara. Mineral sigue reconocible.|[ ]|

Sin avisos nuevos. No se pide repetir minado, muerte o limpieza para valorar este lote. El brillo depende del cliente y de la luz ambiente; no se promete autoiluminación absoluta. Registros anteriores pueden conservar su trayectoria anterior hasta terminar; probar un evento nuevo.

## Prueba0.1.22 · referencia · sólo brillo

Un administrador, sin repetir caída/minado/limpieza como requisito. Inspeccionar un meteorito de noche y acercarse a roca/núcleo: deberían verse más claros conservando grietas y contraste lila. Si ya hay bloques colocados, basta reconectar con el RP nuevo para ver el material actualizado. El fragmento no cambia. Registrar dispositivo, cliente, modo gráfico y una captura o toma breve.

- [ ] Brillo nocturno de corteza: Pasa / Falla / Rechazo conservador / No probado.
- [ ] Veta lila reconocible y detalle conservado: Pasa / Falla / Rechazo conservador / No probado.

No hay avisos nuevos; copiar exacto cualquier aviso inesperado. El usuario ya acepta el funcionamiento visto en «Diseño.mp4»; los recorridos siguientes se conservan como referencia.

## Prueba0.1.21 · referencia · solo apariencia R9

Un administrador; no necesita segundo jugador. Una grabación breve con la versión visible. Mantener los ajustes actuales; no se exige repetir daño, muerte, terreno ni limpieza ya aceptados. Si quieres extraer rápido un fragmento nuevo, reducidoON antes de iniciar (sello10s); también sirve uno que ya conserves.

| Orden | Acción | Esperado | Resultado / aviso exacto |
|---|---|---|---|
| 1 | Ver una caída y acercarse al cuerpo. | Detalle pétreo de escala Minecraft; misma forma y transición. Corteza sin vetas lilas de mineral. | [ ] |
| 2 | Mirar roca y un núcleo a corta distancia, de día y con poca luz. | Veta lila distingue el mineral; no cuadros negros, transparencia accidental ni brillo blanco lavado. | [ ] |
| 3 | Ver Fragmento astral en inventario, mano y soltado al suelo. | Ítem estrecho/quebrado con fondo transparente, detalles lila/turquesa; no un bloque cuadrado. | [ ] |

No hay avisos nuevos en esta entrega. Registrar Pasa/Falla/Rechazo conservador/No probado, dispositivo, versióncliente, modo gráfico y cercanía. Si aparece un aviso inesperado, copiarlo exacto. El ciclo aceptado0.1.20 se conserva debajo como evidencia.

## Prueba única de 0.1.20 · resultado Pasa [ind] en la muestra

Un administrador, en una parcela fija con pendiente pronunciada. No hacen falta más jugadores. Para hacerla rápida, **Duración reducida ON antes de iniciar** (sello 10 s, retirada automática al minuto); esta entrega no cambia la preferencia guardada. Si se conserva OFF, el sello dura tres minutos. Usa supervivencia y un pico de diamante/netherite, con espacio libre para recoger un fragmento. Colócate fuera del golpe, al menos 30 bloques del centro, antes de iniciar; no se prueba muerte en este recorrido.

| Orden | Acción | Esperado | Resultado / aviso exacto |
|---|---|---|---|
| 1 | Grabar e iniciar una caída fija sobre la pendiente. | Despeje y contacto visibles; fogonazo sin grandes láminas lilas, polvo breve cubre el cambio de silueta y vuelve el control. No prolonga la toma hasta terminar el borde exterior. | Pasa [ind], usuario; vídeo «prueba.mp4». |
| 2 | Acercarse e inspeccionar la masa por delante y desde abajo. | Conserva la masa de 0.1.19 asentada en el relieve y su corteza/señal lila; este lote no cambia la geometría. | Pasa [ind], usuario; vídeo «prueba.mp4». |
| 3 | Tras abrirse el sello, picar un núcleo lila con diamante/netherite y recogerlo. | Un Fragmento astral; ningún mineral decorativo confundible con roca común. Apuntar cantidad recogida. Si aún está sellado, esperar el tiempo indicado. | Pasa [ind]: 3 fragmentos recogidos en supervivencia. |
| 4 | Cancelar/limpiar desde el menú tras recogerlo. | Retira el cuerpo y fragmentos restantes, conserva cráter/destrucción aprobada y el ítem recogido. Observadores cerca no bloquean toda la limpieza. | Pasa [ind]: limpieza manual y 3 fragmentos conservados después. |

Registrar **Pasa / Falla / Rechazo conservador / No probado**, dispositivo, cliente, versión de Venue, modo gráfico, jugadores y qué había cerca. Guardar una sola grabación. Con reducido ON, limpiar antes de la retirada automática; si llega primero, registrar que fue automática en lugar de atribuirla al botón.

Avisos de apertura y cierre:

- «[EVENTO] El núcleo de Impacto Astral se ha estabilizado. Ya puedes extraerlo.»
- «[Venue] Limpieza terminada. Se retiró el meteorito; el cráter y la destrucción del impacto permanecen.»

Avisos esperados si corresponde: «[EVENTO] El núcleo sigue sellado. Se estabilizará en {n} s.» y «[EVENTO] Necesitas un pico de diamante o netherite.». Copiar íntegro cualquier aviso de recuperación. No repetir muerte/respawn en este lote: la prueba de custodia completa y PvP regional viene después del cierre visual explícito del usuario.

Resultado registrado: [revisión del vídeo y alcance](docs/feedback/revision_feedback_0_1_20.md). No repetir este recorrido como condición para comenzar el siguiente tramo; muerte/respawn y PvP regional siguen pendientes.

## Recorridos anteriores · referencia, no repetir

| Orden | Acción | Resultado esperado | Resultado / evidencia |
|---|---|---|---|
| 1 | Grabar e iniciar un meteorito aleatorio desde Desarrollo. | Mantiene separación 128–256. Madera, arena, grava, hojas y hierba no provocan el rechazo antiguo de «datos conservados». Un contenedor afectado sí protege el sitio e identifica causa/posición. | [ ] |
| 2 | Observar desde «El firmamento se fractura…» hasta volver al jugador. | Entidad R6 desde el inicio visible; despeja el recorrido sin construir sólidos delante de sí. Anotar pausa, silueta negra, paisaje incompleto o cámara que deje fuera el impacto. | [ ] |
| 3 | Observar contacto y relevo. | La masa se forma tras aterrizar, conserva silueta, desaparece la entidad y vuelve el control con transición breve. La cola exterior no debe retener la cámara; no hay corte normal por tiempo fijo antes del relevo. | [ ] |
| 4 | Acercarse y señalar una veta lila antes de picar. | La veta pertenece a un núcleo real. La roca común conserva placas oscuras sin falsas vetas de mineral. Si sigue sellado, avisa del tiempo pendiente; no debe entregar fragmento antes de abrir. Se mantienen 24 núcleos totales. | [ ] |
| 5 | Administrador: cancelar/limpiar. | Retira restos propios; conserva contenedores/objetos. La destrucción de un impacto completado permanece. Observadores cerca no bloquean toda la limpieza. | [ ] |

Avisos a copiar si aparecen:

- «[EVENTO] El núcleo sigue sellado. Se estabilizará en {n} s.»
- «[EVENTO] Necesitas un pico de diamante o netherite.»
- «[Venue] La distancia a los jugadores cambió y el sitio ya no cumple 128–256 bloques del más cercano. Se buscará otro antes de iniciar la caída.»
- Anuncio del impacto: «[EVENTO] Un fragmento celeste ha impactado en el Overworld cerca de X: {x}, Z: {z}. Las coordenadas son aproximadas.»

No hace falta buscar un cartel, bloque técnico o construir un cofre para este recorrido. Si aparece un rechazo, guardar el texto entero y el entorno: los datos especiales sin recuperación y los límites del mundo tienen un motivo propio. Si se retiene la cámara, registrar primero y usar `/warland_venue:camara`.

Comprobación del menú simplificado, si se revisa en cliente: Desarrollo debe mostrar únicamente Evento, Duración reducida, Cámara y Diagnóstico como interruptores; mantiene lanzamiento aleatorio, parcela y ensayo de inventario. Resultado: [ ].

## Comprobación breve de 0.1.15

Sin repetir los lotes anteriores: una grabación con un inicio aleatorio lejano y un inicio fijo en supervivencia basta para revisar estas correcciones. Un administrador solo; segundo jugador opcional para comparar audio simultáneo. Para el caso letal usar muestras de prueba, pues muerte/respawn/inventario siguen Por validar.

| Orden | Caso | Esperado | Resultado |
|---|---|---|---|
| 1 | Aleatorio; quedarse en el punto de inicio. | Caída y explosión audibles, más bajas por distancia. Observar si disminuyen las pausas del descenso/relevo. No debe pedir activar Empuje. | [ ] |
| 2 | Parcela fija sobre tierra/césped; acercarse al impacto en supervivencia. | No se cancela por el jugador: golpe único y empuje físico. Sin armadura y muy cerca puede ser letal; en el borde, daño menor. No TP. Cámara devuelta al recibir golpe/impulso. Copiar salud y distancia aproximada. | [ ] |
| 3 | Después de formación, limpiar desde cerca. | Conserva inventarios/contenedores, permite retirar los restos y queda el cráter permanente. Si hubo muerte, comprobar muestras y respawn antes de declarar resultado. | [ ] |

Si aparece «[Venue] Excavación detenida: el terreno cambió. Recuperación pendiente.», copiar Estado completo: ahora el diagnóstico incluye material esperado y actual. Una espera de ocupación devuelve cámara y reintenta el empuje; no cancela por tiempo. Registrar si queda atascado, sin declararlo Pasa porque no desaparezca.

## Resultados del usuario

**0.1.20, «prueba.mp4»: Pasa [ind], usuario.** Presentación aceptada, extracción en supervivencia, 3 fragmentos conservados tras limpieza manual. [Evidencia y límites](docs/feedback/revision_feedback_0_1_20.md). Sin hito Hecho ni validación de muerte/respawn.


**0.1.19, «caida feedback»: revisión del agente, pendiente de aceptación del usuario.** Asentamiento mejor en la ladera mostrada, cámara devuelta y limpieza visible completa; salto de silueta aún perceptible y planos lilas en contacto. Extracción **No probado**: el sello seguía activo (reducidoOFF). No se marca Pasa general ni se prueba custodia. [Evidencia](docs/feedback/revision_feedback_0_1_19.md).


**0.1.17, feedback nocturno:** el usuario acepta presentación y limpieza mostradas y pide continuar con la fractura. Dos relevos nocturnos revisados; condición del negro cerrada para esta muestra. No implica aceptación de R8, móvil ni inventario. [Informe](docs/feedback/revision_feedback_0_1_17.md).

**0.1.16, Feedback update y nocturno actualizado:** Falla visual: destello negro de aproximadamente 50/83 ms en las dos caídas diurnas y 67 ms en la nocturna. La cámara regresa en las tres; el regreso anticipado del segundo caso coincide con daño. No hay validación general de rendimiento, móvil o inventario. [Tiempos y procedencia](docs/feedback/revision_feedback_0_1_16.md).

**0.1.15, feedback improves del 02/12:** Pasa limitado a sonido audible (confirmación del usuario) y muerte debajo del impacto (vídeo + log: 38,33 a 0,5 bloques, salud 20→0). Reaparece el jugador. Falla visual: excavación escalonada y forma demasiado redonda; se ve silueta negra durante el relevo. Inventario completo, empuje no letal y curva completa de audio No probado. Entorno: ladera con árboles en aleatorio; parcela fija en pradera cerca de construcciones, supervivencia/Pacífico en el golpe. **[PC] Bedrock 1.26.65, gráficos sofisticados, sin Vibrant Visuals**, confirmado por el usuario; hardware no aportado. [Vídeos, avisos y alcance](docs/feedback/revision_feedback_0_1_15.md).


**Resultado aportado el 02/12:** daño del segundo impacto en «Feedback caida.mp4» correcto según el usuario. Pasa limitado al golpe observado; no acredita muerte/inventario. [Detalle](docs/feedback/revision_feedback_caida_0_1_12.md).

Dispositivo/modelo: — · cliente: — · Venue: — · jugadores: — · entorno: —

Vídeo y avisos exactos: —
