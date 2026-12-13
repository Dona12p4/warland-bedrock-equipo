# R15 · movimiento de la referencia desde 8 s

Nueva revisión para0.1.41. R14 permanece intacta. Solo offsets de ataque FP/TP: cruce lateral, inclinación y remate bajo. Reposos, arte y cooldown conservados.

- [Config](barrido.config.json), [cálculo](calcular_barrido.py), [claves](barrido.json).
- [Modelo](guadana.bbmodel), [copia para Blockbench4](guadana_blockbench4.bbmodel), [exportación](void_scythe.animation.json), [hashes](exportacion.json).
- [Informe, estudio y prueba](../../../../docs/disenos/movimiento_referencia_0_1_41.md).

Duración única: SCYTHE_ATTACK_SECONDS en addon/tools/equipment_assets.mjs. Ejecutar calcular_barrido.py, reemplazar clips attack en el modelo con estas claves (snapping100), exportar con el MCP de Blockbench, actualizar hashes y compilar. No editar R14 ni paquetes publicados. Por validar en cliente.
