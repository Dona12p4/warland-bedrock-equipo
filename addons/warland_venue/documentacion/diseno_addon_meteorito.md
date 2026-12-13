# Impacto Astral · diseño del addon de meteoritos

[Inicio de Venue](README.md) · [Archivo documental](docs/README.md)

Fecha del diseño base: 30 de noviembre de 2026. **Registro de P1–P5 y R3; no describe por sí solo la versión actual.** La entrega vigente es 0.1.11: consultar [funcionalidades](FUNCIONALIDADES_PARA_DISENADOR.md), [plan](PLAN_DESARROLLO.md) y [diseño del despeje](diseno_despeje_0_1_11.md). La revisión humana continúa Por validar.

Las decisiones de experiencia proceden de la [especificación aportada por el usuario](<docs/decisiones/respuestas_del_usuario.md>). Este documento desarrolla su implementación prevista, sus límites y su prueba; **no acredita funcionamiento en Bedrock**. Las [aprobaciones P1–P5](docs/decisiones/aprobaciones_p1_p5.md) resuelven las propuestas pendientes del cuerpo original. El [feedback visual 02](docs/feedback/feedback_visual_meteorito_02.md) congela materiales y actualiza P4: cráter excavado y limpieza que conserve el hueco. La [R3](models_src/meteorito/README.md), con caída de 1,6 s y estallido, recibió aceptación visual expresa y autorización de implementación. El primer [laboratorio 0.1.0](evidencias/0.1.0/README.md) quedó registrado con su [guion](docs/pruebas/PRUEBA_METEORITO_0_1_0.md); PvP/producción permanecen bloqueados por P1. El diseño objetivo que sigue se conserva como referencia y no equivale a alcance ya implementado.

## 0. Fuentes, alcance y fiabilidad

- **Decisiones del usuario:** la especificación enlazada arriba y las instrucciones de esta conversación. Sustituye las recomendaciones contradictorias de la [primera propuesta](docs/decisiones/propuesta_inicial.md): activación manual, un meteorito por defecto y cinemática solo cercana.
- **Referencia visual:** [GIF del meteorito](<referencias/meteorito referencia>), inspeccionado visualmente. Sirve como referencia de volumen irregular, roca fragmentada y contraste; no demuestra dimensiones o rendimiento.
- **Referencia visual posterior:** [meteorito astral](<referencias/referencia meteorito.jpeg>), inspeccionado antes de modelar: corteza oscura, placas y grietas violetas/cian. El cráter real queda autorizado expresamente por el feedback visual 02, no por interpretar la imagen.
- **Método:** [referencia de Sports](../sports_data/REFERENCIA_PROYECTO.md), [plan](../sports_data/PLAN_DESARROLLO.md), [historial de pruebas](../sports_data/CHANGELOG_PRUEBAS.md), [historial de versiones](../sports_data/HISTORIAL_VERSIONES.md), [auditoría](../sports_data/auditoria_arquitectura.md), diseños de [A](../sports_data/diseno_jugadores_por_partido.md) y [C](../sports_data/diseno_lote_c.md), guiones [A1](../sports_data/PRUEBA_LOTE_A1.md) y [B](../sports_data/PRUEBA_LOTE_B.md) y [dirección gráfica](../sports_data/DIRECCION_GRAFICA.md). Todos permanecen en solo lectura.
- **Lore:** skill `warland-eventos`, referencias `lore_warland3.md` y `contexto_warland.md`. El Dios y la Oscuridad son las únicas bases narrativas utilizadas; no se crean personajes, facciones ni desenlaces.
- **Hecho de código/documentación:** lectura local o documentación oficial identificada. **Decisión:** instrucción del usuario. **Propuesta/estimación:** solución o cifra aún pendiente de aprobación y medida. **Por confirmar:** comportamiento que necesita pruebas o información del servidor.

El desarrollo y la documentación viven exclusivamente en `warland_3/venue/`. El addon y sus futuras entregas `.mcaddon` son independientes de Sports, la Garra y los addons del otro administrador. Coexistir no significa fusionar paquetes ni compartir sus UUID. No se modifica el mundo habitual ni se despliega nada durante el diseño.

## 1. Ficha del evento

### 1.1 Resumen y gancho de lore

**Impacto Astral:** un fragmento de piedra oscura y energía luminosa cae en el Overworld; los jugadores localizan sus restos, esperan la estabilización del núcleo y extraen mineral mientras deciden cooperar o disputar el lugar.

El origen permanece ambiguo entre Luz y Oscuridad. Los anuncios no atribuyen el envío al Dios ni revelan planes de la Oscuridad. El nombre procede del documento del usuario. El evento no desarrolla el set Astral, habilidades ni el futuro de Warland 4.

### 1.2 Experiencia y participantes

1. Un administrador inicia el evento. Se comprueban permisos, configuración, terreno, exclusiones, capacidad y recuperación pendiente antes de anunciar una caída.
2. Se prepara una ubicación segura. Los jugadores reciben el aviso. Solo espectadores cercanos cuya elegibilidad se pueda comprobar reciben cámara; los demás conservan su perspectiva.
3. Tras el impacto confirmado se publican X/Z aproximadas, se activa el ámbito del evento y comienza el reloj común.
4. Durante los primeros tres minutos el núcleo no se puede extraer. La corteza puede prepararse para la excavación si se aprueba la propuesta de §1.5.
5. Al estabilizarse el núcleo comienza la extracción. El apoyo de sonido y partículas permite localizar el meteorito al acercarse.
6. A los treinta minutos cesa la extracción y se inicia la retirada de restos propios. El mineral recogido permanece en los inventarios y almacenes.

El usuario indica un flujo habitual de 4–6 jugadores; la especificación también dice «diarios», por lo que no se convierte esa cifra en una medición de simultaneidad. Un meteorito por defecto. La cantidad explícita tiene prioridad sobre cualquier escalado; se propone un máximo inicial de dos, pendiente de aprobación y rendimiento.

### 1.3 Tipo y cadencia

Exploración, minería y disputa PvP localizada. El MVP se activa manualmente; **no programa todavía viernes ni sábado**, ni ejecuta eventos al arrancar. El marco reserva una interfaz de programación para una entrega posterior. La hora futura se definirá en `America/Bogota` con el otro administrador.

### 1.4 Cronología y relojes

| Momento | Regla o propuesta |
|---|---|
| Preparación | Sin anuncios de impacto ni recompensas hasta comprobar el emplazamiento. Tiempo de preparación con límite y cancelación. |
| Preaviso | Propuesta: 3 segundos, mensaje «El firmamento se fractura…». |
| Caída | Propuesta: secuencia visual de 5–6 segundos; la trayectoria debe terminar en el emplazamiento comprobado. |
| T0 | Impacto confirmado; comienza el intervalo activo y se guardan los plazos. |
| T0 + 180 s | Se permite extraer el núcleo. No se reinicia el sello cuando llega otro jugador. |
| T0 + 1800 s | Se bloquea nueva extracción y se inicia limpieza. No se esperan otros treinta minutos si el núcleo quedó vacío. |
| Limpieza pendiente | Estado explícito si falta cargar una zona o resolver un conflicto; no anunciar «limpio» antes de comprobarlo. |

**Propuesta de recuperación:** guardar fechas límite absolutas y comprobarlas periódicamente; el tiempo continúa mientras el servidor está apagado. Al volver, un evento vencido pasa directamente a limpieza, sin nueva caída ni nueva recompensa. Esto difiere deliberadamente del reloj pausado de fútbol y necesita aprobación. «Exactos» define el umbral lógico de 180 segundos: un servidor detenido o con lag no puede ejecutar una transición en ese instante físico. Ninguna extracción se acepta antes del umbral aunque el anuncio se retrase.

### 1.5 Reglas

