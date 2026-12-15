# Dagas de Sombra · lote 0.1.55

**Feedback posterior:** `Arma.mp4` muestra recarga/invisibilidad sin desplazamiento y una sola daga; Falla [ind] en dash y pareja visual. Corrección en [0.1.56](dagas_dash_pareja_0_1_56.md). Los demás casos no se dan por confirmados.


**Ataque/forja/Paso Umbrío Por validar; pasiva Por hacer.** El usuario autoriza continuar con Dagas tras aceptar el Arco. Aprueba daño base6, cadencia0,35s, durabilidad1561, encantamientos de espada, sin penalización de armadura, y diferir la pasiva de escudo hasta probarla con dos jugadores.

## Alcance

- Un ítem `warland_meteor:shadow_daggers`. Golpe y movimiento nativos; pausa de ataque0,35s desde una sola constante del generador. El adaptador reutiliza `AttackCooldown`: reserva al atacar al aire o acertar, sin añadir daño ni barrido. Se mantienen las reglas nativas de armadura, críticos e invulnerabilidad entre impactos; cadencia rápida no promete daño cada siete ticks.
- Paso Umbrío: Usar, desplazamiento horizontal hasta4bloques, Invisibilidad1s, recarga10s persistente y cuenta regresiva encima de experiencia. Trayecto en ocho pasos de máximo0,5bloques; movimiento externo no concede más desplazamiento. Sin quitar controles ni romper bloques. Cambio de arma/ranura, muerte, cámara o salida interrumpen el trayecto; la recarga queda registrada antes de moverse. No se reanuda el dash al reconectar.
- Forja desde cero: dos palos y dos lingotes de Oscuridad de muestra. Entrega al final, reutilizando una pila consumida o un hueco real. Los null filtrados que representan equipo personal nunca autorizan sobrescribirlo. Recibos anteriores de4/6ranuras siguen aceptados; nuevo kit requiere7, incluye2palos y5lingotes de Oscuridad para Guadaña+Dagas. No abre la forja personal ni promete atomicidad en disco.
- Arte derivado del diseño R1 aprobado: una daga visible en la mano principal, sprite32×32 y swing vanilla. No ocupa la secundaria ni duplica golpes. Partícula violeta propia y finita. [Fuente y vista](../../models_src/items/weapons/shadow_daggers/revision_01/README.md).

## Viabilidad y límites

Hecho documental: `minecraft:cooldown` admite categoría string y tipo attack desde1.21.130; BP mantiene1.26.20. El servidor determina la pausa real desde `cooldownTicks`; `swing_duration` y duración salen de la misma constante. [Mojang](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_cooldown?view=minecraft-bedrock-stable).

Hecho documental: `checkForBlocks` comprueba el destino y `keepVelocity` conserva velocidad. Por eso se comprueba además todo el volumen barrido antes de cada paso. La API **no documenta conservación de la distancia de caída**: el caso aéreo/precipicio necesita cliente. No se modifica Y, no se da Caída Lenta y no se promete salvar caídas. [TeleportOptions](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/teleportoptions?view=minecraft-bedrock-stable).

El corredor es conservador: losas, escaleras, vallas, puertas y bloques desconocidos se consideran obstáculos completos; hierba, flores conocidas y líquidos no. No carga chunks para desplazar al jugador. Agua y lava no otorgan inmunidad. Movimiento, sensación de fluidez y alcance efectivo requieren PC/móvil.

Hecho de sonda BDS: escudo tiene `minecraft:cooldown`, categoría `minecraft:shield`,100ticks. No había Player en esa sonda, por lo que **no acredita bloqueo ni aplicación de una recarga de30ticks**. La pasiva no está conectada ni usa heurísticas de postura/ausencia de daño. [Registro](../../evidencias/0.1.55/sonda_escudo.log).

## Guion único

Preparación: mundo de pruebas, preferiblemente Supervivencia; anotar dispositivo, versión, modalidad de control y qué había cerca. `/warland_venue:menu` → Desarrollo → Laboratorio del Herrero → entregar/repetir muestras (7ranuras vacías). Sostener los palos marcados e interactuar con el Herrero. No usar equipo personal para este lote.

Resultados admitidos: **Pasa / Falla / Rechazo conservador / No probado**. Copiar el texto exacto si hay aviso inesperado. Un jugador primero; el escudo requiere un segundo jugador y permanece sin pasiva hasta otra autorización tras evidencia.

