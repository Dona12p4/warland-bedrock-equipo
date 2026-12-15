# Cráter e impacto · propuesta técnica de revisión 03

30 de noviembre de 2026. **Diseño técnico; candidato 0.1.0 Por validar por el usuario.** Responde al [feedback visual 02](../feedback/feedback_visual_meteorito_02.md), que autoriza sustituir P4 por excavación real controlada. R3 ya tiene aprobación visual e implementación autorizada. El cuerpo conserva la propuesta original; el alcance implementado y sus diferencias están en [README del candidato](../../addon/README.md). Hay [ensayos automáticos en BDS](../../evidencias/0.1.0/README.md), sin acreditación de seguridad ni aspecto desde un cliente.

## 1. Qué se puede confirmar

**La API permite retirar bloques individualmente, comprobar carga y aplicar empuje. Eso no demuestra todavía que el evento sea seguro en el servidor.** Se contrastaron las firmas con el paquete oficial `@minecraft/server@2.6.0`, sin instalarlo ni modificar Sports: [registro de versión, firma y SHA-256](../../previews/meteorito/revision_03/verificacion_api_2_6.json).

| Hecho documental | Uso previsto y límite |
|---|---|
| `Block.setType(string)` y `setPermutation(...)` existen. Las escrituras pueden fallar si el chunk se descarga. [API Block](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/block?view=minecraft-bedrock-stable). | Excavación celda a celda, sin `createExplosion`, TNT, fuego ni drops generados por Venue. Comprobar después de escribir; las actualizaciones de bloques vecinos requieren ensayo. |
| `Dimension.isChunkLoaded(Vector3)` figura en los tipos 2.6.0. [API Dimension](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/dimension?view=minecraft-bedrock-stable). | Rechazar lecturas desconocidas; no interpretarlas como aire. Carga temporal propia y con plazo, sin dejar colocaciones diferidas tras cancelar. |
| `Entity.applyKnockback(horizontalForce: VectorXZ, verticalStrength: number)` figura en 2.6.0. [API Entity](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entity?view=minecraft-bedrock-stable). | Vector horizontal acotado; no usar la antigua firma de cuatro argumentos de los tipos locales de Sports. La función por sí sola no impide caídas o daño posterior. |
| `world.beforeEvents.entityHurt` y `EntityHurtBeforeEvent.cancel` están en 2.6.0. [Evento de daño](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entityhurtbeforeevent?view=minecraft-bedrock-stable). | Protección temporal de afectados durante el impacto y su recuperación. El efecto real, los tipos de daño y el orden con otros addons se ensayan antes de habilitar empuje. |
| `System.runJob` reparte un generador entre ticks. [API System](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/system?view=minecraft-bedrock-stable). | Una cola propia impondrá el límite global; `yield` por sí solo no garantiza un número concreto de escrituras por tick. |
| `camerashake` admite duración e intensidad y depende de permisos/trucos y de la preferencia de cámara del jugador. [Comando oficial](https://learn.microsoft.com/en-us/minecraft/creator/commands/commands/camerashake?view=minecraft-bedrock-stable). | Sacudida opcional. Si el cliente la desactiva o la elegibilidad es desconocida, se omite. No forzar ajustes ni cambiar gamerules globales. |
| `random.explode` y `beacon.deactivate` existen en las definiciones oficiales consultadas, formato 1.26.60. [Mojang: sonidos](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/sounds/sound_definitions.json). | Capas de explosión y grave en T0; volumen, tono, alcance y sincronía se medirán en móvil. El audio del vídeo es una maqueta propia, no estos sonidos de Minecraft. |

**Límite decisivo:** la información de un bloque no demuestra si una piedra, tabla o tronco es natural o lo colocó un jugador. La lista de materiales permitidos no protege por sí sola una vivienda. Se necesita una región salvaje autorizada por el administrador y exclusiones completas. Las coordenadas reales siguen pendientes; el primer ensayo usará una parcela fija de laboratorio.

## 2. Volumen y selección

Propuesta: radio **6,5 bloques**, profundidad escalonada máxima **6**, meteorito aprobado de aproximadamente **9 bloques**. La profundidad de asiento se calculará desde el volumen sólido y el terreno; no se impondrá −6 en cualquier relieve. La maqueta visual muestra ese asiento como ejemplo. Deben caber dos salidas transitables con escalones de un bloque; sin salida comprobada se descarta el sitio. Las salidas aún no están representadas en el terreno de la maqueta.

El volumen continuo de una semiesfera de radio 6,5 es aproximadamente **575 bloques**. La máscara discreta, las salidas y la estructura cambiarán el número real. No es un presupuesto de escrituras medido.

Antes de anunciar la caída:

1. Seleccionar dentro de región salvaje autorizada; aplicar exclusiones de templo, comercio, canchas y viviendas a **toda** la huella, accesos y zona de empuje, con margen configurable. No basta comprobar el centro.
2. Cargar e inspeccionar por presupuesto el volumen a retirar, el que ocupará el meteorito, sus soportes, techo, vecinos y vías de salida. Rechazar cuevas peligrosas, fluidos/agua contenida, precipicios, bloques desconocidos y lecturas fallidas.
3. Admitir una lista exacta de IDs vanilla naturales, nunca un comodín para toda piedra/madera. Contenedores, componentes con datos, redstone, minerales custom y cualquier indicio de construcción causan rechazo. Arena, grava, hojas y troncos requieren inspección de dependencias; si no puede garantizarse estabilidad, escoger otro sitio. No se promete distinguir una construcción hecha solo de materiales naturales.
4. Guardar la máscara y las permutaciones originales, reservar el área y volver a comprobarla antes de cada escritura. Si cambia una celda, registrar conflicto y detener esa operación. Nunca restaurar encima de una modificación ajena.
5. Si hay jugadores, mobs, vehículos o ítems dentro del volumen que se excavará/ocupará, esperar con límite o cancelar. El empuje de espectadores se reserva a terreno exterior seguro. Venue no elimina objetos del suelo para despejar el sitio.

La exploración de vecinos tendrá un límite; si para resolver una inestabilidad hay que recorrer un árbol o una columna sin límite, el resultado es **Rechazo conservador**, no una excavación parcial improvisada.

## 3. Transacción recuperable y sincronía

Fases propuestas: `preparando → reservado → excavando → colocando → activo → limpiando → cerrado`, con `cancelando/conflicto` recuperables. Identificadores propios estables `warland_meteor:*`, esquema versionado y UUID de operación.

Antes de mutar se persisten intención, dimensión/coordenadas, estado original y esperado por celda, cursor y fase. El registro se divide en fragmentos con tamaño medido; no se da por supuesto que un manifiesto completo cabe en una propiedad. Guardar tipo y estados no conserva datos de contenedores: por eso se rechazan, no se prometen restaurar.

Cada paso compara el estado actual con el esperado, escribe y comprueba el resultado. Ante recarga se reconcilian originales, estados del evento y conflictos. Una coincidencia de permutación no prueba autoría después de cambios de terceros: hacen falta la reserva, el seguimiento de cambios y los marcadores de propiedad del diseño principal. En caso ambiguo se detiene y se informa, sin reconstruir por aproximación. El guardado persistente tampoco garantiza atomicidad frente a un cierre brusco del proceso; habrá un ensayo específico de recuperación.

**T0 = contacto visual a 1,6 s, fotograma 32 contando desde 0 a 20 fps.** El flash, humo, onda, sonido y escombros visuales se disparan juntos. El efecto no daña, no rompe bloques y no crea entidades de objetos. La excavación es una operación separada.

Propuesta de presupuesto: **32 operaciones de terreno por tick en total**, compartidas por todos los impactos, con lecturas y comprobaciones incluidas. Incluso contando únicamente 575 escrituras serían al menos 18 ticks (0,9 s a 20 TPS); lectura, confirmación y colocación aumentan el plazo. No se promete excavación instantánea ni terminarla durante los 0,2 s del asiento artístico.

El adaptador futuro debe preparar lo posible antes del descenso y ocultar la transición bajo el humo, reteniendo la representación visual hasta comprobar la estructura sólida. El reloj público del evento y el aviso de impacto confirmado empiezan tras esa comprobación, sin descontar tiempo de extracción por carga. Si se supera el plazo, cancela y ejecuta recuperación; no declara éxito. La toma visual abre el terreno instantáneamente para evaluar la composición y **no demuestra este proceso**.

La animación `caida` incluye el golpe: no reproducir también `impacto` al mismo tiempo. El asiento artístico acaba en Y local −6; al sustituir por estructura o pasar a otra entidad hay que trasladar el anclaje de forma coherente. Lanzar `pulso` con el anclaje antiguo haría saltar el cuerpo a la superficie. Este relevo sigue pendiente de implementación y ensayo.

## 4. Empuje, cámara e inventario

Propuesta inicial: espectadores en una corona exterior al área reservada, suelo firme, ruta de desplazamiento libre y sin desniveles peligrosos, lava, agua profunda o barreras. Comprobar su situación inmediatamente antes del impulso. Vector radial horizontal moderado y componente vertical inicial **0**; fuerza y distancia se fijarán con ensayos, no copiando valores de otra API. Si el destino o la ocupación no son seguros, se omite el empuje.

Durante el impacto se propone protección breve frente a **todo daño** para los espectadores afectados, por ejemplo 6 s, extendida hasta confirmar apoyo seguro. Es una excepción local y temporal al combate y debe revisarse con la política PvP del evento. Se registra por jugador; tras desconexión/recarga se recupera antes de permitir otra fase insegura. Si no se acredita el suelo seguro, se usa el punto de rescate precomprobado; si la recuperación falla, se mantiene la protección y se solicita intervención. No se usa daño para simular fuerza ni un lanzamiento vertical para dar espectáculo.

La API de cancelación hace viable ensayar esa protección, pero **no garantiza por documentación ausencia de muertes**, especialmente por vacío, otros addons o carreras entre callbacks. La ruta de producción permanece desactivada hasta probarla con poca vida y escenarios adversos. Esto no resuelve por sí solo el requisito independiente de conservar inventario tras muertes PvP del hito 0A.

Sacudida corta propuesta: 0,15 de intensidad durante 0,35 s, solo a espectadores elegibles que admitan la cámara. No se aplica a participantes de Sports ni cuando se desconozca su ocupación. El fallo de la sacudida no cancela un evento por sí solo.

Decoración de magma **inerte**, sin fuego ni lava real y sin daño por contacto. Registrar cada bloque quemado/basalto propio. No colocar magma vanilla bajo jugadores u objetos y asumir que es seguro.

## 5. Limpieza y fallos

| Situación | Conducta propuesta |
|---|---|
| Cancelar antes de excavar | Retirar reservas/entidad visual/áreas propias; el terreno permanece igual. |
| Fallo durante excavación o colocación | Detener nuevas escrituras. Recuperación condicional de las celdas modificadas que sigan siendo inequívocamente propias, conservando conflictos para administración. No dejar una operación incompleta declarada como cerrada. |
| Descarga o recarga | Persistir/reconciliar cursor, volver a comprobar carga y jugadores, reanudar con presupuesto. No repetir recompensas ni la explosión al recuperar. |
| Fin ordinario, T0 confirmado +30 min | Cerrar extracción; retirar meteorito y decoración propia por manifiesto. **Conservar el cráter**, conforme al feedback 02. Asegurar salida antes de retirar soportes. |
| Jugador cambia un bloque, incluso por otro igual | Usar propiedad/slot y seguimiento de cambios; si son insuficientes, conservar esa celda y registrar conflicto. La igualdad de tipo no autoriza a borrarlo. |
| Restauración opcional | Configuración propuesta `restaurarTerreno=false`. Si el usuario la habilita, restaurar solo celdas demostrablemente libres/propias, nunca un volumen completo ni construcciones posteriores. |

## 6. Borrador del único lote de prueba del cráter

Orden: primero A (administrador) en parcela fija sin otros addons activos; después A+B con el conjunto real de addons, y finalmente móvil. Modo reducido: un meteorito fijo, duración de evento 1 minuto; una orden manual por prueba evita impactos automáticos mientras se investiga un fallo. Los valores del lote los confirma el usuario antes del paquete. Textos nuevos propuestos para el administrador:

- C01: `No se puede crear el cráter: el terreno no es seguro. No se ha modificado ningún bloque.` Solo antes de la primera escritura.
- C02: `Impacto cancelado: hay jugadores u objetos en la zona de excavación.`
- C03: `Excavación detenida: el terreno cambió. Recuperación pendiente.`
- C04: `Limpieza terminada. El cráter permanece en el terreno.` Solo cuando el manifiesto esté cerrado sin conflictos.
- C05: `Limpieza incompleta: hay bloques en conflicto. Revisión de administrador necesaria.`

| Orden / participantes | Caso y resultado esperado | Resultado |
|---|---|---|
| 1 / A | Terreno autorizado: caída de 1,6 s, estallido sincronizado, cráter y estructura coincidentes, dos salidas a pie. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 2 / A | Límite de vivienda/templo, cofre y redstone vecinos, árbol/arena inestable: rechazo antes de cambiar bloques; C01 veraz. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 3 / A+B | Entrar o soltar ítems antes de escribir; esperar/cancelar, C02, inventario y objetos intactos. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 4 / A+B | B con media vida, junto a pared/borde/agua: omitir empuje inseguro; en suelo firme, empuje corto sin daño. Confirmar fin de protección y PvP fuera de la ventana. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 5 / A+B | Descargar chunk, recargar y cerrar servidor en preparación/escritura/relevo/limpieza; recuperar sin duplicar bloques, premios ni explosión. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 6 / A+B | Editar celdas durante operación; C03/C05 según fase, conservar lo ajeno, incluida sustitución por mismo tipo. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 7 / A+B | Objetos junto a decoración; ausencia de daño/fuego/destrucción. Caducidad normal de ítems se observa separadamente. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 8 / A+B | Expiración reducida y cancelación repetida: quitar solo lo propio, conservar hueco y acceso, C04 únicamente al completar. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |
| 9 / A+B / móvil | Densidad completa/reducida, cámara permitida/desactivada, jugador en Sports, desconexión durante protección y dos impactos en laboratorio: ausencia de interferencia; registrar FPS/TPS. | [ ] Pasa [ ] Falla [ ] Rechazo conservador [ ] No probado |

Por caso: dispositivo y versión, addons activos, jugadores y bloques/entidades cercanos, texto **exacto** de avisos, evidencia y resultado. Todas las casillas están pendientes; no hay etiquetas de confirmación [PC], [móvil], [ind] o [multi].

## 7. Pendientes concretos

Revisión visual de R3; coordenadas/regiones salvajes y exclusiones para producción; aceptación de la breve protección total del impacto y sus parámetros; ensayo de recuperaciones, inventario, estructura minable y rendimiento móvil. No se necesita volver a autorizar el cambio P4: ya lo hace el feedback 02. El cráter controlado y el empuje siguen **Por hacer** en el addon.