- **Dimensión:** Overworld. No colocar en Nether ni End. No revelar Y en mensajes públicos.
- **Pista:** propuesta de concretar el error como dos desplazamientos enteros independientes entre −200 y +200 para X y Z; se eligen una vez por impacto y se conservan tras recarga. Es un margen por eje, no un radio circular de 200. No dar pistas nuevas que permitan promediar y localizar el centro exacto.
- **Entrada:** acercarse al lugar permite participar; no se crean equipos ni se altera la afiliación deportiva. Antes de entrar debe ser legible el aviso de PvP y conservación de inventario.
- **Herramienta:** se conserva el requisito inicial de pico de diamante o netherite. La dureza y la autorización de rotura son controles distintos. Las herramientas de otros addons no se aceptan automáticamente por su nombre.
- **Sello:** el núcleo permanece indestructible durante tres minutos. Propuesta: permitir picar únicamente la corteza durante la espera, sin drops de mineral y sin adelantar el núcleo mediante explosiones o pistones.
- **Muerte:** el requisito es muerte real dentro del ámbito activo, inventario completo conservado y reaparición normal en cama/spawn. No se sustituye silenciosamente por teletransporte o derrota simulada. La solución técnica es una condición de entrada a la implementación funcional (§4.2).
- **PvP:** radio solicitado de 50 bloques. Se propone cilindro horizontal, con suelo y techo delimitados al registrar el sitio para no afectar cuevas o construcciones en otra altura. La forma vertical y el alcance fuera de la zona requieren la decisión P2 de §12.
- **Proyectiles y borde:** propuesta: solo autorizar un ataque de evento si atacante y víctima están dentro del mismo ámbito activo y fuera de exclusiones; un disparo desde fuera o que alcance a alguien fuera se rechaza. Daño indirecto y fuentes no atribuibles necesitan casos propios.
- **Desconexión:** no confiscar objetos ni duplicar recompensas; no mantiene por sí misma una participación deportiva ni reinicia el evento. La política de protección del inventario se resuelve con la ubicación y estado vigentes, no con una lista antigua de asistentes.
- **Teletransporte:** no se presupone que existan `/home` u otros comandos. Cualquier desplazamiento exige reevaluar el ámbito del evento; no bloquear comandos ajenos por defecto.
- **Fin/cancelación:** no retirar mineral extraído. Avisar antes del cierre y proporcionar salida segura si la retirada de bloques dejaría a alguien suspendido o encerrado. La cancelación impide nuevas activaciones y extracción, pero conserva las tareas de recuperación pendientes.

### 1.6 Recompensas y economía

Incluye roca exterior, bloque de núcleo y fragmento/mineral bruto. No incluye armaduras, armas, habilidades, recetas de equipo, moneda ni un sistema de comercio nuevo.

**Propuesta para balance inicial, no decisión:** 24 bloques extraíbles de núcleo por meteorito, un fragmento por bloque, sin multiplicación por Fortuna y sin obtención del bloque de núcleo mediante Toque de seda. Un máximo ordinario de dos meteoritos por semana daría hasta 48 fragmentos; el administrador podría realizar pruebas en un mundo separado sin alimentar la economía. Estas cifras se revisan contigo antes de programar. Un reintento técnico nunca consume otra cuota ni genera otro núcleo.

Fuente: extracción de los bloques de ese impacto. Sumidero actual: ninguno diseñado; los usos de forja y equipo pertenecen a otra entrega. Por ello debe limitarse la emisión y registrarse la producción. Los fragmentos conservados son permanentes; los restos del evento son temporales. El intercambio entre jugadores queda sujeto al sistema de comercio real, sin integrarlo ni inventar precios.

### 1.7 Componentes, fallos, móvil y coste

Los componentes y hechos técnicos se detallan en §3–§6; recuperación y seguridad en §7; hitos y MVP en §8. En móvil no se añaden botones de precisión ni combinaciones de controles: buscar, caminar y minar usan las acciones normales. Sonido, color y texto se complementan; ninguna pista depende solo del audio o de distinguir cian de violeta. Los casos y mensajes exactos están en §9. Las decisiones pendientes están en §12.

## 2. Ficha del mineral bruto

| Aspecto | Definición |
|---|---|
| Rol e identidad | Recurso persistente de este evento; no concede mejoras de combate en esta entrega. «Fragmento astral» es el nombre propuesto por el documento del usuario. |
| Origen | Bloque de núcleo estabilizado, dentro de un impacto vigente y con herramienta autorizada. Cantidad y cuota: propuestas de §1.6. |
| Piezas incluidas | Roca exterior, núcleo sellado/abierto y fragmento bruto. Estados visuales del núcleo no generan dos recompensas. |
| Comparación con vanilla | No es arma ni armadura; no modifica daño, defensa, velocidad o gravedad. El acceso inicial exige diamante/netherite. |
| Habilidades | Ninguna. El pulso y el sonido pertenecen al meteorito del mundo, no a cada fragmento del inventario. |
| Rendimiento | Ítem pasivo, sin seguimiento periódico de cada unidad ni efectos sobre el jugador que lo guarde. |
| Recursos | Icono legible a tamaño real y textura de núcleo coherente con la corteza; propuesta de icono 32×32 y texturas de bloque 16×16, sujetas a revisión visual. |
| Equilibrio y retirada | No borrar existencias obtenidas al desactivar el evento. Conservar identificadores; si se retira la mecánica, mantener las definiciones de los ítems mientras existan en mundos. |
| Pruebas | Rotura permitida/denegada, inventario lleno, drop y recogida, dos jugadores, encantamientos, muerte, traslado a cofre, cierre y recarga. |

Identificadores propuestos para aprobar antes de congelarlos: `warland_meteor:rock`, `warland_meteor:core`, `warland_meteor:fragment`, `warland_meteor:falling_meteor`. El marco usaría `warland_venue:*` para datos y herramientas comunes. No reutilizar `warland:sports_menu`, etiquetas de equipos, UUID ni claves de Sports.

## 3. Dirección visual y flujo de Blockbench

### 3.1 Lectura de la referencia

La referencia presenta un cuerpo casi esférico, construido con volúmenes angulosos de roca y zonas naranjas incandescentes. Se toma la relación entre masa oscura, grietas y partículas; la propuesta de Warland cambia la paleta y la distribución para tener identidad propia. La imagen no fija escala, topología, UV, número de cubos ni animaciones exportables.

### 3.2 Propuesta del meteorito propio

- **Volumen:** esfera irregular de unos 9 bloques de diámetro, con tres masas principales desiguales, depresiones y fragmentos pequeños adheridos. Tamaño aprobado en P4; el modelo cuenta con salientes hasta 9,63 bloques.
- **Corteza:** negros de obsidiana, grises de pizarra y basalto quemado; bordes ligeramente más claros para que la forma se lea también de noche. «Obsidiana» describe la paleta, no obliga a utilizar ese bloque vanilla.
- **Grietas:** violeta `#9D4EDD` dominante, cian `#00F5D4` como contraste y magenta en puntos escasos. Brillo concentrado en el núcleo, materiales aprobados y congelados. El flash blanco/violeta breve de impacto sí está solicitado en el feedback 02.
- **Núcleo sellado:** líneas luminosas contenidas y pulso lento. **Abierto:** el mismo volumen con cambio inequívoco de patrón y anuncio de texto. No depender solo del color para reconocer la apertura.
- **Caída:** picada diagonal desde mayor altura, con velocidad inicial alta y aceleración; contacto a 1,6 s / F32. Estela densa, flash, humo, escombros, onda y golpe sonoro sincronizados. La excavación controlada se ejecutará aparte del estallido; no emplear una explosión vanilla sin control. Empuje y protección según el anexo técnico, pendientes de ensayo.
- **En tierra:** bloques minables con colisión real. La entidad cinematográfica desaparece tras confirmar la sustitución por el volumen de bloques; no deja una esfera visual que siga tapando agujeros ya excavados.
- **Sonido:** golpe grave y detalle cristalino; pulso ambiental espaciado para destinatarios cercanos. El alcance de 25–30 bloques es un objetivo de diseño, no una propiedad acústica ya validada.

### 3.3 Trabajo previsto con MCP

Herramientas MCP utilizadas para crear/editar `.bbmodel`, exportar geometría/animaciones, preparar partículas, renderizar y comprobar poses/geometría. [Recursos actuales y límites](models_src/meteorito/README.md). La revisión de arte sigue pendiente del usuario; esto no demuestra funcionamiento en Bedrock.

Tras aprobación: crear el modelo de caída en `venue/models_src/`, revisar frente/lados/arriba y tres cuartos, comprobar poses inicial/intermedia/impacto y exportar `.geo.json` y `.animation.json` al RP propio. Revisar UV, transparencia, límites visibles y textura incrustada frente a PNG externo. La estructura minable requiere un diseño de bloques separado y alineado visualmente con el modelo de vuelo; exportar una entidad no la convierte en terreno minable.

