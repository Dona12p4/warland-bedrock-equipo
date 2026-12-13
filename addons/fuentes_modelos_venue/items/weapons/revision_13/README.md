# R13 · ataque vertical aditivo

[Modelo](guadana.bbmodel) · [Blockbench4](guadana_blockbench4.bbmodel) · [Exportación](void_scythe.animation.json) · [Hashes](exportacion.json). [Cálculo reproducible](calcular_golpe.py), claves normalizadas en `golpe.json`.

Reposos íntegros deR12/fino84. Clips `attack_first_person` y `attack_third_person` contienen deltas de rotación, sin traslación/escala. El generador de recursos asigna `anim_time_update` desde la fase nativa pública del jugador. En Blockbench se muestrean como clips de longitud1; en juego esa unidad es progreso de golpe, no1segundo.

[Alcance, fuentes, límites y prueba](../../../../docs/disenos/animaciones_habilidades_0_1_39.md). R12 queda de respaldo. Geometría y textura intactas. **Por validar en cliente.** Para previsualizar la suma de reposo+ataque, usar el estudio de evidencia0.1.39, no el delta aislado.
