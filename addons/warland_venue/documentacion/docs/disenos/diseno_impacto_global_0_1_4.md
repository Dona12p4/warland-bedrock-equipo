# Impacto y cámara global · candidato 0.1.4

Estado: En desarrollo; comportamiento en cliente Por validar. Alcance autorizado expresamente en conversación el 01/12/2026: más altura, cámara automática y fluida, audio distante atenuado, impacto con ocupantes, empuje y daño letal según distancia, en una sola actualización. Confirmación posterior: cámara a cualquier distancia en Overworld; Nether/End reciben aviso. La cámara deja de requerir sesión personal. No se cambia el addon Sports ni sus reglas.

## Evidencia y decisiones de implementación

Vídeo `evidencias/feedbcak camara.mp4`: 41,533 s, 1920×1080 a 60 fps. El contacto general y capturas muestran cámara durante la caída sobre 24–28 s y vista normal del jugador desde 30 s; se conservan como evidencia. No se extrapola aprobación general. La falta de fluidez es el reporte actual del usuario. [Auditoría](../../evidencias/revision_feedback_camara/auditoria_ayudante.md).

- Ruta nueva `impactV3`, ON para este lote solicitado; OFF conserva el comportamiento anterior. `presentationV2`, cámara, empuje y diagnóstico permanecen separados. No se retiran interruptores ni se activa PvP general. El evento fija su variante al iniciarse.
- Altura nominal +120 bloques, contacto a 60 ticks (3 s), asentamiento R3 conservado mediante remapeo de su reloj. Ajustar altura al techo permitido sin elevar la parcela ni atravesar el mundo. Arte R3 original intacto. Duración total de cámara limitada y retorno robusto conservado.
- Cámara global de Overworld sin sesión ni filtro de distancia, con interpolación nativa entre orientaciones. Preset propio basado en `minecraft:free` con el comportamiento remoto heredado. Cargar parcela/cámara antes de iniciar. Personajes permanecen en su dimensión/posición, salvo salida de seguridad si están en el volumen de construcción. Muerte, daño, desconexión, cancelación y recarga devuelven la cámara. Nether/End: anuncio mundial, sin cámara cruzada.
- Sonido hasta 160 bloques, atenuación continua por distancia física al impacto, independiente de que la cámara sea global. No hay explosión destructiva. Fuera de alcance se ve la toma sin sonido local del impacto; no se convierte la cámara en altavoz mundial.
- Caída visual no se cancela por jugadores, criaturas ni objetos. En el contacto se aplica el efecto radial una vez; la construcción evacua ocupantes de su volumen hacia un borde comprobado antes de escribir. Los objetos se trasladan como entidades existentes: no se borran ni regeneran sus stacks. Si un traslado concreto es imposible, se pausa la escritura afectada con aviso, sin aplastar. Cancelación/rollback conserva la espera segura.
- Daño implementado: máximo 40 puntos en el centro, cuadrático hasta 0 a 24 bloques, sujeto a mitigación nativa y modos de juego. Puede matar a jugadores sin protección cerca del centro. Empuje radial real y acotado; no se sustituye por una animación. La cinemática no vuelve inmune al golpe del meteorito.
- La protección de inventario se limita al golpe propio de Venue; no se habilita la custodia regional/PvP todavía. Preparar propiedades nativas reversibles en inventario, armadura y mano secundaria antes de `applyDamage`, confirmar preparación y conservar registro previo persistente. Nunca restaurar copias de objetos. Restaurar flags originales del superviviente y, tras muerte real, al reaparecer/reentrar. Cursor y casos que no puedan protegerse de forma comprobable omiten el daño de ese jugador y lo avisan; la caída continúa. Tótem consumido legítimamente no se repone. Detalle final sujeto a auditoría de API y pruebas.

## Recuperación y prueba del lote

Diario de bloques previo sin reordenar operaciones persistidas. No repetir daño tras reinicio: fase de contacto persistida antes del efecto, sin reintento de recompensas ni golpe. La preparación incompleta vuelve a rollback. Custodia del golpe independiente del diario del cráter; no borrar su registro ante fallo. Restauración de flags no crea ni elimina ítems y no cambia `keepInventory` o `pvp` globales.