El recurso actual tiene 106 cubos, atlas de 512×512 y siete huesos; sustituye la estimación inicial de 60–100 cubos/128×128. Rendimiento todavía no medido. Máximo previsto de dos caídas concurrentes, con efectos escalables; se reducirá densidad de partículas antes que legibilidad. Los renders de Blockbench no validan iluminación, visibilidad de chunks, colisión ni FPS del móvil.

## 4. Viabilidad técnica: hechos y límites

### 4.1 Matriz de comprobación

| Parte | Hecho verificado | Propuesta y pendiente real |
|---|---|---|
| Versión | Sports fija `@minecraft/server` 1.18.0 y `server-ui` 1.3.0 en su [package.json](../warland3-addon/sports/ultimate_frisbee/package.json). Los tipos locales 1.18 no exponen `WorldBeforeEvents.entityHurt`. [S1] documenta su publicación estable en 2.6.0. | Proponer API estable 2.6.0 para Venue, sin cambiar Sports. Confirmar carga de ambos módulos en BDS objetivo; no instalar dependencias ni declarar compatibilidad efectiva todavía. |
| Motor y clientes | La especificación del usuario identifica BDS 1.26.62.1 y compatibilidad reportada con clientes hasta 1.26.65. | Dato aportado, no matriz de compatibilidad ensayada por este agente. Registrar versión real de cada cliente en la ronda. |
| Estructuras descargadas | `StructureManager.place` documenta colocación en cola cuando el chunk no está cargado; también figura en los tipos locales 1.18. [S2] | Llamar a `place` no confirma que el terreno se inspeccionó ni que la colocación acabó. Preparar/cargar, inspeccionar y comprobar el resultado antes de anunciar T0; evitar órdenes en cola que puedan materializarse después de cancelar. |
| Carga temporal | [S1] publica APIs de áreas de carga en 2.6.0; [S3] describe cuotas por pack y áreas temporales. | Leer la firma de los tipos de la versión fijada: la documentación actual puede describir otra revisión. Mantener solo las áreas propias, con plazo y cuota; reconstruirlas tras recarga si procede. Carga de servidor no garantiza que un móvil renderice la escena. |
| Altura y terreno | La API documenta `heightRange`, consultas de bloques y errores de zonas no cargadas. [S4] | Usar límites de la dimensión, huella y volumen completos; rechazar agua/lava, copa de árboles, techos, precipicios y huecos peligrosos. El acceso real se prueba; un bloque superficial no demuestra seguridad del sitio. |
| Dureza | `minecraft:destructible_by_mining` controla destructibilidad y dureza; su documentación distingue configuraciones y campos experimentales. [S5] | No adoptar `item_specific_speeds` sin comprobar formato/experimentos de la versión objetivo. Un tiempo elevado no equivale a exigir diamante. |
| Herramienta y sello | `PlayerBreakBlockBeforeEvent` expone cancelación y herramienta usada. [S6] | Cancelar la rotura del núcleo sellado o con herramienta incorrecta; asegurar también explosiones/pistones y loot. No generar un segundo drop por script si ya existe loot nativo. Tiempos exactos de minado, Fortuna y Toque de seda pendientes. |
| Cámara | `minecraft:free`, `setCamera`, `clear` y fundidos están documentados. La cámara sobre zona no cargada no es una solución soportada. [S7] | Escena corta cercana, comprobar elegibilidad y salida. No teletransportar jugadores para cargar una toma remota. Probar distancias de render bajas y retorno al cancelar, morir, salir y recargar. |
| Inmunidad y PvP | `EntityHurtBeforeEvent` permite cancelar daño; los callbacks previos restringen mutaciones de juego. [S8] | Cancelar daño mediante un estado de protección comprobado, no afirmar inmunidad total por `resistance 255`. Desplazamientos, efectos, `/kill` y daño de otros addons requieren pruebas; diferir mutaciones fuera del callback previo. |
| Inventario | `ItemStack.keepOnDeath` permite conservar una pila al morir. Los tipos locales limitan las propiedades dinámicas de ítems a objetos no apilables. [S9] | No equivale a una transacción de inventario regional. Probar el ciclo completo de §4.2 antes de habilitar PvP con pertenencias reales. |
| Estado | Sports ofrece persistencia en cola y persistencia comprobada por lectura, con garantías distintas. Véase §5.2. | Usar esquema propio y confirmar escrituras críticas. No prometer atomicidad de varias propiedades, chat y bloques ni durabilidad ante corte abrupto. |
| Coexistencia | La afiliación deportiva observada se guarda mediante propiedades dinámicas y stores internos, no mediante una señal pública de «ocupado» consumida por Venue. [C1], [C2], [C3] | No inferir un partido por camiseta ni importar el runtime de Sports. Definir proveedor opcional de ocupación; si su respuesta es desconocida, omitir la cámara. Integración futura necesita contrato, no fusión. |
| Móvil | Existen las APIs y una referencia visual; no hay mediciones de este evento en cliente. | Medir partículas, descarga del RP, tacto, minado, retorno de cámara y legibilidad. «Preparado para móvil» no significa validado. |

### 4.2 Conservación local del inventario: condición previa

**Requisito cerrado:** conservar todo al morir en un evento activo, con `keepInventory=false` fuera. **Mecanismo no demostrado:** no se considera resuelto porque la especificación diga «restaurar por script».

Copiar inventarios periódicamente y devolverlos tras morir puede perder cambios entre muestras o duplicar objetos que ya cayeron/recogió otra persona. No se propone esa técnica como garantía. Tampoco se activará temporalmente la regla global: afectaría a otras muertes del mundo.

Primera investigación propuesta: conservación nativa mediante `keepOnDeath`, coordinada con los eventos de daño y cambios de inventario. Debe demostrar conservación de equipo, mano secundaria, pilas, nombres, encantamientos, durabilidad, objetos custom y contenidos de contenedores transportados; además debe restaurar los valores originales al abandonar el ámbito. Los objetos ya protegidos por otro sistema deben seguir protegidos. Las transferencias entre ranuras, cofres, suelo y jugadores invalidan un registro basado solo en número de ranura. No marcar pilas arbitrarias con propiedades dinámicas ignorando las restricciones documentadas.

El ensayo debe cubrir daño letal justo al entrar, recogida seguida de muerte, dos muertes simultáneas, desconexión, recarga en medio de la preparación, salida de la zona, muerte posterior fuera y fin del evento con jugadores dentro. Resolver tótems, Maldición de desaparición, experiencia y daño por comandos exige especificar qué efectos del juego se conservan; no asumir que «inventario» incluye XP o evita consumo legítimo de un tótem.

**Criterio de avance:** ningún caso puede perder o duplicar objetos, dejar protección permanente fuera o modificar el inventario de otro jugador. Si no se demuestra una solución nativa reversible, el hito se queda sin aprobar y no se publica el MVP de PvP. Alternativa a decidir por el usuario: derrota simulada, cancelando el golpe letal y trasladando al jugador a un destino seguro de regreso; evita muerte real pero cambia tótems, estadísticas y respawn. Esta alternativa **no está aprobada ni reemplaza el requisito actual**.

### 4.3 PvP y exclusiones

La regla global `pvp` y `keepInventory` son reglas del mundo [S10]. Antes de diseñar la convivencia hay que conocer el valor real de `pvp` y quién lo administra. Si está desactivado, no se supone que una autorización local de Venue pueda crear daño que el motor ya bloqueó. Si está activado, una cancelación por Venue no puede anular la protección de otro addon y tampoco debe deshacer su cancelación.

La lectura estricta de «PvP exclusivamente en 50 bloques» puede exigir proteger a todo el mundo fuera de los eventos, lo que afecta a reglas ajenas. La lectura local es que Venue no habilita ni modifica combates exteriores. Esa diferencia se plantea como P2, sin escogerla a escondidas.

