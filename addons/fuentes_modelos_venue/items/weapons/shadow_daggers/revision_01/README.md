# Dagas de Sombra · revisión 01

Fuente: `venue/previews/armas/revision_01/fuentes/dagas_de_sombra.png`, diseño aprobado. `python exportar.py` separa la primera daga del dibujo mediante su alfa y la exporta por vecino más próximo a un lienzo de 32×32. Conserva los colores de la fuente; no genera otro diseño. `procedencia.json` fija el hash de entrada, recorte y salida.

Para este lote se muestra **una daga en la mano principal**, con `minecraft:hand_equipped` y el movimiento de herramienta nativo. Es un único ítem: no ocupa la mano secundaria ni duplica golpes. No introduce attachable, geometría o animaciones propias. El tamaño visible es 26×25 texeles de 32; equivale nominalmente a 13×12,5 unidades sobre una herramienta de 16 unidades. El encuadre final y los controles requieren prueba en cliente.

El generador `venue/addon/tools/daggers_assets.mjs` contiene una sola duración `DAGGERS_ATTACK_SECONDS = 0.35`, usada en `minecraft:cooldown` de tipo `attack` y `minecraft:swing_duration`. Categoría propia: `warland_venue:shadow_daggers_attack`. Su componente de uso es `warland_venue:shadow_daggers`, sin botón contextual móvil. La habilidad y su recarga persistente pertenecen al adaptador de Bedrock, no a este arte.

Partícula propia finita `warland_venue:shadow_step`: reutiliza la textura de estela ya existente, sin modificarla. Ocho motas violetas por emisión, vida de 0,3 s. No modifica efectos de otras armas.

Durabilidad 1561, encantamientos de espada, daño de componente 5 (daño total base esperado 6 incluyendo el punto nativo; Por validar en cliente). Sin `digger`, sin rotura en creativo, sin penalización de armadura ni pasiva de escudo habilitada. No añade receta de mesa: la fabricación pertenece a la forja de laboratorio.
