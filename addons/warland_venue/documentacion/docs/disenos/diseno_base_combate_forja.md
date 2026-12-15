# Base común, forja segura y primera pareja astral

**Actualización0.1.55:** [Dagas de Sombra](../feedback/dagas_sombra_0_1_55.md). Ataque, forja y Paso Umbrío Por validar; pasiva de escudo pendiente, aplazada por el usuario. Los índices y estados inferiores son antecedentes.


**Actualización posterior0.1.53:** usuario autoriza Arco; [implementación y prueba](../feedback/arco_horizonte_0_1_53.md). A7a Por validar; Dagas Por hacer. Los apartados B0/B1 inferiores conservan su alcance histórico.
> Actualización0.1.46 autorizada: coste de Guadaña progresivo4×1HP/4ticks; carga5s desde pago completo, recarga14s desde inicio, interrupción conservadora. Reemplaza la temporalidad de sacrificio/ventana del plan histórico inferior. [Definición y lote vigentes](habilidades_y_lote_0_1_46.md).


> Revisión vigente 03/12: [correcciones 0.1.29](../feedback/revision_armas_0_1_28.md). La autorización posterior de ataques como vanilla reemplaza el filtro PvE restrictivo inicial; Hito 0A y forja personal siguen pendientes. Los hitos iniciales de este diseño son planificación histórica: estado actual en PLAN_DESARROLLO.md.

[Especificación aprobada](../../armas_de_luz_y_oscuridad.md) · [Plan general](../../PLAN_DESARROLLO.md) · [Guion único futuro](../pruebas/PRUEBA_ARMAS_A.md)

**Plan aprobado; primera pareja implementada en laboratorio 0.1.28, Por validar en cliente.** 3 de diciembre de 2026. El usuario aprobó el enfoque y los valores de las cuatro armas, y después pidió completar primero toda la documentación. Este tramo no inicia código, pruebas de motor, arte ni despliegue. Versión instalada: **0.1.27**; futura versión sin asignar.

Las reglas numéricas de producto viven únicamente en `armas_de_luz_y_oscuridad.md`. Las propuestas de este plan están identificadas y no cambian esas decisiones por cuenta del agente.

**Actualización posterior:** el usuario solicita ahora las texturas de las cuatro armas antes de integrarlas. [Propuesta visual R1](../../previews/armas/revision_01/README.md) preparada, sin código funcional ni exportaciones finales. El estado anterior describe el cierre del tramo documental; A5 pasa a En desarrollo en su parte artística.

**Estado posterior vigente:** usuario aprueba R1 y comienzo del plan. [Implementación 0.1.28](implementacion_primera_pareja_0_1_28.md) detalla código, arte, parámetros de laboratorio y evidencia. A1/A3/A4/A5/A6 Por validar para este lote. A2 En desarrollo: forja de muestras funcional, equipo personal cerrado por corte abrupto pendiente. Arco/Dagas Por hacer. El resto de este documento conserva el plan original y sus requisitos de salida.

## 1. Ficha del evento y del equipamiento