Exclusiones por cajas con dimensión y límites, cargadas desde configuración propia: templo, comercio, instalaciones deportivas, Garra y viviendas. Las etiquetas solo sirven si el sistema propietario define cómo producen una región; una etiqueta por sí sola no aporta un volumen. Expandir la comprobación para que **todo** el ámbito de PvP y la huella del meteorito queden fuera, no solo su centro. Los eventos simultáneos tampoco deben solaparse.

Configuración con ejemplos vacíos/editables no protege un mundo real. Propuesta: `zonesConfigured=false` impide lanzamientos normales; el laboratorio solo permite una parcela de pruebas explícita. No adivinar las viviendas por materiales ni reutilizar las coordenadas de los estadios de pruebas como si fueran las de producción.

### 4.4 Cinemática y Sports

La cámara necesita tres comprobaciones diferentes: escena renderizable, jugador seguro y ausencia de actividad incompatible. Estar dentro de una distancia no acredita las otras dos. Propuesta de estado de ocupación: `libre`, `ocupado`, `desconocido`; solo `libre` permite cámara. La exclusión espacial de las canchas reduce interferencias, pero no identifica a todo miembro que se encuentre fuera de ellas.

Sin un proveedor fiable de Sports, proponer para el MVP una habilitación administrativa explícita de espectadores en una sesión sin partidos, o mantener cámara apagada y entregar avisos. No leer sus claves desde un pack diferente como si constituyeran una API compartida, ni usar sus UUID. La documentación de almacenamiento [S11] advierte del aislamiento por identidad de pack; la interoperabilidad concreta se comprobará en un ensayo separado.

La protección de cámara se adquiere antes de cambiar la perspectiva y se libera después del retorno comprobado. Debe tener dueño, vencimiento y recuperación al conectar. Si la cámara o la protección no se puede preparar, se omite la toma y el evento sigue con avisos. Nunca usar `camera.clear` indiscriminadamente sobre todo el servidor ni borrar efectos aplicados por otros sistemas.

## 5. Marco mínimo reutilizable · hito 0

### 5.1 Estructura propuesta

Solo existen documentos y las referencias aportadas. La estructura siguiente es una propuesta; los directorios de código, arte y paquetes todavía no se han creado:

```text
venue/
  diseno_addon_meteorito.md
  REFERENCIA_EVENTOS.md          # propuesta; decisiones aprobadas
  PLAN_DESARROLLO.md             # propuesta; estado actual
  CHANGELOG_PRUEBAS.md           # registro inicial; sin pruebas de juego
  HISTORIAL_VERSIONES.md         # propuesta; identidad de entregas
  PRUEBA_METEORITO_MVP.md        # guion único cuando exista lote
  referencias/
  addon/
    src/core/                   # estados, reloj, zonas, cuota, limpieza
    src/bedrock/                # mundo, permisos, cámara, daño, bloques
    src/events/meteor/          # datos y reglas particulares
    src/config/                 # constantes y textos
    tests/                      # lógica, adaptadores y recursos
    tools/                      # compilar, verificar y empaquetar
    behavior_packs/scripts/     # salida generada
    resource_packs/
  models_src/                   # fuentes editables de arte
  paquetes/                     # versiones inmutables de Venue
```

Nombre propuesto: `warland_venue_<versión>.mcaddon`, con BP y RP propios; primer candidato numerado 0.1.0 si se aprueba. Ningún archivo se añade a `sports_data/` o al addon Sports. La carpeta de paquetes de Venue queda dentro de `venue/`, sin publicar en el alias de Sports.

### 5.2 Reutilización con criterio

| Elemento observado | Uso propuesto |
|---|---|
| [core/WorldState.ts](../warland3-addon/sports/ultimate_frisbee/src/core/WorldState.ts) | Candidato a reutilizar como módulo puro independiente para datos no críticos; no usar sus escrituras en cola para autorizar loot, cierre o seguridad. |
| [core/MatchContracts.ts](../warland3-addon/sports/ultimate_frisbee/src/core/MatchContracts.ts) | Reutilizar el contrato pequeño de almacenamiento confirmado/pendiente y aviso, sin arrastrar `soccer`, `ultimate`, equipos ni identidades de cancha. |
| [bedrock/ConfirmedWorldState.ts](../warland3-addon/sports/ultimate_frisbee/src/bedrock/ConfirmedWorldState.ts) | Adaptar la política de lectura tras escritura al adaptador propio, con errores y pruebas explícitos. Nunca importar su instancia del mundo al cargar Venue. |
| [core/SoccerClock.ts](../warland3-addon/sports/ultimate_frisbee/src/core/SoccerClock.ts) | Reutilizar escenarios de caracterización y separación del reloj respecto al runtime; no copiar su semántica de pausa o sus registros de partidos. |
| `FieldMembership`, `FieldMatch`, `Teams`, `ActionBar` | No trasladar reglas deportivas. La barra y los títulos de Venue necesitan evitar interferir con cargas y marcadores existentes. |
| [herramientas de entrega](../warland3-addon/sports/ultimate_frisbee/tools/README.md) | Adaptar en Venue el staging, la verificación del paquete, el ejecutor de suites y el control de versiones; retirar supuestos sobre nombres Sports y rutas deportivas. |

La forma propuesta de reutilizar un módulo puro es una copia de origen identificada por ruta/hash y pruebas de caracterización en Venue, documentada como dependencia incorporada. Evita un enlace vivo al árbol de Sports y mantiene el addon autocontenido. No duplicar una misma política entre módulos de Venue. Extraer una biblioteca compartida que cambie Sports queda fuera de este encargo; esta elección se somete a aprobación con la ficha.

### 5.3 Servicios y contratos mínimos

- **Registro de eventos:** tipo, identificador único, configuración, estado y revisión. El meteorito aporta parámetros y operaciones de preparar, iniciar, actualizar, cancelar y limpiar.
- **Activación:** fuente manual de administrador en MVP. Contrato de calendario separado, inactivo, con zona horaria, identificador de ocurrencia y deduplicación previstos; no implementar un horario no decidido.
- **Permisos:** comandos administrativos con verificación del emisor. Una etiqueta editable o un mensaje de script sin comprobar procedencia no constituyen por sí solos permisos. La sintaxis definitiva se fija tras comprobar la API elegida.
- **Avisos:** catálogo único, destinatarios explícitos, avisos esenciales separados del diagnóstico. No emitir texto por tick ni repetir todos los anuncios al recargar.
- **Persistencia:** lectura validada, escritura confirmada, versión de esquema y operaciones identificables. Registro corrupto no se trata como vacío.
- **Ámbitos:** consulta pura de dimensión/volumen y exclusiones; adaptador que aporta regiones autorizadas, ocupación de actividades y fuentes de daño.
- **Limpieza:** tareas reintentables con registro de bloques, entidades y recursos temporales propios. No usar búsquedas globales para borrar cualquier entidad «parecida».
- **Seguridad del jugador:** servicio separado y obligatorio para cámara/PvP, con su ensayo de aceptación antes de habilitar esas rutas.
- **Interruptores:** menú de desarrollo propio y comandos de recuperación; estado visible al administrador, diagnóstico por jugador apagado.

El hito 0 no crea un framework de todos los eventos imaginables: solo las capacidades utilizadas por este meteorito y el punto de extensión del calendario. No incluye jefes, tiendas, moneda ni un sistema genérico de quests.

## 6. Estado, colocación, limpieza y rendimiento

### 6.1 Estados propuestos

`preparando → cayendo → sellado → extracción → limpiando → cerrado`.

Desde cualquier fase puede solicitarse cancelación, que pasa a `limpiando` cuando haya efectos aplicados. Un error irrecuperable de lectura entra en `recuperación pendiente`, con nuevas activaciones y extracción suspendidas; conserva los datos para reparación. No se usa «Hecho» como estado interno ni como sustituto de validación humana.

Cada registro contendría: versión de esquema, ID de evento e impacto, dimensión, centro real privado, pista pública fija, plantilla y semilla, fase/revisión, tiempos, cuota comprometida, manifiesto de bloques y propiedad, progreso de limpieza y motivo de fallo. Guardar IDs y coordenadas, no referencias `Entity` o `Player` entre sesiones. Tamaños y partición de propiedades se medirán; el máximo de 16 KB usado por un store de Sports es un presupuesto suyo, no una garantía universal.