| Caso y orden | Participantes | Esperado | Resultado |
|---|---|---|---|
| 1. Forjar con palos marcados | 1 | Cobra2palos+2Oscuridad, entrega1Dagas al confirmar; cancelar no cobra | No probado |
| 2. Aspecto FP/TP y espada encantada | 1 | Daga violeta, agarre legible; mesa/yunque admite encantamientos de espada; no ocupa secundaria | No probado |
| 3. Ataque al aire, a criatura y toques rápidos | 1 | Pausa0,35s también sin impacto; no daño añadido ni objetivos secundarios | No probado |
| 4. Usar en pasillo libre y mantener pulsado | 1 | Hasta4bloques horizontal, Invisibilidad1s, motas violetas; no se relanza al mantener; HUD10→0s | No probado |
| 5. Pared, esquina, valla/puerta, límite de chunk | 1 | Frena antes del obstáculo; no lo atraviesa ni rompe; destino descargado se rechaza | No probado |
| 6. Agua, aire y borde bajo seguro | 1 | No atraviesa sólidos, conserva gravedad; registrar caída/daño y distancia real, sin asumir inmunidad | No probado |
| 7. Cambiar ranura durante el dash; reconectar con recarga | 1 | Trayecto se corta; conserva vencimiento, no reinicia10s ni repite movimiento | No probado |
| 8. Invisibilidad anterior larga | 1 | No se acorta ni se elimina al terminar el dash | No probado |
| 9. Escudo activo | 2 | En este lote conserva bloqueo vanilla, sin pasiva; registrar golpe frontal bloqueado, vida y sonido | No probado |

Textos de la forja: `[Venue] Forja completada: Dagas de Sombra.`; `[Venue] Faltan materiales de muestra para esta forja. No se ha cobrado nada.`; `[Venue] Deja una ranura vacía para las Dagas o usa pilas exactas de dos materiales. No se ha cobrado nada.` HUD (sin códigos de color): `Paso Umbrío · 10 s`, `Paso Umbrío · Listo · Usar`, `Paso Umbrío: camino bloqueado.`, `Paso Umbrío interrumpido.`, `Paso Umbrío no disponible.` y `Baja de la montura para usar Paso Umbrío.` Los avisos breves pueden compartir línea con la recarga.

## Escudo: prueba posterior, sin habilitar ahora

Dos jugadores en zona donde PvP esté permitido: objetivo con escudo, atacante con Dagas. Comparar frontal bloqueado, sin bloquear y golpe lateral; registrar daño, eventos y estado del escudo. Solo una sonda controlada posterior comprobará `startItemCooldown('minecraft:shield',30)` y recuperación tras1,5s, respetando una recarga previa mayor. La API expone la operación, pero `entityHitEntity` no aporta un indicador de bloqueo. No inferirlo de agacharse ni ausencia de daño. [Player](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/player?view=minecraft-bedrock-stable), [evento](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entityhitentityafterevent?view=minecraft-bedrock-stable).

## Comprobación técnica

600tests pasan. BDS aislado confirma categoría propia,7ticks,1561durabilidad y compatibilidad simultánea con Filo V, Irrompibilidad III, Reparación I, Botín III, Empuje II y Aspecto Ígneo II. Un armor_stand permite comprobar AABB en coordenadas del mundo, corredor y destino nativo; no equivale al Player. Carga final sin sonda y sin errores de contenido/script.178archivos/72JSON,17nuevos o modificados y161idénticos a0.1.54. [Evidencia](../../evidencias/0.1.55/README.md).

## Pendientes que este lote no cierra

Pasiva de escudo, forja con equipo personal ante cierre abrupto, incidencia de recarga completa al reconectar con la primera pareja y PvP regional/Hito0A. Ningún hito Hecho. El Arco y la primera pareja conservan sus confirmaciones parciales anteriores.

Instalada en el servidor compartido: Venue0.1.55 y Sports1.10.50 cargados, TCP19132 abierto, sin errores nuevos de contenido/script. **178archivos idénticos** entre compilado/paquete/aislado/compartido; **1504protegidos intactos**. Respaldo `venue/integracion_servidor/respaldos/20261203_221038_9635999`. SHA `9081a0ad1eb4fbf3fa30f39940d21d69ad124642443e8bfb2add44efca0cebd1`.
