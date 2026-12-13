# R20 · barrido TP compensado

Solo cambia ataque TP. FP y reposos de R19, reloj aceptado, geometría y arte exactos. [Informe, límites y prueba](../../../../docs/disenos/tercera_persona_guadana_0_1_45.md).

`calcular_barrido.py` calcula el plano TP delante del jugador; `compensacion_tp.mjs` emite la inversa del ataque de brazo y conserva agarre. `guadana.bbmodel` contiene las claves TP y referencias Molang del agarre, exportadas a `void_scythe.animation.json`. `reloj.mjs` sigue idéntico a R19. `guadana_blockbench4.bbmodel` es copia compatible. El generador inyecta los cálculos del attachable y verifica hashes. No repintar ni modificar R19.

511 pruebas del addon/6 de fuente pasan; R20 en0.1.45 Por validar en cliente. La compensación Molang necesita el attachable; el visor aislado de Blockbench no reproduce el brazo vanilla automáticamente.