Guardar intención y comprobarla antes de efectos irreversibles. Las operaciones con varios bloques no son transacciones: mantener progreso y permitir reconciliación. No reiniciar cuota ni reponer núcleo si se desconoce si una operación anterior terminó. Chat y guardado tampoco son una escritura conjunta; se exige no repetir efectos/recompensas, y documentar el posible anuncio repetido o pendiente ante un corte en ese punto.

### 6.2 Selección y construcción

1. Seleccionar dentro de una región de búsqueda configurada. El mundo no se considera un dominio aleatorio ilimitado. Coordenadas fijas solo en modo de pruebas.
2. Comprobar exclusiones, distancia entre impactos y disponibilidad de carga; presupuesto propuesto de 16 candidatos, con consultas repartidas y tiempo máximo configurable.
3. Inspeccionar soporte, altura, acceso y volumen completo. No aceptar lecturas fallidas como aire. Conservar el sitio descartado en diagnóstico, sin anunciar una caída que no se puede colocar.
4. P4 actualizado por feedback 02: cráter real semiesférico de radio aproximado 6–7 bloques, con el meteorito encajado. Solo terreno salvaje autorizado y exclusiones completas; una lista de bloques no distingue materiales naturales de construcciones. [Procedimiento de excavación, reserva, recuperación y salida](docs/disenos/diseno_crater_controlado_revision_03.md).
5. Registrar el volumen que se ocupará y reservarlo para esta construcción; volver a comprobar cada celda y presencia de jugadores antes de escribirla. Si entra alguien u otra construcción ocupa el sitio, detener y retirar lo ya colocado, sin aplastar ni reemplazar.
6. Aplicar bloques por lotes y comprobarlos. Coordinar la caída visual con esta preparación; si no puede terminar dentro de la secuencia, cancelar la toma y comunicar el fallo, no declarar un impacto completo.

Propuesta inicial: diámetro 9, volumen ocupado menor de 512 bloques y como máximo 32 lecturas/escrituras de terreno por tick para preparación o retirada. Son presupuestos para medir, no pruebas de que esa velocidad sea suficiente. Una única cola limita el trabajo de todos los impactos; no multiplicar el presupuesto por cada evento concurrente.

### 6.3 Propiedad y retirada de bloques

El manifiesto registra únicamente celdas escritas por el evento y su estado esperado. Retirar solo una celda cuya propiedad siga siendo verificable. La comparación por tipo de bloque no basta: un jugador podría haber retirado el original y colocado otro del mismo tipo.

Propuesta a ensayar: estado de bloque con un identificador de slot de evento, reservado mientras exista una limpieza pendiente; los bloques colocados por jugadores usan el estado sin propietario. Registrar roturas, colocaciones y movimientos relevantes; desactivar movilidad del bloque por pistones y su destrucción por explosiones. Verificar el estado al colocar/romper/recargar y que no se transfiera inadvertidamente al drop. Si este protocolo no diferencia al nuevo propietario, la limpieza se detiene en esa celda; no se borra por aproximación. No se reutiliza el slot de una limpieza incompleta.

Al terminar se retiran meteorito y decoración propia y se conserva el cráter, según el feedback 02. Restauración opcional, apagada por defecto como propuesta, siempre condicional por celda; nunca una copia completa que borre construcciones posteriores. Una celda ajena o ambigua queda intacta y se comunica al administrador. Los fragmentos recogidos y la roca colocada por jugadores no son objetivos de limpieza. Un fallo durante excavación requiere recuperación explícita del manifiesto parcial, distinta del fin ordinario que conserva el hueco.

A los treinta minutos el cierre lógico es inmediato en la siguiente comprobación; la retirada física puede tardar varios ticks o esperar a cargar chunks. Si hay un jugador sobre los bloques a retirar, resolver primero una salida a suelo seguro. No declarar limpieza completa mientras queden tareas o usuarios cuya seguridad no se pueda garantizar.

### 6.4 Presupuestos de ejecución

- Control de fechas una vez por segundo, y comprobación del plazo también en cada intento de extracción o combate relevante.
- Consultas de jugadores compartidas entre impactos, con filtro por dimensión y distancia; no recorrer inventarios del servidor entero en cada tick. El servicio de inventario tendrá un presupuesto propio después del ensayo, sin sacrificar seguridad para ajustarlo.
- Partículas solo durante caída o cerca de espectadores, con densidad reducida configurable; sonido ambiental espaciado, sin emitirlo desde cada bloque del núcleo.
- Sin barridos del mundo buscando bloques propios. Las tareas pendientes se recorren por manifiesto y por presupuesto global.
- Medir duración por tick, latencia de preparación/retirada, entidades, partículas y tamaño del estado en 1 y 2 impactos con 4–6 jugadores. No afirmar una mejora o ausencia de lag por pasar suites con dobles.

## 7. Pre-mortem y reglas de seguridad

| Fallo posible | Prevención y recuperación propuesta | Evidencia exigida |
|---|---|---|
| Reinicio antes del impacto | Releer fase y manifiesto; no generar otro ID ni otra cuota. Cancelar o reanudar preparación comprobada. | Reinicio en cada frontera de fase. |
| Recarga después del impacto | Reconstruir plazos y propiedad, sin reproducir caída ni reponer mineral. | Misma pista, núcleo y saldo antes/después. |
| Servidor cerrado más de 30 min | Pasar a limpieza al cargar, si se aprueba reloj de tiempo real. | No apertura tardía ni recompensa nueva. |
| Chunk descargado o cuota agotada | Reintento acotado y estado pendiente; cancelar preparación no confirmada. | Ningún impacto fantasma posterior a cancelar. |
| Meteorito inaccesible | Rechazar agua, árboles, techos, pendientes y huecos; reubicar antes de T0. Ya activo: administrador cancela y limpia. | Sitios adversos y ruta peatonal real. |
| Jugador bajo la caída o dentro del volumen | Revalidar ocupación; detener colocación. Nunca aplastar, enterrar o matar para despejar. | Entrada durante el último lote de bloques. |
| Jugador sobre bloques al limpiar | Aviso y salida segura comprobada antes de retirada local; mantener tarea si falla. | Suelo, salto, desconexión y retorno. |
| Construcción ajena sobre el manifiesto | Propiedad por instancia/estado y registro de cambios; preservar celda dudosa. | Reemplazo por mismo bloque y por otro tipo. |
| Cámara no vuelve o jugador sale | Registrar dueño/plazo, restaurar al reconectar y cancelar; diagnóstico de recuperación. | Recarga y desconexión en mitad de la toma. |
| Jugador recibe daño en cámara | Protección previa; si no se puede acreditar, no iniciar toma. | Mobs, proyectiles, fuego, caída y otro addon. |
| Inventario pierde/duplica objetos | Condición previa de §4.2; detener entrega de PvP si falla. No devolver una copia a ciegas. | Recogidas, cofres, pilas, equipo, muerte y recarga. |
| Ataque cruza el borde | Resolver ambos actores y zona en el momento del daño; respetar exclusiones. | Flecha desde fuera/hacia fuera y dueño desconectado. |
| Dos comandos simultáneos | Validar revisión, capacidad e ID de operación; segunda orden no comparte slot ni duplica impacto. | Dos administradores y reintento del mismo comando. |
| Datos corruptos o escritura incierta | No sobrescribirlos como registro vacío; detener activaciones y mostrar motivo. | Lectura/escritura fallida con estado conservado. |
| Otro addon cambia gamerules o protección | No restaurar valores globales que Venue no posee; detener funciones incompatibles. | Sports + Garra y, cuando existan, addons del otro admin. |
| Limpieza parcial o material sin dueño | Mantener pendientes, reintentar solo lo propio y pedir revisión del conflicto. | Cancelación repetida y cierre/reapertura sin borrados ajenos. |

Invariantes: sin pérdida o confiscación de inventario; sin limpieza por selección global; sin bloqueos sin salida; todo evento cancelable; conservación de datos ante incertidumbre; ningún diagnóstico sustituye al aviso esencial. Un interruptor apagado no revierte lo que ocurrió ni debe apagar la recuperación necesaria para dejar a los jugadores seguros.

## 8. Hitos, esfuerzo y entregas

La parte artística del hito 3 está **Por validar** en R3; su integración y el resto de hitos permanecen **Por hacer**. El esfuerzo es relativo; no es una promesa de horas ni una validación.

