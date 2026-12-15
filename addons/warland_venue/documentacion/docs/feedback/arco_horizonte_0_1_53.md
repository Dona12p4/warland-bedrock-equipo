# Arco de Horizonte · laboratorio 0.1.53

**Resultado posterior:** usuario acepta habilidades y forja con encantamientos **Pasa [ind]** en su reporte y pide solo mejorar flecha/tamaño. No individualiza todos los negativos, efectos de todos los encantamientos, dispositivos ni casos multijugador. Esas filas conservan su estado hasta confirmación específica. [Ajuste visual0.1.54](aspecto_arco_0_1_54.md).

**Por validar en cliente.** El usuario autorizó continuar con el arco tras aceptar la prueba breve de la Guadaña. Dagas, forja personal y PvP regional no forman parte de esta entrega. Ningún hito declarado Hecho.

## Resultados anteriores incorporados

- **Pasa [ind]:** prueba breve 0.1.52: ataques al aire, intervalo entre golpes y primer impacto. Confirmación directa; dispositivo de esta prueba no especificado.
- **Pasa [ind]:** al cambiar de arma durante la habilidad, se conserva el gasto y la espera, según reporte del usuario.
- **Falla [ind], pendiente:** al reconectar durante una habilidad de la primera pareja, «Volvió a empezar completa». Debía conservar el tiempo restante. Falta identificar arma, segundos y condiciones exactas; esta entrega no modifica la primera pareja ni declara resuelta la incidencia.
- **Pasa [ind]:** el usuario probó transferencia de **Irrompibilidad y Filo en ambas armas** y confirma que se conservaron. No especifica niveles ni dispositivo. No equivale a validar otros encantamientos, desgaste, corte abrupto ni forja personal. No se le pide repetir ese caso.

## Qué se incorpora

| Función | Implementación |
|---|---|
| Arco | `warland_meteor:horizon_bow`; munición `minecraft:arrow`, carga/disparo nativos, durabilidad384 y encantamientos de arco. Sin daño manual ni una flecha duplicada. |
| Pasiva | Gravedad al25% durante40 bloques de **recorrido acumulado**; restaura el valor real que tenía esa flecha. Seguimiento por propietario nativo + ventana del disparo + origen/dimensión. |
| Anclaje | **Agacharse + Disparar**. Una flecha confirmada reserva14s y cobra12 de durabilidad adicionales al uso nativo. Al impactar crea un campo radio3 durante60ticks (3s a20TPS), con Lentitud I. |
| Campo | Uno por jugador, incluyendo reserva mientras la flecha va en vuelo; no acumula ni rebaja efectos más fuertes/largos. Matar al blanco directo no impide formar el campo. Cada receptor usa el filtro común de combate. |
| Presentación | Textura R1 exportada a32px; cuerda continua y tres estados tensados. Posturas y carga derivadas del arco vanilla con IDs propios. Estela turquesa, aro de Anclaje y cuenta por segundos sobre experiencia. Botón contextual oculto. |
| Forja | Arco vanilla +1 lingote de Luz **de muestra**. Misma validación de encantamientos, nombre y desgaste. Kit ampliado: lanza, hacha, arco,64 flechas,2 lingotes Luz y3 Oscuridad; requiere6 ranuras. Recibos antiguos de4 se conservan. |

La recarga se guarda como expiración absoluta en `warland_venue:cd_horizon_anchor`. Reentrar no crea otra reserva en este código. Las habilidades de la primera pareja no cambian. No hay nuevos interruptores.

Si se dispara agachado durante la recarga, con un campo/flecha activa o sin durabilidad suficiente, el disparo normal continúa sin otro Anclaje ni otro coste. Soltar sin producir flecha no cobra. Cambiar de ranura/pieza antes de confirmar impide cobrar otra arma. Un fallo después de reservar conserva la recarga y avisa; no reembolsa ni reintenta de forma especulativa.

## Recuperación y límites honestos

