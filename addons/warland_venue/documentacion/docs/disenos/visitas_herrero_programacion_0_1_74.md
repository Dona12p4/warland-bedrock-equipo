# Visitas, santuario y recuperación · 0.1.74

**Autorización:** implementar los cinco pendientes de `cierre_herrero_0_1_73.md`; calendario configurable desde menú para Herrero y meteorito; «Visitas del herrero» ON en este lote. Estado: **Por validar**. No declara A2 ni Hito 0A Hecho. Armaduras fuera de alcance.

## Configuración y ciclo

Desarrollo → Programación de eventos. Solo operadores. Herrero: visitas ON/OFF, automatismo ON/OFF, intervalo de 1–720 h **o** cantidad de 1–20 impactos, estancia de 30–45 min. Meteorito: automatismo ON/OFF e intervalo de 1–720 h. Admite horas decimales dentro del rango. Defaults: visitas ON, automatismos OFF, 48 h/3 impactos/35 min; meteorito 168 h. Estos son valores editables del laboratorio, no decisiones de calendario oficial. Activar un automatismo inicia su cuenta desde guardar; cambiar el disparador reinicia su contador. No hay calendario por día de semana en esta entrega.

Se guardan en diario independiente `warland_venue:event_schedule`: configuración, próximos vencimientos y últimos 32 IDs de meteoritos contados. Un impacto se cuenta al alcanzar `sealed`/`open` con `hadImpact`, una sola vez; no espera a la limpieza. La siguiente visita sí espera a que se retire el evento actual. Dos eventos no se ejecutan simultáneamente. Incluso los inicios manuales de meteorito esperan a que el campamento/búsqueda termine.

Reloj real (`Date.now`), comprobación cada 5 s, sin acumulación de eventos atrasados. No se inicia nada sin jugadores conectados. Reserva del próximo meteorito antes del intento: un intento fallido espera su siguiente intervalo. Herrero fallido reintenta tras 10 min cuando el automatismo está activo. Una búsqueda aleatoria exitosa reinicia el intervalo/contador del Herrero; las visitas colocadas delante del operador son ensayos independientes y no reinician el calendario.

Búsqueda: máximo 24 candidatos, anillo 200–800 bloques del spawn de Overworld, una escena temporal a la vez, rechaza exclusiones existentes, líquidos, inventarios y obstáculos visibles; no excava. Claro central plano 7×7 y margen de inspección de 33×33 desde Y−2 a Y+3, 96 lecturas por tanda/tick (además de la comprobación central acotada). Se libera el área de búsqueda al terminar/cancelar. Es una política conservadora: puede rechazar muchos terrenos; no distingue una construcción de tierra/piedra del mismo material natural. Las exclusiones del administrador siguen siendo necesarias para zonas reservadas.

Visita: identificador propio en el diario anterior del campamento, vencimiento absoluto, aviso emitido una vez. 35 min inicialmente, aviso a 5; prueba corta 3 min y aviso a 1. Reiniciar reabre una visita completa y vigente con el mismo ID/plazo; visita vencida o construcción incompleta se retira conservadoramente. La preview antigua sin `visit` se retira al recargar, como antes. Se conservan los 30 bloques, arte e identificadores del NPC.

OFF conserva el campamento manual anterior para nuevas colocaciones. Una visita ya activa conserva su vencimiento, cupos y protecciones aunque se cambie el interruptor; retirarla antes de probar el respaldo. No se eliminan recibos. Limpiar conserva cambios ajenos y espera si un contenedor propio guarda objetos; informa y permite vaciarlo antes de reintentar.

## Forja y cupos

Máximo 2 compras **completadas** por jugador/visita, tanto muestras como materiales propios. Cancelar o rechazar no consume cupo. Diario del jugador `warland_venue:smith_quota`: últimos 8 IDs de visita, hasta 2 recibos por ID. Compra esquema 2 añade `visitId` opcional; las compras anteriores siguen leyéndose sin reinterpretar precios ni consumir cupos retroactivos.