| Hito | Esfuerzo / riesgo | Entrega y condición para avanzar |
|---|---|---|
| 0A · Base y ensayo de capacidades | Alto / alto | Proyecto aislado, API fijada, carga con Sports/Garra en copia, prueba de conservación nativa y límites de PvP/cámara. Si la garantía de inventario falla, volver a decisión; no avanzar como si estuviera resuelta. |
| 0B · Marco mínimo | Medio / medio | Activar/consultar/cancelar, persistencia confirmada, transiciones, tareas de recuperación, exclusiones, permisos, catálogo de avisos y menú de desarrollo. Fuente de horario solo como interfaz inactiva. |
| 1 · Extracción y cráter en sitio fijo | Alto / alto | Roca/núcleo/fragmento, sello, loot, excavación recuperable, protección de impacto, reloj y limpieza por propiedad que conserve el hueco. Escenario de laboratorio con inventario de prueba; incorporar casos del anexo R3 al guion único. |
| 2 · MVP jugable | Alto / alto | Ubicación autorizada, búsqueda, una caída, extracción, conservación de inventario demostrada y reglas de PvP aprobadas. Modo reducido y guion conjunto listos. |
| 3 · Presentación cinematográfica | Medio–alto / medio | Modelo y animación revisados por MCP, texturas, partículas, sonido y cámara cercana con exclusión comprobable. Si la cámara forma parte obligatoria del MVP, este hito es condición de su entrega final. |
| 4 · Múltiples impactos y recuperación completa | Medio / alto | Capacidad aprobada, aislamiento, presupuesto global, reinicios, expiración con chunks ausentes y convivencia de addons. |
| 5 · Entrega verificable y ronda | Medio / medio | Fuente, JS, packs y paquete coincidentes; informe local y un guion único PC/móvil. Solo el usuario cierra resultados. |

El primer paquete jugable debe contener al menos un ciclo completo de búsqueda, extracción y limpieza con la seguridad acordada. Si el arte final o la cámara requieren otro tramo, un paquete intermedio se identifica como **laboratorio o candidato parcial**, con lo pendiente escrito; no se presenta como cumplimiento de la cinemática ni como MVP completo sin tu aceptación del alcance.

**Modo reducido propuesto:** un meteorito en coordenadas fijadas por el administrador, sello de 10 segundos y cierre a los 60; error de pista configurable para recorrer el caso rápidamente, con prueba específica separada del margen real ±200. Repetición manual cada vez; no activar un bucle automático de generación. El escenario de duración real 3/30 minutos se realiza una vez al final de la misma ronda.

**Interruptores propuestos, pendientes de tu decisión por lote:** evento apagado inicialmente, PvP/custodia bloqueados hasta superar 0A, cámara apagada mientras no haya elegibilidad fiable, modo reducido apagado y diagnóstico siempre apagado por defecto. El menú de desarrollo es propio. No esconder controles tras pruebas locales ni retirar rutas sin aprobación expresa y regresión posterior.

## 9. Borrador del guion único · meteorito MVP

### 9.1 Preparación y participantes

Usar un mundo de pruebas separado y un único paquete candidato con versión y SHA registrados; no usar pertenencias irreemplazables. A en PC y B en móvil cubren la ronda principal; C es opcional para observar dos impactos o una interferencia de Sports. El dummy deportivo no sustituye un jugador para muerte, inventario, cámara o PvP.

Completar una vez: versión del addon ___; SHA ___; BDS/Minecraft ___; A/dispositivo/controles ___; B/dispositivo/controles ___; otros addons y versiones ___; valores de `pvp`/`keepInventory` ___; región autorizada ___; coordenadas excluidas ___; versión de configuración ___; vídeo ___; interruptores iniciales ___.

Para **cada caso**, conservar: resultado, versión/dispositivo, texto exacto realmente mostrado, qué había cerca, inventario antes/después cuando corresponda, observaciones y vídeo. Resultados permitidos: **Pasa / Falla / Rechazo conservador / No probado**. «Rechazo conservador» solo si se negó una acción por una incertidumbre comunicada sin daño ni pérdida; no se usa para encubrir pérdida de objetos o un caso no ejecutado.

Orden: 01–05 individuales; 06–09 con dos personas; 10–14 inventario/PvP; 15–18 convivencia y fallos; 19 duración real; 20 recarga/reinicio al final. Si un caso independiente falla, registrar y seguir; pérdida de inventario, borrado ajeno o bloqueo sin salida detienen las pruebas peligrosas.

### 9.2 Catálogo propuesto de avisos exactos

Las llaves son sustituciones de valores, no texto literal. Versionar el catálogo junto al guion; no cambiar redacción mientras se interpreta una ronda. No se imprimen centro real/Y ni inventarios en mensajes públicos.

| ID | Texto esperado y destinatario |
|---|---|
| M01 | `El firmamento se fractura…` — aviso de inicio a jugadores destinatarios. |
| M02 | `[EVENTO] Un fragmento celeste ha impactado en el Overworld cerca de X: {x}, Z: {z}. Las coordenadas son aproximadas.` — público tras impacto confirmado. |
| M03 | `[EVENTO] El núcleo sigue sellado. Se estabilizará en {segundos} s.` — intento de extracción del jugador; repetición limitada. |
| M04 | `[EVENTO] El núcleo de Impacto Astral se ha estabilizado. Ya puedes extraerlo.` — participantes próximos y aviso del evento. |
| M05 | `[EVENTO] Necesitas un pico de diamante o netherite.` — rotura con herramienta no admitida. |
| M06 | `[EVENTO] Zona de Impacto Astral: PvP activo. Al morir conservas tu inventario y vuelves a tu cama o al spawn.` — entrada; solo utilizable después de comprobar y aprobar esa garantía. |
| M07 | `[EVENTO] Has salido de la zona de Impacto Astral. Vuelven a aplicarse las reglas normales del mundo.` — salida; texto condicionado a resolver P2. |
| M08 | `[EVENTO] No puedes atacar entre el interior y el exterior de esta zona.` — atacante cuando se rechaza un cruce de borde atribuible. |
| M09 | `[EVENTO] Impacto Astral terminará en 1 minuto. Sal de los restos del meteorito.` — aviso previo al cierre real. |
| M10 | `[EVENTO] Impacto Astral ha terminado. El mineral recogido se conserva.` — cierre lógico. |
| M11 | `[VENUE] Evento cancelado. La retirada de restos propios está en curso.` — administrador y aviso pertinente. |
| M12 | `[VENUE] Limpieza completa: no quedan restos registrados del evento {id}.` — administrador, solo tras comprobar tareas. |
| M13 | `[VENUE] Limpieza pendiente en {id}: {motivo}. No se han retirado bloques ajenos.` — administrador; no afirmar esto si la prueba detectó un borrado. |
| M14 | `[VENUE] Evento no iniciado: faltan zonas autorizadas o exclusiones configuradas.` — administrador. |
| M15 | `[VENUE] Evento no iniciado: no se encontró un emplazamiento seguro.` — administrador. |
| M16 | `[VENUE] Evento no iniciado: conservación de inventario no disponible.` — administrador, sin habilitar PvP. |
| M17 | `[VENUE] Recuperación pendiente: {motivo}. Las nuevas activaciones están detenidas.` — administrador. |
| M18 | `[VENUE] Cámara omitida: no se pudo confirmar que estés libre y en una posición segura.` — jugador; información breve, sin diagnóstico continuo. |
| M19 | `[VENUE] Tu cámara ha vuelto al modo normal.` — jugador tras recuperación comprobada. |
| M20 | `[VENUE] No tienes permiso para administrar eventos.` — emisor no autorizado. |

En modo reducido, el aviso de fin anticipado debe adaptarse explícitamente al perfil de prueba; M09 se reserva al ciclo real y no se emite antes de empezar un ciclo de 60 segundos. Los detalles técnicos de errores se registran solo en diagnóstico/administración.

### 9.3 Casos

Cada casilla permanece vacía: no hay resultados de juego de Venue registrados.