- **Atribución conservadora:** espera2ticks (aprox.0,1s a20TPS) para reunir spawn/release/owner y detectar ambigüedad. Ese tramo inicial usa gravedad nativa; sí cuenta dentro de los40 bloques. El efecto exacto en trayectorias cercanas y el orden de eventos reales requieren cliente.
- Máximo128 flechas seguidas y64 candidatos recientes. Sin barrido global de flechas cada tick. Campo: hasta16 candidatos cada5ticks. Estela finita cada4ticks. Vuelo activo abandona seguimiento tras600ticks (30s a20TPS), restituyendo gravedad; no reembolsa.
- La gravedad original se registra **antes** de modificarla. Al salir/morir/cambiar de dimensión/cámara se cancela el seguimiento; al recargar una flecha marcada se restaura. No se borra su entidad ni munición. Si otro addon cambió su gravedad después, no se pisa ese valor. Solo se marcan flechas propias confirmadas.
- Campo cancelado al salir/morir/cambiar de dimensión/recarga. Sus aplicaciones duran como máximo6ticks, sin quitar efectos ajenos. Un receptor inválido no cancela los demás. Fuera del campo puede quedar hasta0,3s de la última aplicación.
- No se activa ningún experimento. La sonda carga con la configuración vigente. El tutorial de proyectiles también contiene entidades experimentales que **no** se incorporan aquí.
- **Por confirmar:** render/agarre FP/TP, controles táctiles, orden de eventos del disparo, flechas con efectos, consumo real con Infinidad, efecto de Poder/Llama/Retroceso, creativo con/sin munición y convivencia con otros jugadores. Conservar metadata no demuestra efectos en combate.
- El PvP regional sigue pendiente; se usa el filtro común actual (protecciones generales/cámara/PvP desactivado). La flecha conserva daño nativo, como la primera pareja conserva su golpe nativo.

## Evidencia técnica

**567 pruebas automáticas pasan**, incluidos recorrido de ida/vuelta, dueño equivocado/ausente, ambigüedad, ambos órdenes simulados, impacto inmediato, coste único, cambio de ranura, inventario fallido, campo finito, efecto fuerte, receptor inválido, restauración y recibos antiguos. No sustituyen Minecraft. [Tests](../../evidencias/0.1.53/tests.log).

BDS1.26.62.1 aislado: carga sin errores de contenido/script. Sonda sin Player conserva los7 encantamientos compatibles (Desaparición, Reparación, Infinidad, Llama, Retroceso, Poder, Irrompibilidad), nombre/DP y113/384 de desgaste. Gravedad real **0.05000000074505806 →0.012500000186264515 →0.05000000074505806**; flecha sigue siendo vanilla y válida. [Resultado](../../evidencias/0.1.53/bds_arco_resultado.json). El log incluye el `No targets matched selector` esperado de la comprobación de ausencia de jugadores del harness, no un error del arco.

70JSON /173 archivos;26 nuevos/modificados y147 iguales a0.1.52. Primera pareja y meteorito conservados. [Comparación](../../evidencias/0.1.53/cambios_paquete.json). [Verificación de entrega](../../evidencias/0.1.53/entrega_verificada.json).

Dos revisiones de Codex, solo lectura: se corrigieron alias de geometría de carga, `use_pixel_depth:false` para PNG32, cuerda de reposo, impacto cuyo blanco muere, aislamiento de excepciones por receptor y validador consistente de gravedad. No se atribuye validación en cliente a estas revisiones.

[Vista de las cuatro etapas de carga](../../evidencias/0.1.53/arco_carga.png): estudio2D exportado, **no captura del juego**. Fuente nueva en `models_src/items/weapons/horizon_bow/revision_01/`; revisiones anteriores intactas.

## Instalación

Instalada el03/12 a las21:21. **173 archivos iguales** entre compilado, paquete, aislado y compartido; **1188 archivos protegidos intactos**. Venue0.1.53 y Sports1.10.50 cargados sin errores nuevos; TCP19132 abierto. Respaldo `venue/integracion_servidor/respaldos/20261203_212138_324944191`. SHA `c59bb9af82db0229373099f1959945cfec664eccb507f54c8caec6b5ebb3e2b8`.

## Guion único · un jugador · unos4–6 minutos

Abrir `/warland_venue:menu` → Desarrollo → Laboratorio del Herrero. Si ya había muestras, usar «Repetir muestras» con6 ranuras libres. Sostener el arco de muestra y mejorarlo. Usar objetivos normales en un espacio libre; comparar con arco vanilla del kit anterior o un arco vanilla de prueba. No usar equipo personal valioso.

