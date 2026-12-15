# Incidencia previa · recuperación bajo agua

Descubierta durante comprobaciones de0.1.24. **Falla** la comparación de volumen después de reiniciar BDS durante colocación parcial bajo agua. No atribuir validación completa a ese caso.

Datos: recipiente artificial con pared de piedra enX16. Tras rollback, al menos ocho posiciones X16,Y229–230,Z-7..-4 presentan agua donde la copia anterior mantiene piedra. Se comprueba tanto la copia posterior como el mundo original. [Diagnóstico nativo](../../evidencias/0.1.24/auditoria/diagnostico_agua_cargada/diferencias.json). Los ocho puntos son una muestra, no el conteo total. La referencia pura del harness no incluye esa pared en su lista de447destinos; no se ha demostrado la causa de esa discrepancia con el mundo real.

Control: se reinstala **0.1.23 publicada** exclusivamente en Venue Smoke y se repite el caso `restart` bajo agua. La comparación vuelve a fallar: [control anterior](../../evidencias/0.1.24/auditoria/baseline23/bds_fluid_handoff_resultados.json), [log de recarga](../../evidencias/0.1.24/auditoria/baseline23/bds_impact_formation_reinicio_restart.log). Por tanto, la diferencia también existe con la versión previa; no prueba que el ajuste visual0.1.24 la cause. Los módulos de transacciones, persistencia, fluidos, corredor y forma permanecen idénticos entre ambas versiones.

El primer proceso0.1.24 se interrumpió con código143 durante la recuperación; se conservan sus archivos, y la continuación sobre el mismo mundo vuelve a observar la diferencia. El control0.1.23 posterior usa un reinicio limpio completo, por lo que no depende de aquella interrupción.

Estado: **Por hacer**, investigación acotada de diario real frente a pared del recipiente y referencia del harness; no corregido en el lote visual. Antes de declarar validada la recuperación acuática se debe explicar/corregir la diferencia y repetir este caso. Hito0A no cerrado. Los ensayos sólo modifican el mundo aislado; no se inició ningún impacto compartido ni se alteraron Sports/Garra.