| Caso / quién / depende de | Acciones y resultado esperado | Resultado |
|---|---|---|
| 01 · A · ninguno | Instalar Venue junto a Sports y Garra; comprobar versiones, recursos y menús independientes. Venue apagado no inicia eventos ni altera objetos deportivos. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 02 · A · 01 | Intentar activar sin permiso y con zonas incompletas; M20/M14 según causa. No aparecen bloques, mineral ni PvP nuevo. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 03 · A · 02 | Lanzar reducido en parcela fija autorizada. Un impacto, M01 y M02; verificar X/Z dentro del margen configurado y ausencia de Y. Guardar pista para comparar tras recarga. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 04 · A · 03 | Probar mano, hierro, diamante y netherite antes/después del sello; M03/M05 según regla. M04 una vez y núcleo extraíble al cumplirse el umbral. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 05 · A · 04 | Recoger mineral y guardar parte en cofre; cierre M10 y limpieza M12 solo al terminar. Conservar ambos lotes y una construcción ajena junto al impacto. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 06 · A+B · 03 | Uno cerca y otro lejos; solo el elegible ve la cámara y ambos reciben avisos correctos. Repetir intercambiando PC/móvil con distancia de render baja. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 07 · A+B · 06 | Daño reciente, mob cerca y actividad deportiva: omitir cámara si no se acredita seguridad/ocupación. No cancelar el partido ni sus controles. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 08 · A+B · 04 | Picar simultáneamente el mismo núcleo, probar inventario lleno, Fortuna y Toque de seda; un solo drop autorizado por bloque y conservación al recoger. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 09 · A+B · 08 | Dos impactos si el lote los incluye: tiempos, pistas, núcleo y limpieza independientes. Cancelar uno no cierra el otro. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 10 · A+B · ensayo 0A superado | Muerte dentro con pilas, equipo encantado/dañado, mano secundaria, contenedor transportado y objetos de otros addons; inventario idéntico al instante previo salvo consumo legítimo definido, sin drops duplicados. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 11 · A+B · 10 | Recoger/mover/tirar objetos y morir inmediatamente; repetir tras salir y morir fuera. La conservación solo se aplica donde corresponde, sin conservar banderas indebidas. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 12 · A+B · 10 | Combate dentro, ataques desde fuera/hacia fuera, flechas y daño indirecto; M06/M07/M08 según política aprobada. Verificar ausencia de daño no autorizado y efectos laterales. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 13 · A+B · 12 | Cruzar el límite al recibir daño letal, cambiar dimensión, morir al cerrar el evento y casos de tótem/encantamientos especiales. Registrar el instante y origen. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 14 · A+B · 10 | Dos muertes casi simultáneas y desconexión antes de reaparecer; recuperar cada inventario una vez, sin intercambio entre jugadores. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 15 · A · 03 | Candidatos en agua, árbol, techo, desnivel, exclusión y espacio ocupado: rechazar antes de colocar. No activar PvP dentro de una exclusión aunque el centro esté fuera. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 16 · A+B · 05 | Reemplazar una celda por bloque propio, incluido el mismo tipo; intentar mover por pistón/explosión. Cancelar dos veces: preservar lo ajeno, sin nuevos drops, M12 o M13 veraz. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 17 · A+B · 16 | Quedarse sobre/dentro de restos al limpiar y entrar durante construcción. Debe existir salida segura y no producirse caída peligrosa ni asfixia. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 18 · A+B · 01 | Usar menús, equipamiento, partido y Garra con Venue activo y apagado. Comprobar avisos y cámara sin interferencias. Otros addons: solo cuando estén disponibles. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 19 · A+B · casos funcionales anteriores | Una ejecución real de 3/30 min: extracción imposible antes de 180 s, aviso al abrir, preaviso M09 y cierre al plazo; medir tiempos observados y lag. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 20 · A+B · al final | Recargar/reiniciar preparando, en caída, sellado, extrayendo, cámara y limpieza; reinicio prolongado con evento vencido. Misma pista/loot, sin duplicados ni cámara retenida; pendientes visibles y recuperación repetible. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |

Las inyecciones de fallo de almacenamiento, permisos, paquetes y cuota de carga se preparan localmente o en BDS aislado antes de pedir esta ronda. No se pide al usuario repetir una instalación por cada función. Los ensayos automatizados de 0A complementan, pero no sustituyen, las comprobaciones de inventario y controles reales en PC/móvil.

## 10. Compilación, paquetes e identificadores

Propuesta de proceso: dependencias exactas con lockfile; TypeScript estricto y sin emitir ante errores; compilación a una copia de trabajo; tests del código puro y adaptadores; generación de recursos en staging; empaquetado con salida explícita; verificación del candidato extraído frente a fuentes, JS, BP/RP y manifiestos.

El empaquetador actual de Sports trabaja en staging y **no actualiza los JS locales** al empaquetar. Esa distinción se conserva al adaptar sus herramientas; «build terminado» no acredita sincronía. Las suites deben probar el paquete que se entregará, con fixtures históricos que no se regeneran para ocultar regresiones.

Un `.mcaddon` de Venue contiene solo su BP y RP. UUID nuevos para cabeceras y módulos; mantenerlos estables durante actualizaciones compatibles. Versiones sincronizadas en npm, lockfile, cabeceras, módulos y dependencia BP→RP. No adoptar un `min_engine_version` antiguo por copiar Sports: fijarlo después del ensayo de la API elegida. [S12]

Cada entrega se guarda con versión única y SHA-256; una versión publicada no se sobrescribe con otro contenido. Las candidatas distintas también reciben identidad inequívoca. «Inmutable» se interpreta como archivo entregado que no cambia, no como prohibición de publicar versiones nuevas. No borrar la versión de regreso mientras existan pruebas o migraciones pendientes. No mezclar ni promover paquetes sin tu instrucción.

## 11. Documentación propia mínima · propuesta

Referencia, plan e historial son borradores de estructura, **no decisiones adicionales aprobadas**. Tras aprobar la ficha se pueden separar sin editar los documentos de Sports ni los dos originales aportados. El [changelog propio](CHANGELOG_PRUEBAS.md) ya registra el trabajo documental realizado y sus límites.

### REFERENCIA_EVENTOS.md · propuesta

- E1: Venue es independiente; UUID, claves, paquetes, estado y herramientas propios.
- E2: diseño antes de código; los resultados de juego los confirma el usuario.
- E3: eventos cancelables, recuperación persistente y protección de inventario como condición de aceptación.
- E4: decisiones del meteorito según §1; propuestas P1–P5 no se convierten en decisiones hasta aprobarlas.
- Convenciones: estados Por hacer / En desarrollo / Por validar / Hecho; etiquetas [ind] [multi] [PC] [móvil]; datos y mensajes exactos por resultado.

### PLAN_DESARROLLO.md · propuesta

| Estado | Ítem | Aceptación |
|---|---|---|
| Por hacer | Resolver P1–P5 y aprobar diseño | Decisión explícita, sin inferir viabilidad de la cabecera «100% cerrado». |
| Por hacer | Hito 0A/0B | Capacidades y seguridad comprobadas localmente, marco caracterizado; juego sigue pendiente. |
| Por hacer | MVP, arte y recuperación | Hitos §8 y paquete coherente; pasa a Por validar al entregarse. |
| Por hacer | Ronda PC/móvil | Casos §9 con resultado y alcance exacto; Hecho solo cuando lo nombre el usuario y no queden pendientes. |

### CHANGELOG_PRUEBAS.md · registro de este tramo

30/11/2026 — Diseño: leídos los dos documentos del usuario, inspeccionada la referencia GIF, comprobada la disponibilidad del MCP y consultadas APIs oficiales y módulos locales. Redactada esta ficha. No se ejecutaron pruebas de Venue en Bedrock, no se crearon assets ni código y no hay paquete. Pendiente aprobación técnica y decisiones P1–P5. Ningún resultado de juego marcado Pasa o validado. Detalle en el [registro inicial](CHANGELOG_PRUEBAS.md).

### HISTORIAL_VERSIONES.md · propuesta

Sin versiones del addon publicadas. La primera entrega se identificará por versión, fecha, SHA, API, BP/RP y guion. El estado «candidata» no equivale a «validada». Las dos propuestas del usuario son documentos, no versiones de un `.mcaddon`.

## 12. Decisiones pendientes e ítems ambiguos

### Decisiones para el usuario

