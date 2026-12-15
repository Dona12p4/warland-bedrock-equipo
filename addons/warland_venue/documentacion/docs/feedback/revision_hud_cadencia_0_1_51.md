# HUD ausente y cadencia de Guadaña · 0.1.51

> Resultado posterior: el usuario confirma HUD y separación de golpes «ya esta bien las dos cosas»: **Pasa [ind]**. [Ampliación al aire0.1.52](ataque_general_guadana_0_1_52.md). No valida automáticamente todos los subcasos del guion.


**Por validar en cliente.** Petición del usuario y aclaración expresa: corregir golpes dentro de los **0,70 s**, no prohibir el ataque normal durante los 14 s de Marchitamiento. Sin nuevos interruptores. No se declara ningún hito Hecho.

## Evidencia y diagnóstico

`Arma.mp4` actualizado: 35,816699 s, 1920×1080, 60 fps. [Huella y muestreo](../../evidencias/0.1.51/video.json), [resumen 0–33 s](../../evidencias/0.1.51/resumen.jpg), [detalle 9–14,75 s](../../evidencias/0.1.51/golpes.jpg).

- **HUD 0.1.50: Falla [ind]**, por reporte y vídeo. No se ve el contador al sostener las armas. Consulta de consola de solo lectura `tag @a list` a las 20:09:19 confirma la etiqueta `warland_blue`. El código de Venue excluía cualquier etiqueta roja/azul, incluso fuera de cancha. Esa condición explica el silencio del HUD. No se elimina la etiqueta ni se modifica Sports.
- **Cadencia 0.1.50: Falla [ind] por reporte del usuario**, quien concreta «Golpes demasiado seguidos: corregir el intervalo de 0,70 s». El vídeo muestra golpes al comerciante y llamas, pero no permite atribuir cada pérdida de salud a principal/secundario ni medir exactamente su instante servidor. El código dependía exclusivamente del cooldown nativo: no había un guard de daño entre golpes. Se activa el plan B de script y se comprueba la separación del daño en servidor.
- ~20 s: aviso de drenaje interrumpido al cambiar de arma. Corresponde a la regla de abortar sin carga; no se reembolsa vida ya cobrada. No se cambia esta mecánica.
- La confirmación previa de funcionamiento general en móvil se conserva con ese alcance. Dispositivo/esquema de control de esta grabación no especificados.

## Corrección

### Mensaje sobre experiencia

`ownsHud` ya no confunde equipo con partido activo. Solo se escribe al sostener Lanza/Guadaña, y se sigue cediendo durante cámara de meteorito. Texto actualizado al cambiar el segundo/estado; renovación cada **20 ticks** para evitar que el mensaje de reposo desaparezca. La renovación no repite el sonido de «listo». Recargas de habilidad 12/14 s y drenaje/carga visibles juntos, sin enviar segundos al chat.

Con un ítem de Sports u otro ítem no se siguen escribiendo mensajes de armas. Sin cambios en datos, equipos o marcadores de Sports. **Límite:** si se sostiene un arma Venue dentro de un partido activo, ambos addons podrían escribir actionbar; esta entrega no introduce un árbitro global ni afirma validada esa coexistencia. La etiqueta sola ya no oculta mensajes fuera de cancha.

### Separación real de golpes

- `AttackCooldown.ts`: guard puro por jugador, no por objetivo, copia o ranura. Reserva antes de que el motor aplique daño principal de Guadaña. Un intento antes del vencimiento se cancela con `entityHurt.before.cancel`; no se cura daño ya recibido ni se aplica daño manual adicional.
- Duración leída del componente `minecraft:cooldown.cooldownTicks`: **14 ticks = 0,70 s a 20 TPS**, generado desde la única constante `SCYTHE_ATTACK_SECONDS=0.70`. No se duplica duración/categoría en otra configuración. TPS bajos alargan el tiempo real igual que la cadencia por ticks del motor.
- Un intento rechazado no prolonga la espera. Misma categoría nativa `warland_venue:void_scythe_attack`. Tras un golpe confirmado se llama `startCooldown(player)`; si el cliente no lo respeta, el guard del servidor sigue rechazando daño adicional dentro del intervalo.
- Dos secundarios de 4 de daño conservados con permisos de un solo consumo durante cada `applyDamage` propio. Otro principal contra uno de esos objetivos, incluso en el mismo tick, no hereda el permiso. El filtro de objetivos permanece igual.
- Marchitamiento, coste de cuatro pagos, recarga 14 s, golpe imbuido, daño base y hitbox no cambian. La Lanza, otros ítems y causas de daño como Wither o el sacrificio no entran en el guard.
- Una cancelación ajena ya indicada no reserva. Si un guard posterior cancela un intento reservado, como medida conservadora se pierde esa ventana corta; nunca se fuerza daño contra la cancelación. Reserva en memoria, podada al vencer: un cambio de slot/copia o salida inmediata no la borra. Un reinicio del servidor no conserva esta ventana subsegundo; las recargas largas sí mantienen sus DP.
- No se alteran modelos, poses, animaciones, textura, UV, encantamientos ni estadísticas. Los ítems BP son idénticos a 0.1.50. Esta corrección limita daño; no atribuye al test automático una validación de input o de reinicio visual de animación.