| Orden | Quién / acción y esperado | Resultado |
|---|---|---|
| 1 | Uno: forjar arco sin encantamientos; entrega Horizonte y cobra1 lingote. FP reposo/carga, disparo corto/completo, regreso y TP breves; cuerda y arma visibles. | [ ] No probado |
| 2 | Uno: en supervivencia, disparo normal contra objetivo y a distancia. Una flecha por disparo; daño/ammo nativos; trayectoria más plana al principio y vuelta a caída normal. | [ ] No probado |
| 3 | Uno: agacharse y disparar al suelo junto al objetivo. Estela/aro turquesa, Lentitud durante3s dentro de radio3; HUD «Disparo de Anclaje: 14s» cuenta hasta listo; coste12 adicional. Reintento no crea otro campo. | [ ] No probado |
| 4 | Uno: impacto muy cercano y golpe que mata al blanco; aparece el campo. Disparar sin flechas y soltar carga: no consume activa. Cambiar de ranura antes de soltar: no cobra otra pieza. | [ ] No probado |
| 5 | Uno: activar, esperar4s, salir y volver pronto. Debe conservar solo lo restante de14s, o estar listo si ya pasó el plazo; no empezar14s otra vez. Sin campo/flecha activa heredados. | [ ] No probado |
| 6 | Uno: segunda muestra con Poder/Irrompibilidad/Llama; forjar, comprobar metadata y efectos reales. Otra con Infinidad y1 flecha: comprobar que no la consume en supervivencia. Comprobar creativo con/sin flechas. | [ ] No probado |
| 7 | Uno, móvil: repetir carga/disparo normal y agachado, cambio de slot y HUD; sin botón contextual extra. Si ya se hizo todo en móvil, no repetir. | [ ] No probado |

**Ampliación pendiente [multi]:** dos tiradores (Horizonte y vanilla), campos simultáneos y PvP desactivado. No se considera validada por el lote individual; se agrupará cuando haya dos jugadores.

Resultados: Pasa / Falla / Rechazo conservador / No probado. Registrar dispositivo, modo, texto exacto y qué había cerca. Textos nuevos (sin códigos de color):
- `[Anclaje listo: Agacharse + Disparar · coste 12 durabilidad]`
- `[Anclaje en vuelo]`, `[Campo de Anclaje: Lentitud I]`
- `[Disparo de Anclaje: Ns]` (N es el entero restante)
- `[Anclaje: durabilidad insuficiente · disparo normal]`
- `[Anclaje ocupado · disparo normal]`
- `[Anclaje no confirmado · avisa al administrador]`
- `[Anclaje: recarga incompatible · avisa al administrador]`

## Fuentes y ajuste

`src/config/HorizonBow.ts` centraliza distancia40, factor.25, campo3/60ticks, recarga14000ms y coste12. Lógica pura en `equipment/HorizonFlight.ts`; eventos/estado en `bedrock/HorizonBow.ts`. `tools/horizon_bow_assets.mjs` genera recursos; `assets.mjs` integra atlas/textos, `verify.mjs` comprueba enlaces. Forja amplía recetas/diario/muestras sin cambiar las dos armas anteriores.

Documentación consultada: [Shooter](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_shooter?view=minecraft-bedrock-stable) y [componente Projectile de Script API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/entityprojectilecomponent?view=minecraft-bedrock-stable). Referencias visuales: [Mojang, commit fijado](https://github.com/Mojang/bedrock-samples/tree/15701fa9c13923f12662984c32c124327e40e3d3/resource_pack), [texture_mesh y use_pixel_depth](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/visualreference/geometry.v1.16.0?view=minecraft-bedrock-stable). No se copia una definición BP de arco vanilla: se ensamblan los componentes documentados y se cotejan capacidades nativas con la sonda.

## Qué sigue

Probar este lote del arco y ajustar lo observado; resolver la incidencia de recarga de la primera pareja antes de cerrar A3. Después, Dagas: comprobar primero deshabilitación temporal del escudo y colisiones del dash. A2 continúa En desarrollo hasta resolver recuperación de forja personal ante corte abrupto; Hito0A continúa pendiente.