| ID | Decisión necesaria | Recomendación |
|---|---|---|
| P1 | ¿Mantener muerte real como requisito aunque pueda bloquear el MVP, o autorizar una derrota simulada si falla la conservación nativa? | Mantener el requisito actual durante el ensayo 0A; no entregar PvP hasta demostrarlo. Si no es viable, presentar resultados antes de sustituir la mecánica. No reconstruir inventarios por copia periódica. |
| P2 | Valor de `pvp` en producción y responsable de impedir combates fuera de eventos; forma vertical del radio de 50. | Venue no cambia gamerules globales por su cuenta. Definir contrato con el administrador de protección; autorizar ataques solo entre participantes situados en el mismo ámbito y respetar exclusiones. Si se desea que Venue gobierne todo el PvP mundial, aprobar ese alcance expresamente. |
| P3 | Cómo acreditar que los espectadores no están en un partido sin modificar Sports. | Proveedor opcional de ocupación; mientras falte, cámara omitida ante estado desconocido o sesión administrada sin partidos. No inferir actividad por camiseta/posición. Confirmar si se acepta candidato parcial sin cámara. |
| P4 | Resuelto en aprobaciones P1–P5 y actualizado por feedback visual 02. | Conservar escala/economía/reloj aprobados; sustituir colocación sin excavación por cráter controlado de radio 6–7, con limpieza que conserve el hueco. Región salvaje autorizada y exclusiones reales deben aportarse antes de producción. |
| P5 | Valores iniciales del lote y reutilización independiente de módulos. | Evento/cámara/modo reducido apagados; diagnóstico apagado. Habilitar seguridad solo tras ensayo. Incorporar únicamente módulos puros identificados y caracterizados; paquetes inmutables bajo `venue/paquetes/`, sin enlace de ejecución a Sports. |

### Ítems ambiguos

1. **Autorización por etapas:** la nueva especificación lleva «100% Cerrado — Luz verde para desarrollo», mientras la instrucción de conversación pide no desarrollar y aprobar primero una ficha completa. Se tratan sus reglas de experiencia como decisiones aportadas; esta nueva ficha técnica se entrega para el «aprobado» previo a código y assets. No se usa esa cabecera para saltar la revisión solicitada.
2. **Inventario y PvP:** el resultado deseado está fijado; el mecanismo de restauración local, el alcance global del PvP, XP, tótems y encantamientos especiales no están técnicamente cerrados. P1/P2 separan esas cuestiones de la intención de conservar objetos.
3. **Cámara y Sports:** excluir miembros activos es un requisito; no se ha encontrado un contrato de lectura público para Venue en los módulos inspeccionados. P3 resuelve la compatibilidad sin editar Sports.
4. **Limpieza puntual:** finalizar a los treinta minutos y terminar toda retirada en ese mismo instante son exigencias diferentes cuando faltan chunks o hay jugadores sobre los restos. Se propone cierre lógico al plazo y limpieza comprobada reintentable, nunca borrar datos para fingir éxito.
5. **D18:** no figura en la referencia de Sports leída; la discrepancia ya está registrada en su plan. No se inventa una decisión ni se modifica ese documento.

## 13. Evidencia consultada y límites

Fuentes oficiales consultadas el 30/11/2026. La documentación web puede describir APIs posteriores a las instaladas: las firmas finales se fijarán contra la dependencia concreta y el motor del ensayo. No se ejecutó el cliente Bedrock ni se midió este evento.

- **S1:** [Notas 1.26.10: APIs estables 2.6.0](https://learn.microsoft.com/en-us/minecraft/creator/documents/update1.26.10?view=minecraft-bedrock-stable).
- **S2:** [StructureManager 1.x](https://learn.microsoft.com/en-us/minecraft/creator/priorscriptapi/minecraft/server-1xx/structuremanager?view=minecraft-bedrock-stable).
- **S3:** [TickingAreaManager](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/tickingareamanager?view=minecraft-bedrock-stable).
- **S4:** [Dimension](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/dimension?view=minecraft-bedrock-stable).
- **S5:** [Destructible by Mining](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_destructible_by_mining?view=minecraft-bedrock-stable).
- **S6:** [PlayerBreakBlockBeforeEvent](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/playerbreakblockbeforeevent?view=minecraft-bedrock-stable).
- **S7:** [Camera System](https://learn.microsoft.com/en-us/minecraft/creator/documents/camerasystem/cameracommandintroduction?view=minecraft-bedrock-stable) y [Camera 1.x](https://learn.microsoft.com/en-us/minecraft/creator/priorscriptapi/minecraft/server-1xx/camera?view=minecraft-bedrock-stable).
- **S8:** [EntityHurtBeforeEvent](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entityhurtbeforeevent?view=minecraft-bedrock-stable) y [WorldBeforeEvents](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/worldbeforeevents?view=minecraft-bedrock-stable).
- **S9:** [ItemStack 1.x](https://learn.microsoft.com/en-us/minecraft/creator/priorscriptapi/minecraft/server-1xx/itemstack?view=minecraft-bedrock-stable); tipos instalados de `@minecraft/server` 1.18.0, `ItemStack`, `ContainerSlot` y `StructureManager`.
- **S10:** [GameRules 1.x](https://learn.microsoft.com/en-us/minecraft/creator/priorscriptapi/minecraft/server-1xx/gamerules?view=minecraft-bedrock-stable).
- **S11:** [Block Entity: aislamiento de almacenamiento por identidad de pack](https://learn.microsoft.com/en-us/minecraft/creator/documents/blockentity?view=minecraft-bedrock-stable). Sus APIs de almacenamiento avanzado no se incorporan al diseño por citar esta página.
- **S12:** [Manifiestos de addons](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/addonsreference/examples/addonmanifest).
- **C1:** [SoccerMatchData.ts](../warland3-addon/sports/ultimate_frisbee/src/bedrock/SoccerMatchData.ts): membresía y almacenamiento confirmado de fútbol.
- **C2:** [UltimateMatch.ts](../warland3-addon/sports/ultimate_frisbee/src/ultimate/UltimateMatch.ts): participación mundial mediante propiedad del jugador.
- **C3:** [UltimateFieldData.ts](../warland3-addon/sports/ultimate_frisbee/src/ultimate/UltimateFieldData.ts): afiliación y datos del modo por cancha.

Comprobaciones de este tramo: lectura de fuentes y tipos, búsqueda de APIs, disponibilidad de herramientas y revisión documental. **No equivalen a pruebas de ejecución, validación de modelos, compilación de Venue ni compatibilidad demostrada con los addons aún no aportados.**

[S1]: https://learn.microsoft.com/en-us/minecraft/creator/documents/update1.26.10?view=minecraft-bedrock-stable
[S2]: https://learn.microsoft.com/en-us/minecraft/creator/priorscriptapi/minecraft/server-1xx/structuremanager?view=minecraft-bedrock-stable
[S3]: https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/tickingareamanager?view=minecraft-bedrock-stable
[S4]: https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/dimension?view=minecraft-bedrock-stable
[S5]: https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_destructible_by_mining?view=minecraft-bedrock-stable
[S6]: https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/playerbreakblockbeforeevent?view=minecraft-bedrock-stable
[S7]: https://learn.microsoft.com/en-us/minecraft/creator/documents/camerasystem/cameracommandintroduction?view=minecraft-bedrock-stable
[S8]: https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entityhurtbeforeevent?view=minecraft-bedrock-stable
[S9]: https://learn.microsoft.com/en-us/minecraft/creator/priorscriptapi/minecraft/server-1xx/itemstack?view=minecraft-bedrock-stable
[S10]: https://learn.microsoft.com/en-us/minecraft/creator/priorscriptapi/minecraft/server-1xx/gamerules?view=minecraft-bedrock-stable
[S11]: https://learn.microsoft.com/en-us/minecraft/creator/documents/blockentity?view=minecraft-bedrock-stable
[S12]: https://learn.microsoft.com/en-us/minecraft/creator/reference/content/addonsreference/examples/addonmanifest
[C1]: ../warland3-addon/sports/ultimate_frisbee/src/bedrock/SoccerMatchData.ts
[C2]: ../warland3-addon/sports/ultimate_frisbee/src/ultimate/UltimateMatch.ts
[C3]: ../warland3-addon/sports/ultimate_frisbee/src/ultimate/UltimateFieldData.ts