Comprobar con pruebas de lógica/adaptadores: migración de estado, alcance sonoro, duración y retorno global de cámara, ocupantes, curva de daño, preparación fallida, tokens/banderas, tótem, recuperación y ausencia de golpes repetidos. BDS aislado: caída ocupada, traslado de objetos/mobs, cancelación, reinicio, V2 anterior y carga de recursos. Un BDS sin cliente no acredita inventario real de jugador, render remoto ni suavidad. La ronda humana única añadirá muerte con objetos de prueba (incluidos equipo y contenedor), observador lejano y retorno; sin afirmar esos resultados antes de recibirlos.

## Fuentes verificadas

- Camera System Introduction: https://learn.microsoft.com/en-us/minecraft/creator/documents/CameraSystem/CameraCommandIntroduction?view=minecraft-bedrock-stable
- ContainerSlot (keepOnDeath, lockMode, lore): https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/containerslot?view=minecraft-bedrock-stable
- PlayerCursorInventoryComponent: https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/playercursorinventorycomponent?view=minecraft-bedrock-stable
- Tipos locales fijados `@minecraft/server` 2.6.0: no escribir desde eventos restringidos. La existencia de las APIs no acredita conservación nativa de todos los metadatos al morir.

## Ítems ambiguos

La nueva autorización sustituye la sesión manual P3 y el laboratorio sin daño para el golpe propio; no deroga la conservación de inventario P1 ni autoriza gamerules globales P2. No se amplía automáticamente la política PvP regional, el calendario o el terreno admisible. Experiencia al morir y prioridades entre cinemáticas de otros addons no se dan por validadas.


## Cierre técnico y límites del candidato

La cámara usa segmentos interpolados de 0,2 s cada cuatro ticks. No se activa el experimento que exige la animación spline nativa. La propiedad explícita `extend_player_rendering` fue rechazada por el esquema del BDS 1.26.62.1: se conservó el log y se retiró del preset. Se hereda `minecraft:free`, cuya entrega 1.20.80 documenta el envío de chunks/actores alrededor de cámaras lejanas. Carga y suavidad del cliente remoto siguen Por validar. El cuerpo del jugador no se teletransporta para la toma.

La custodia guarda banderas originales y lore estructurado en un Journal propio por jugador. Usa marcador de lore y bloqueo temporal de ranura; comprueba inventario completo y equipo otra vez justo antes del golpe. El cursor no se copia ni borra; maldiciones inciertas y lore lleno omiten ese golpe. La recuperación busca tokens, no reemplaza objetos por su antigua ranura. Un tótem consumido no se repone; un objeto ausente o token duplicado conserva incidencia y registro. No se promete resolver cambios simultáneos de otro addon a una misma bandera.

La consulta de ocupantes excluye visuales y usa 32 resultados como máximo; una consulta saturada nunca prueba que el volumen esté vacío. Se trasladan hasta ocho entidades por tick, a suelo comprobado y mediante teleport con colisión comprobada. El presupuesto de lecturas/escrituras de bloques sigue en 32 por tick. Vehículos/pasajeros y cuerpos demasiado grandes necesitan comprobación en cliente; si no pueden salir, se espera sin escribir. El impulso lleva un marcador persistente que cancela solo la caída resultante hasta aterrizar; no deja invulnerabilidad general fuera del evento.

Nuevos mundos: cámara, empuje e Impacto V3 ON por las instrucciones actuales; evento/excavación/reducido/diagnóstico OFF. Mundos existentes: se añade V3 ON si faltaba y se conservan los demás ajustes. Eventos anteriores mantienen su ruta fijada. V3 usa la presentación V2 derivada aunque el interruptor V2 esté OFF; apagar V3 recupera la selección anterior.

[Guion humano único](../pruebas/PRUEBA_IMPACTO_0_1_4.md). La parte de muerte/respawn requiere cliente real. No se declara superado el hito 0A ni aprobado el PvP regional.