| Campo | Definición / estado |
|---|---|
| Evento | Herrero; acceso temporal a mejora de equipo mediante un NPC. Sin nombre propio, diálogo de lore o localización inventados. |
| Gancho | Dar uso a los lingotes de Luz/Oscuridad ya obtenidos; conserva la dualidad aprobada. No altera al Dios, mandamientos o final del servidor. |
| Experiencia | Acercarse al NPC activo, elegir pieza base, ver coste/resultado, confirmar y recibir su mejora conservada. En la primera pareja: Lanza o Guadaña. |
| Tipo | Economía/forja, seguida de ensayo de combate. No activa automáticamente PvP. |
| Cadencia y jugadores | Calendario semanal, duración pública, ubicación y aforo por confirmar. No usar «viernes/sábado» del meteorito como calendario del Herrero. |
| Cronología de laboratorio propuesta | Administrador abre una sesión manual → NPC disponible → forjas → cierre que rechaza solicitudes nuevas → conciliación de operaciones iniciadas → retiro del NPC propio. Sin reiniciar el servidor. |
| Recompensa | Armas persistentes; coste aprobado en pieza base y lingotes. Cerrar el evento no borra las armas de los jugadores. Cuota de forjas semanal por confirmar. |
| Reglas | No caída de objetos al suelo como método de entrega, ni pérdida por inventario lleno. Desconexión/reinicio no permiten duplicación o recarga gratuita. No habilitar teletransporte, PvP o gamerules nuevos por este evento. |
| Identidad | Lanza: alcance/control turquesa; Guadaña: barrido/sacrificio violeta. Material oscuro coherente con lingotes R4. No se reaprueba ni se cambia el meteorito. |
| Recursos visuales | Iconos legibles estilo Minecraft; geometría en mano, animaciones y partículas por diseñar y mostrar antes de integrar. NPC/skin por confirmar. No generar ahora ni reutilizar texturas rechazadas. |
| PC y móvil | Agacharse+Usar para pulso; Usar para imbuir. Comprobar uso mantenido, soltar, cambiar ranura, carga cinética y botón táctil. Interfaz corta y acuses explícitos si está ocupada. |
| MVP jugable | Herrero manual de laboratorio + forja segura + primera pareja con ataques como vanilla; incluye recargas persistentes y protecciones generales. El PvP regional sigue dependiendo de Hito 0A. |
| Esfuerzo | Alto para persistencia/compatibilidad; medio-alto para combate; medio para presentación. Estimaciones, no plazos prometidos. |

## 2. Alcance por entregas coherentes

1. **B0 — contrato y comprobaciones técnicas:** modelos puros, capacidades del motor, prevalidación de objetos, lectura/guardado, política de objetivos. Sin paquete público incompleto.
2. **B1 — MVP primera pareja:** base, Herrero de laboratorio, forja y Lanza/Guadaña con arte aprobado y guion único. Solo publicar cuando las garantías mínimas de seguridad estén verificadas técnicamente; la validación humana sigue pendiente.
3. **B2 — PvP regional:** conectar política autorizada y custodia real tras Hito 0A, ensayar límites y efectos diferidos. No convertir aceptación de lingotes en aprobación de PvP.
4. **B3 — Arco/Dagas:** contrato aprobado se conserva; requieren sus propias sondas y pruebas antes de activarse. Sin IDs de producto incompletos en la entrega B1.

Si no cabe B1, conservar 0.1.27 instalada y registrar fuentes preparadas fuera de la ruta compilada. Un paquete intermedio solo se justifica si ofrece un conjunto jugable completo; no mezclar código de una versión con el paquete de otra. No prometer un lanzamiento de armas sin activos, controles o forja terminados.

## 3. Viabilidad: hechos y comprobaciones pendientes

