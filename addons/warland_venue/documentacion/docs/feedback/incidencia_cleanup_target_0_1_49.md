# Incidencia cleanup-target · meteor_132 · 0.1.49

**Recuperado técnicamente el 3 de diciembre de 2026; reintento en cliente Por validar.**

## Evidencia y causa

A las 18:02:20, Venue 0.1.48 se bloqueó con `Estado persistente incompatible o corrupto. No se ha reiniciado ni borrado. Error: cleanup-target`. El servidor seguía activo. [Log previo](../../evidencias/0.1.49/incidente_previo.log).

La ruta de recolocación de fragmentos podía asignar simultáneamente `restoreOnCleanup: true` y `cleanupTarget: agua/lava`. La primera instrucción ya significa recuperar el líquido original; la segunda corresponde a dejar líquido sobre un suelo sólido excavado. El validador rechaza esa combinación deliberadamente. Reproducido antes de cambiar código en una ladera `y=floor(x*1.5)` con líquido bajo y=0: fragmento relativo (-2,0,-5), 784 celdas de plan. Agua y lava fallan con el mismo mensaje al validar/guardar. [Regresión anterior](../../evidencias/0.1.49/regresion_antes.log), [celda contradictoria](../../evidencias/0.1.49/reproduccion_plan.json).

La corrección en `FracturedScenePlan.ts` deja **una sola política por celda**: si originalmente había líquido, restaura `before`; solo asigna `cleanupTarget` cuando antes no había líquido y el cráter lo necesita. No se relaja `Rules.ts`, no se omiten contenedores, no se reinterpreta el plan de eventos guardados y no se cambia geometría/materiales/cantidad de núcleos. Se añade una línea de diagnóstico de recuperación, únicamente cuando Diagnóstico ya está activado.

## Recuperación del servidor

Actualización automática con respaldo previo del mundo; no se vaciaron DynamicProperties ni se restauró una copia antigua del mundo. El arranque leyó el registro original de `meteor_132`:

- Fase `survey`, centro (-73,63,503).
- Cero celdas, `hadWrites=false`, `hadImpact=false`.
- La validación del plan falló antes de escribir el nuevo diario y antes de iniciar destrucción/caída.
- Recuperación normal → `Cancelación terminada. Terreno previo recuperado en las celdas propias.`
- Consulta de consola de solo lectura `/warland_venue:estado` → **`Sin evento activo.`**

[Registro de recuperación](../../evidencias/0.1.49/recuperacion_compartida.log), [resumen](../../evidencias/0.1.49/recuperacion_compartida.json). Esto acredita que este evento no había comenzado a escribir terreno; no pretende validar todos los casos de custodia de inventario de Player.

## Comprobaciones

- **531 tests pasan**, incluidos planes de ladera con agua/lava, escritura/lectura del diario, 24 núcleos y elección correcta de retirada/rollback. Los planes anteriores de caracterización siguen iguales.
- BDS aislado: fixture de ladera mojada → `ready` → caída/construcción → `sealed` → limpieza terminada. Segundo arranque confirma `Sin evento activo.` y ausencia de ambas entidades visuales. [Resultado](../../evidencias/0.1.49/bds_ladera_agua_resultado.json), [ciclo](../../evidencias/0.1.49/bds_ladera_agua.log), [cierre](../../evidencias/0.1.49/bds_ladera_agua_cierre.log).
- El primer montaje de la fixture intentó escribir antes de cargar los chunks: descartado, se añadió espera comprobada. El runner del ciclo completo esperaba una frase antigua de limpieza y agotó la espera pese a que el log confirmó el final; corregido el patrón y comprobado el cierre en un segundo arranque. No se ocultan esos fallos de arnés ni se confunden con fallos del addon.
- 63 JSON / 158 archivos; cinco archivos de paquete cambian, 153 iguales a 0.1.48. Scripts de armas, Caída Lenta 30 ticks, RP y stats de armas intactos. [Comparación](../../evidencias/0.1.49/cambios_paquete.json).
- 158 archivos iguales entre compilado, paquete, aislado y compartido; 1179 archivos protegidos intactos. Sports 1.10.50 carga junto con Venue sin errores nuevos; TCP 19132 abierto. [Verificación](../../evidencias/0.1.49/entrega_verificada.json).

## Reintento breve

Una persona: volver a entrar con 0.1.49 y lanzar un meteorito aleatorio desde Desarrollo. Esperado: termina preparación, cae y puede limpiarse; no aparece `cleanup-target`. Si toca otra zona, la prueba comprueba el flujo general, no reproduce por sí sola la ladera de la regresión. Registrar dispositivo, coordenadas, aviso literal y terreno cercano.

| Caso | Resultado |
|---|---|
| Reintento aleatorio y limpieza en cliente | [ ] No probado |

No hay nuevos interruptores. Versiones anteriores inmutables; ningún hito declarado Hecho. Fuente nueva de regresión: `addon/tests/fragment_liquid_cleanup.test.js`. Runner nativo reutilizable: `addon/tools/smoke_fragment_liquid.py` (solo Venue Smoke).