## Comprobaciones técnicas

**542 tests pasan.** Casos nuevos del guard y adaptador: mismo tick/13 ticks rechazados; tick14 permitido; spam no prolonga; jugadores independientes; cambio de copia/ranura/objetivo y reconexión inmediata; cancelación ajena; fallo de startCooldown no abre el guard; secundarios y golpe imbuido conservados. Caso de HUD reproduce `warland_blue`/`warland_red` y comprueba contador visible, preservación de etiquetas y cese de escrituras al cambiar a balón. [Tests](../../evidencias/0.1.51/tests.log).

Sonda nativa BDS 1.26.62.1 **sin Player**: lectura de componente 14 ticks también dentro de before-event; daño aceptado al inicio; dos secundarios autorizados; daño rechazado en mismo tick, +1 y +13; permitido en +14; salud de cada objetivo cotejada. Confirma que before-event se ejecuta dentro de `applyDamage`, necesario para los permisos secundarios. [Resultado y límites](../../evidencias/0.1.51/bds_cadencia_resultado.json), [log](../../evidencias/0.1.51/bds_cadencia.log).

La primera sonda falló al leer `cooldownTicks` de un componente obtenido desde un ItemStack temporal. Se corrigió la sonda reteniendo el ItemStack, como hace el adaptador; su log se conserva. No era una validación fallida ocultada ni una modificación publicada. No se ejecutó `startCooldown(Player)` ni HUD con jugador en el ensayo aislado: pendientes de cliente.

Build: 63 JSON / **159 archivos**. Frente a 0.1.50: cinco archivos modificados y un módulo nuevo; 153 idénticos. [Comparación](../../evidencias/0.1.51/cambios_paquete.json), [build](../../evidencias/0.1.51/build.log). Fuentes anteriores en `evidencias/0.1.51/respaldo_fuentes/`; paquete previo inmutable.

## Instalación

Instalada el 03/12 a las 20:17. **159 archivos iguales** entre compilado, paquete, aislado y compartido; **1183 protegidos intactos**. Sports 1.10.50 y Venue 0.1.51 cargados sin errores nuevos; TCP 19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_201749_980611334`. SHA `1a308069e3d094bd5de7df66538257c7daf0d3a4c27baed91b27c2b75d6fda6e`. [Verificación](../../evidencias/0.1.51/entrega_verificada.json).

## Prueba breve · un jugador

Usar armas existentes; sin repetir las pruebas del meteorito. Un objetivo con suficiente vida, sin Fuego ni Marchitamiento para distinguir daño directo de daño periódico.

| Orden | Acción / esperado | Resultado |
|---|---|---|
| 1 | Sostener ambas armas: aparece el aviso sobre experiencia, aunque se conserve equipo azul/rojo. | [ ] No probado |
| 2 | Activar Pulso/Corte: cuenta 12…1 / 14…1; drenaje/carga y tiempo visibles; no segundos en chat. | [ ] No probado |
| 3 | Clics/toques rápidos con Guadaña: no produce otro daño principal antes de 0,70 s; tras la espera vuelve a dañar. Cambiar de objetivo/copia no evita la espera. | [ ] No probado |
| 4 | Golpe válido con dos objetivos próximos: mantiene secundarios; cargar Corte y golpear todavía aplica Wither al principal. | [ ] No probado |

Resultados: Pasa / Falla / Rechazo conservador / No probado. Si falla, texto exacto, dispositivo, esquema de control, coordenadas y qué había cerca. HUD y cadencia del cliente todavía Por validar.

## Fuentes y archivos

[EntityHurtBeforeEvent.cancel](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entityhurtbeforeevent?view=minecraft-bedrock-stable) · [ItemCooldownComponent](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/itemcooldowncomponent?view=minecraft-bedrock-stable) · [Cooldown de ítem](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_cooldown?view=minecraft-bedrock-stable). Contraste con tipos locales API2.6.0 y sonda nativa descrita.

Fuentes: `addon/src/bedrock/Equipment.ts`, `addon/src/config/Equipment.ts`, nuevo `addon/src/equipment/AttackCooldown.ts`; tests `equipment_adapter` y `attack_cooldown`; sondas `tools/native_attack_cooldown.mjs` y `tools/smoke_attack_cooldown.py`; versión package/lock y generada. Sin cambios al generador de arte ni a los JSON de ítems.