| Área | Hecho verificado por lectura | Pendiente en el motor objetivo |
|---|---|---|
| Motor/API | `addon/package.json` usa `@minecraft/server` 2.6.0; BP/RP 0.1.27. | Registrar versión BDS y cliente de cada ensayo; no basta decir «1.26». |
| Lanza nativa | Mojang publica `netherite_spear` con `piercing_weapon`, `kinetic_weapon`, desgaste y encantabilidad de lanza. Alcance máximo de referencia 4,5 / Creativo 7,5. [Fuente](https://github.com/Mojang/bedrock-samples/blob/main/behavior_pack/items/netherite_spear.json). | Comprobar definición correspondiente al BDS instalado. Propuesta: aumentar máximos a 6 / 9, conservar mínimo y tolerancia; no añadir un daño de raycast. |
| Alcance | `piercing_weapon` expone alcance y bloqueo por colisiones. [Fuente](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_piercing_weapon?view=minecraft-bedrock-stable). | Paredes, agua, geometría, carga cinética, encantamientos, diferencia entre alcance visual y golpe real. |
| Uso de lanza | El componente cinético actúa mientras se usa; `ItemUseBeforeEvent.cancel` puede cancelar uso. Ambos existen en las referencias/tipos locales. [Cinético](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_kinetic_weapon?view=minecraft-bedrock-stable), [cancelación](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/itemusebeforeevent?view=minecraft-bedrock-stable). | Que cancelar Agacharse+Usar separe pulso y carga en PC/móvil; no afirmar que enlazar `itemUse` resuelve por sí solo la interacción. |
| Datos de equipo | `ItemStack.typeId` es readonly; `clone` conserva el mismo tipo. `ItemEnchantableComponent` permite comprobar, aplicar y leer encantamientos. [ItemStack](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/itemstack?view=minecraft-bedrock-stable), [encantamientos](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/itemenchantablecomponent?view=minecraft-bedrock-stable). | Construir otro tipo preservando campos accesibles; historial/coste de yunque y metadatos opacos no tienen preservación completa demostrada. No prometer «todo NBT». |
| Inventario | `Container.setItem` modifica una ranura; no se verificó transacción indivisible inventario+DynamicProperties. [Container](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/container?view=minecraft-bedrock-stable). | Cortes entre escrituras, orden real de guardado, recuperación idempotente y manejo del tercer estado. Un diario no prueba persistencia atómica. |
| Daño/barrido | Tipos locales ofrecen eventos antes/después de daño, `applyDamage` y empuje. | No duplicar golpe principal, no disparar barridos recursivos, no activar Wither en golpe bloqueado. Cadencia del hacha y ventana de invulnerabilidad se miden, no se toman de Java. |
| Mascotas | Tipos locales incluyen `is_tamed`, `tameable` y `tamemount`. | Cubrir mascotas y monturas incluso si su dueño está desconectado; NPCs y entidades de addons no se deducen por su nombre visible. |
| Arco posterior | Gravedad modificable en `EntityProjectileComponent`. [Fuente](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entityprojectilecomponent?view=minecraft-bedrock-stable). | Trayecto acumulado, dueño/origen, cambio de dimensión, descarga de chunk y efectos de encantamientos. No se implementa en B1. |
| Dagas posteriores | Diseño de escudo aprobado, sin capacidad nativa comprobada para imponerlo. | Inhabilitar escudo 1,5 s sin quitarlo, dañarlo o fingir daño a través de bloqueo. Si el motor no lo permite fielmente, presentar evidencia antes de proponer alternativa. |

Fuentes oficiales consultadas el 03/12/2026. Nada de esta tabla representa una sonda ejecutada de las armas; lectura de tipos y documentación no valida Bedrock.

## 4. Arquitectura propuesta y responsabilidad de archivos

| Módulo previsto | Responsabilidad |
|---|---|
| `src/equipment/CombatPolicy.ts` | `canAffectTarget(context, target)` puro sobre hechos recogidos por el adaptador; devuelve permitido/motivo. |
| `src/equipment/Cooldowns.ts` | Claves por habilidad, vencimiento absoluto, validación y reserva; reloj inyectado para pruebas. |
| `src/equipment/ForgePlan.ts`, `ForgeRecovery.ts` | Costes, estados esperados, transición y conciliación de operaciones de mejora. Sin imports de Bedrock. |
| `src/equipment/Spear.ts`, `Scythe.ts` | Reglas de activación, cono/barrido, selección y consumo; no duplican política común. |
| `src/bedrock/Equipment.ts` | Eventos nativos, lectura del arma real, objetivos, colisiones, daño y efectos; presupuestos. |
| `src/bedrock/Forge.ts` | UI pública del NPC, sesión, inventarios reales, prevalidación y confirmación; no usar permisos de operador para forjar. |
| `src/config/Equipment.ts`, `ForgeMessages.ts` | Parámetros, IDs, claves y textos únicos. |
| `tools/equipment_assets.mjs` → `assets.mjs` | Definiciones, atlas, idiomas, modelos y partículas; integración coordinada en el generador actual. |
| `tests/equipment*`, `tests/forge*`, `tools/native_*` | Pruebas puras, dobles y sondas temporales únicamente en Venue Smoke. |

Son rutas propuestas, no archivos ya creados. Reutilizar `core/Persistence.ts` (lectura posterior y Journal) con claves/validador propios; `core/WorkSlice.ts` para presupuesto cooperativo y utilidades de geometría si encajan. `core/Transaction.ts` concilia **bloques**, no es una transacción genérica de inventario. `InventoryImpact.ts` conserva objetos existentes durante el golpe propio; no certifica conversión de equipo.

`Forms.ts` revalida permisos de operador: mantener esa protección en Desarrollo. Para el Herrero público se necesita un flujo separado o una abstracción con autorización explícita; no quitar controles al menú actual. `EventRegistry` es mínimo: una sesión del Herrero debe tener registro propio y no ocupar ni sobrescribir el diario del meteorito.

Máximo dos ayudantes cuando se reanude: uno forja/recuperación y otro datos/recursos/ensayos de armas. Coordinador integra combate, generador, UI, versión y documentación. Propiedad de archivos separada; solo coordinador compila/empaqueta/despliega. En este tramo un ayudante solo revisó la planificación, sin escribir código.

## 5. Contrato de forja segura

Flujo propuesto: elegir pieza → vista previa con coste y metadatos → confirmar → revalidar → registrar intención → aplicar → confirmar lectura → completar. Sin espera asíncrona en mitad del cobro/entrega.

1. Autorizar interacción por NPC/sesión activos, dimensión y distancia; no por coincidencia de `nameTag`. Una UI abierta no reserva materiales.
2. Fijar ranura base y huella de sus campos; nunca identificar armas no apilables con `isStackableWith`, que no es comparación de igualdad para ellas.
3. Construir candidato fuera del inventario. Comprobar todos los encantamientos, aplicarlos y releer IDs/niveles. Verificar nombre y daño de durabilidad. Recomendar mismo máximo de durabilidad que la pieza vanilla para preservar proporción exacta sin redondeo.
4. Revisar lore estructurado, flags, propiedades y campos accesibles; definir contrato explícito. Rechazar casos detectables no representables **antes** de cobrar. La imposibilidad de inspeccionar metadatos opacos no se presenta como un detector infalible.
5. Seleccionar lingotes reales, incluso repartidos entre ranuras. Releer pieza/materiales al confirmar; si han cambiado, cancelar sin cobrar. La salida reemplaza la ranura de la pieza base, evitando necesidad de otro hueco y entrega al suelo.
6. Exclusión de una operación por jugador, confirmación única y token de sesión. Registrar intención con versión de esquema, ID de operación, jugador, estados antes/después y progreso; no almacenar referencias de objetos como si sobrevivieran al reinicio.
7. Escrituras acotadas y lectura posterior. Una excepción con escritura aplicada no autoriza repetirla a ciegas.
8. Al recuperar, comparar estados reales con antes/después. Operación confirmada nunca vuelve a cobrar o entregar. Ante un tercer estado, bloquear **solo nuevas forjas del afectado**, conservar evidencia y avisar al administrador; no sustituir inventario actual por una copia vieja ni reconstruir un arma incierta.
9. La recuperación ante cierre abrupto inventario+diario es requisito de salida de B0. Si no se demuestra una ruta segura, no ofrecer forja con equipo valioso en servidor compartido. Registrar limitación y continuar trabajo independiente de combate/arte; no afirmar que «síncrono» equivale a durable.

Estados propuestos: `prepared → applying → committed`, con `conflict` conservador. Cerrar sesión invalida confirmaciones nuevas; una operación ya iniciada debe concluir o recuperarse antes de retirar registros. Cancelar la UI antes de aplicar no cobra nada. No hay «reembolso» automático basado solo en ausencia de un ítem.

## 6. Recargas, costes y efectos pendientes

DynamicProperties de jugador con namespace propio y esquema versionado. Propuesta de claves: `warland_venue:cd_astral_pulse`, `warland_venue:cd_void_cut`; reservar `cd_horizon_anchor` y `cd_shadow_step` para después. Vencimiento absoluto (`expiresAtMs`); reloj monotónico de sesión combinado con persistencia para no conceder activaciones al retroceder el reloj. Adelantos del reloj del host son un límite operativo a documentar, no un mecanismo de seguridad perfecto.

Propuesta de orden: validar estado/arma/recursos → reservar coste/recarga con identificación de activación → confirmar → emitir efecto una sola vez. Revalidar al salir de callbacks restringidos de Bedrock. Mantener el botón no crea nuevas activaciones sin soltar. Cambiar a otra copia del mismo tipo mantiene cooldown por jugador/habilidad.

Luz: cargo fijo 12 por activa, separado del desgaste normal de atacar. Interacción con Irrompibilidad, arma irrompible y durabilidad insuficiente en Ítems ambiguos. Guadaña: sacrificar exactamente 4 de salud real, no daño sujeto a reducción por armadura; método a ensayar respetando callbacks y simultaneidad. Rechazar salud ≤4 antes de modificar nada.

Imbuido de guadaña: ventana 5 s desde activación; no refrescar al mover ranura. Propuesta: vincular a la pieza activada y no transferir a otra; consumir solo en primer impacto principal permitido con daño efectivo. Golpe fallido/bloqueado no gasta la carga, pero el tiempo sigue corriendo. Al vencer o reconectar se puede caducar conservadoramente la carga; el cooldown persiste. No se devuelve el sacrificio automáticamente por fallo de ataque o expiración. Esta política operativa es propuesta y debe quedar acordada antes de implementarla.

## 7. Política única de combate y Hito 0A

`canAffectTarget` debe recibir contexto del atacante, objetivo, habilidad, región y estado de protección, con motivo de rechazo estable. La política no depende de botones de UI.

- Rechazar atacante/objetivo inválidos, propio jugador, dimensiones incompatibles, NPC del Herrero y entidades técnicas/visuales del addon.
- **Revisión expresa 03/12:** no excluir mascotas, monturas, animales ni jugadores por usar estas armas.
- Consultar protección de cámara/meteorito y política regional; bloquear daño primario nativo además de efectos de script cuando corresponda.
- Ataque primario nativo sin interceptor por arma. Activas/secundarios consultan protecciones generales conocidas y gamerule PvP; Creativo/Espectador invulnerables. Usuario autoriza ataques normales también a jugadores; esto no valida ni implementa reglas regionales nuevas.
- No habilitar un bypass de operador para dañar jugadores. No reinterpretar `pvp=true` global como autorización regional de Venue.
- Habilitación futura debe comprobar origen y destino, proyectiles que cruzan límites y efectos periódicos. Atribución y retirada de Wither propio al salir de región no están resueltas: no borrar efectos ajenos ni prometer protección solo al lanzar.
- Revalidar objetivo en el momento de aplicar daño/efecto, después de cualquier espera. Reutilizar el filtro para cono, barrido, flechas y campos.

Se elimina la whitelist provisional de hostiles. No se deducen alianzas ni inmunidad por especie/domesticación. La protección del Herrero propio es general, igual para cualquier arma.

## 8. Rendimiento, controles y convivencia

Diseño orientado a eventos de uso/golpe; sin buscar todas las entidades cada tick. Consultar solo en dimensión y volumen del efecto. Propuesta inicial de presupuesto: como máximo 16 candidatos por activación, 1 consulta local, hasta 16 comprobaciones de visibilidad, y aplicación a máximo 3 en barrido; fijar límite de afectados del pulso antes de implementar. Orden estable por distancia/ángulo, sin elegir más objetivos al reintentar.

No confundir límites de la lista devuelta con garantía de coste de búsqueda interna. Medir en BDS con entidades cercanas; si se difiere trabajo al siguiente tick, revalidar permisos/posiciones. `WorkSlice` cede trabajo cooperativamente, no impone un máximo duro al motor.

Action Bar solo mientras se sostiene el arma relevante, con actualización propuesta cada 5 ticks y solo si cambia el segundo mostrado. Sonido de listo una vez por recarga, sin reproducción masiva al entrar. Compatibilidad con HUD de Sports se ensaya sin modificar Sports: ceder la UI si no se puede evitar sobrescribir información prioritaria. Partículas breves, locales y acotadas; no efectos permanentes ni un emisor por tick por objetivo.

## 9. Pre-mortem y recuperación

| Fallo | Prevención / recuperación planificada |
|---|---|
| Doble clic/lag/UI ocupada | Una solicitud por jugador, token y revalidación. Aviso UserBusy, sin cobro duplicado. |
| Pieza se mueve mientras UI abierta | Huella+ranura se vuelven a comprobar; rechazar sin tocar inventario. |
| Encantamiento incompatible o proporción no representable | Candidato fuera del inventario; rechazo conservador previo al cobro. |
| Cierre/reinicio entre cobro y entrega | Diario y conciliación por estados; ensayar cada corte. Ante ambigüedad, no recrear ni cobrar de nuevo. Bloquea salida del hito si no se garantiza seguridad. |
| Inventario lleno | Sustituir únicamente ranura base; no arrojar objetos. |
| Muerte/desconexión durante operación | Evitar abrir forja en combate como propuesta; registrar operación; revalidar/reconciliar antes de nuevas forjas. No restaurar un inventario completo que pueda duplicar drops. |
| Cierre o pérdida del NPC | Rechazar UI pendiente; terminar/recuperar operaciones iniciadas. Retirar solo entidad propia identificada; no aldeanos ajenos. |
| Uso simultáneo de pulso y ataque cinético | Sonda específica antes de ofrecer habilidad; un gesto, una activa; conservar uso normal. |
| Barrido se dispara de sí mismo | Marcar contexto de daño secundario y evitar reentrada; primario no recibe segundo golpe. |
| Mascota o jugador protegido alcanzado | Filtro común también en evento previo de daño nativo; comprobar propietarios desconectados. |
| Efecto periódico cruza límite de región | Región nueva no habilitada hasta resolver atribución/revalidación; no limpiar efectos ajenos. |
| Sacrificio letal o mitigado | Chequear salud justo al aplicar; confirmar delta de 4 HP y no activación a ≤4. |
| Recarga saltable con segunda arma/reconexión | Clave de jugador/habilidad, vencimiento persistido, no por ranura. |
| Terreno interrumpe dash futuro | Hasta 4 bloques y colisión; no teleport atravesando sólidos. Se prueba en lote de Dagas. |
| Arte invisible, partículas excesivas o HUD sobrescrito | Vistas aprobadas, recursos coherentes, prueba PC/móvil y convivencia con Sports. |

## 10. Hitos y criterios de salida

| Hito | Esfuerzo | Estado de implementación | Criterio de salida |
|---|---|---|---|
| A0 · documentación y contratos | Medio | Por validar (documentación) | Decisiones trazables, pendientes reales y guion preparados. No habilita código en este turno. |
| A1 · capacidades nativas y política | Alto | Por hacer | Lanza/cancelación/daño/cadencia/mascotas/props medidos; límites y ataques protegidos comprobados. |
| A2 · forja y recuperación | Alto | Por hacer | Igualdad de encantamientos/nombre/desgaste y fallos por escritura; sin duplicación o pérdida en casos de ensayo. |
| A3 · recargas y costes | Medio | Por hacer | Slots/copias/reconexión mantienen recarga, cargo único de durabilidad/HP y expiración correcta. |
| A4 · Lanza + Guadaña | Alto | Por hacer | Comportamiento aprobado, filtro común en todos los caminos; sin habilitar PvP de producción. |
| A5 · arte y NPC de laboratorio | Medio | En desarrollo (solo propuesta artística) | Vista de estudio aprobada y recursos integrados; flujo NPC público/admin separado. |
| A6 · paquete y lote humano | Medio | Por hacer | Fuente/compilado/mcaddon sincronizados, BDS aislado, hashes/compatibilidad, guion único con resultados reales. |
| A7 · Arco/Dagas | Alto | Por hacer, posterior | Pareja inicial revisada, capacidades específicas verificadas y nuevo lote definido. |

El MVP reúne A1–A6. Los estados pasan a Por validar tras entrega; Hecho solo por declaración del usuario y sin validaciones pendientes. No asumir que 442 pruebas de 0.1.27 cubren armas todavía inexistentes.

## 11. Seguridad, entrega y menú

Son ítems nuevos: no requieren por sí mismos interruptores por arma/versión. Si un adaptador cambia incompatiblemente la ruta anterior, conservar esa ruta y proponer interruptor separado en Desarrollo; **valor por lote pendiente de decisión expresa**, no inferir ON de aprobaciones antiguas del meteorito. Diagnóstico opcional y OFF por defecto en mundo nuevo.

Proponer un acceso «Laboratorio del Herrero» en Desarrollo, con abrir/cerrar sesión y diagnóstico, sin llenar el menú de variantes. Administración protegida; interacción de jugador autorizada por sesión, no por operador. Alcance del laboratorio no es un calendario automático. Duración reducida sugerida de 1 min para ensayo de cierre; duración definitiva de sesión por confirmar.

Publicar versión nueva solo al tener un conjunto coherente; mantener UUID y `.mcaddon` independiente e inmutable. 0.1.27 es referencia anterior y no se sobrescribe. No bajar versión con armas nuevas en inventarios o forjas pendientes. Antes de actualización compartida, respaldar mundo y comprobar evento/forjas activas. No editar `paquetes/README.md` en este tramo documental: también activa el supervisor.

## Ítems ambiguos y parámetros por cerrar

Estas son dudas reales; los controles, costes, efectos y cooldowns ya decididos no se vuelven a consultar.

| Punto | Recomendación de partida | Cuándo hace falta resolverlo |
|---|---|---|
| Ángulo/fuerza del pulso, máximo de afectados | Cono de 90° total, hasta 8 objetivos permitidos, línea de visión; fuerza calibrada en ensayo sin asegurar distancia fija. | Antes de completar la activa de Lanza. No sustituye radio 4 aprobado. |
| Radio/ángulo del barrido | Alcance hasta 3 bloques, arco de 120° total y línea de visión; 3 objetivos incluyendo principal. | Antes de Guadaña; no inferir alcance/cadencia de Java. |
| Cadencia «igual al hacha, lenta» | Medir hacha Bedrock sin encantamientos y documentar intervalo comparable. Si no existe equivalente nativo de cadencia, proponer valor con evidencia en vez de inventarlo. | A1. |
| Durabilidad máxima y reparación | Mantener máximos de la pieza base inicialmente para proporción exacta; reparación/materiales de reparación por decidir. | A2 y definiciones de ítems. |
| Coste Luz con poca durabilidad/Irrompibilidad | Cargo fijo de 12 sin descuento por Irrompibilidad; rechazar si no queda margen para conservar arma utilizable. Política de rotura a exactamente 12 por confirmar. | A3; no descontar en cada tick de uso. |
| Imbuido, fallo y cambio de pieza | Mantener ventana 5 s, vincular a pieza, consumir con golpe principal efectivo; caducar al vencer y conservar cooldown. Sin devolución automática de HP. | A3/A4. |
| Metadatos no expuestos | Contrato garantiza campos aprobados verificables; no prometer historial de yunque/NBT completo. Investigar antes de aceptar equipo especial. | A1/A2; no cobrar casos detectados incompatibles. |
| Objetivos del arma | Cerrado por usuario 03/12: ataques como vanilla sin exclusiones por especie/domesticación; protecciones generales conservadas. | Implementado en 0.1.29; cliente pendiente. |
| Minado ordinario vs habilidades | Habilidades jamás alteran bloques. Proponer que las armas tampoco sirvan de herramientas de tala; confirmar si la Guadaña debe conservar alguna función del hacha. | A4; no borrar encantamientos de herramienta por incompatibilidad. |
| Herrero: ubicación, tiempo, apariencia, disponibilidad | Sesión manual de laboratorio junto al administrador en lugar seguro; NPC y arte de estudio antes de producción. No fijar horario semanal aún. | A5 y luego producción. |
| PvP regional e inventario | Combate normal autorizado; región propia y custodia siguen pendientes de Hito 0A. | Validación regional/producción. |
| Dagas: velocidad/alcance y escudo | Medir soporte real antes de fijar intervalo y reducción de alcance; no retirar escudos como simulación. | Lote posterior, no bloquea B0/B1. |

## 12. Orden al reanudar

Comenzar A1 con fuentes/tipos/sondas, registrar evidencias, resolver parámetros concretos necesarios sin reabrir decisiones cerradas, construir A2/A3 y luego A4/A5. Preparar revisión visual antes de integrar arte. Ejecutar A6 una vez con guion único. **Este documento no inicia esa secuencia ahora:** termina el tramo documental solicitado por el usuario.