Se registra el éxito antes de contabilizar el cupo; reconciliar una compra vuelve a contabilizarlo de forma idempotente si quedó pendiente. No reescribe el diario cuando el recibo ya fue contado. Reconexión o cambio de equipo no reinicia el cupo. Una visita nueva sí dispone de 2. Catálogo muestra `Forjas disponibles en esta visita: X/2`. Una confirmación, mismas recetas, nombres, encantamientos, desgaste y 2 polvos de blaze. Sonido/partícula al éxito; un fallo cosmético no revierte ni repite la compra.

Revisión de compras desde Desarrollo, solo OP y jugadores conectados: muestra recibo y cada ranura clasificada como antes/después/AJENA. Reintenta únicamente si todas vuelven a valores conocidos, incluida metadata; no genera devoluciones ni borra recibos inciertos. Un objeto ajeno permanece intacto. Restaurar las piezas nativas originales permite reabrir un conflicto conocido. No garantiza reconstruir un objeto perdido ni resolver un diario corrupto; recibos conflictivos de esquema antiguo necesitan revisión específica.

Ensayo instrumentado opcional, solo OP y muestras: pausa después de la primera escritura de inventario. Reconectar o revisar con operador permite completar la mezcla conocida. Volver a armar antes de comprar desarma el ensayo. No existe pausa sobre piezas personales. El registro de última revisión guarda actor, jugador, recibo y hora. La sonda BDS utiliza un contenedor de vagoneta, **no Player**; el ensayo humano es necesario.

## Santuario y límites verificables

Cilindro de radio horizontal 15 y ±15 de altura desde el ancla, solo Overworld, desde construcción hasta finalizar retirada. Bloquea PvP cuando atacante o víctima está dentro. Coste propio de Guadaña no es PvP. Filtro común de habilidades rechaza daño, pulso y campos entre jugadores protegidos. `entityHurt` antes del daño cancela ataques y resuelve propietario del proyectil. Consulta acotada cada 2 ticks (máximo 64 entidades cercanas) retira proyectiles de jugadores y anzuelos que entran.

No se modifica Sports ni se cancela arbitrariamente toda la velocidad del jugador. Los empujes nativos tras cancelar daño, las pociones rápidas entre ticks y fuentes indirectas requieren prueba con dos jugadores. La documentación de [EntityHurtBeforeEvent](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entityhurtbeforeevent?view=minecraft-bedrock-experimental) expone cancelación de daño, sin garantizar cancelación de todo impulso; [EntityDamageSource](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entitydamagesource?view=minecraft-bedrock-stable) expone atacante/proyectil opcionales. Tipos locales `@minecraft/server` 2.6.0 y carga en BDS 1.26.70.3 comprobados, sin API beta añadida.

Continúa protección de NPC, rotura/interacción y filtrado de bloques en explosiones. Se impide iniciar fuego/fluidos/pesca/pociones dentro del santuario y colocar/usar pistones, cubos o fuego en el margen cercano. No equivale a atribuir todos los daños ambientales a un jugador: lava que llegue desde fuera, mecanismos existentes, TNT y empujes de otro addon son límites abiertos. No se afirma inmunidad completa sin ensayo. No se restauran bloques ajenos a ciegas ni se altera el inventario por proteger la zona.

## Cambios y recuperación

Lógica pura: `core/SmithVisit.ts`, `core/EventSchedule.ts`, `core/SmithCamp.ts`, `equipment/ForgePurchase.ts`. Adaptadores: `EventSettings.ts`, `EventSchedule.ts`, `EventMenus.ts`, `SmithPreview.ts`, `Forge.ts`, `Venue.ts`, `Menu.ts`, `main.ts`. Constantes/textos: `config/SmithVisit.ts`, `SmithPreviewMessages.ts`. Las versiones generadas, manifiestos y paquete avanzan juntos. Pruebas nuevas y sondas: ver [evidencias](../../evidencias/0.1.74/README.md).

Rollback funcional: desactivar visitas y automatismos, retirar la visita; el modo manual mantiene el ciclo anterior. Los `.mcaddon` anteriores son inmutables, pero no debe bajar de versión con una visita o compra pendiente; conservar respaldo y resolver antes. No se restaura todo el mundo para deshacer una configuración.

**Pendientes reales:** prueba de recuperación con Player; precisión de santuario/impulsos indirectos; rendimiento de búsqueda real; móvil/multijugador. Crónicas y armaduras no están implementadas. No se abre una nueva decisión sobre el aspecto aprobado.
