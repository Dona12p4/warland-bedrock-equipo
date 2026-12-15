# Lote único · impacto y cámara global 0.1.4

**Por validar.** Este lote añade daño letal real; las pruebas automáticas no validan conservación de pertenencias al morir en cliente. Usar objetos de prueba. No repetir el lote antiguo de minado ni probar PvP, que sigue bloqueado.

Participan A (junto al impacto) y B (observador lejano, preferiblemente en el otro dispositivo). Puede grabarse toda la ronda en un vídeo. El administrador autoriza una parcela sólida nueva; el terreno admisible sigue siendo el del laboratorio. Mantener Evento, Excavación, Cámara, Empuje e Impacto V3 ON. No hace falta autorizar la cámara personal. Activar reducido si se desea limpiar antes. La cámara global afecta a todos los jugadores vivos del Overworld; Nether/End reciben aviso. La cámara termina antes para quien recibe el golpe o muere.

**Orden:**

1. A en **Supervivencia**, salud completa, en el centro, sin tótem ni encantamientos de protección/maldición. Inventario de prueba: pila dividida, pico nombrado/desgastado, casco de cuero equipado, objeto en mano secundaria y shulker con contenido conocido. Fotografiar/conservar lista y cantidades; cursor del inventario vacío. B observa desde 80 bloques. Iniciar: caída desde más arriba, estela y cámara automática. A puede morir por el impacto; B recibe sonido más bajo y debe recuperar su vista tras el relevo. Al reaparecer, A comprueba objetos, equipo, nombres, desgaste y contenido, sin duplicados en el suelo ni bloqueos de ranura.
2. En otra parcela sólida, A repite con tótem en mano secundaria y B a 500 bloques. El tótem puede consumirse legítimamente y **no se repone**. Observar supervivencia/daño y empuje, sin enterramiento. B debe ver la cámara aunque no oiga el impacto: el sonido llega hasta 160 bloques, según la distancia real del personaje. Dejar un objeto de prueba en el centro: debe conservarse como entidad trasladada al borde. Grabar movimiento tras devolución.
3. Terminada la operación, A comprueba que puede mover/dropear los objetos de prueba. Una muerte voluntaria fuera del área con un objeto originalmente sin protección debe volver a seguir las reglas normales del mundo; recuperar su drop. No usar muestras del ensayo 0A para este control: algunas ya tenían `keepOnDeath=true`. Este control detecta protección residual; no cambia gamerules.

Si la cámara queda fija: `/warland_venue:camara`. Si aparece recuperación de inventario pendiente, conservar el aviso y el mundo; no volver a provocar una muerte para “arreglarlo”. Si un objeto queda protegido/bloqueado, registrarlo. No se reinician registros ni se restauran copias a ciegas.

| Caso de esta misma ronda | Participantes | Resultado |
|---|---|---|
| Cámara automática global, altura, suavidad y devolución | A+B | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| Audio cercano/lejos/ausente fuera de 160 | A+B | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| Muerte real y pertenencias al reaparecer | A | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| Tótem consumido, empuje y objeto bajo meteorito | A+B | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |
| Banderas originales y reglas normales fuera | A | [ ] Pasa [ ] Falla [ ] Rechazo conservador [x] No probado |

Avisos exactos principales:

- `[Venue] Cámara automática: caída de Impacto Astral. Se devolverá al terminar (máximo 12 s).`
- `[Venue] Impacto V3: daño letal según distancia. Inventario protegido solo para el golpe propio; PvP continúa bloqueado.`
- `[Venue] El daño del impacto no se aplica en creativo/espectador. Usa Supervivencia para probarlo.`
- `[Venue] La onda te ha desplazado al borde para evitar que quedes enterrado.`
- `[Venue] Impacto completado; construcción en espera: un ocupante no tiene salida segura. No se colocan bloques sobre él.`
- `[Venue] Zona despejada. Continúa la formación de los restos.`
- `[Venue] Inventario del impacto: Guarda el objeto del cursor: este golpe se omitió para protegerlo.`
- `[Venue] Inventario del impacto: Golpe omitido: Un objeto tiene una maldición sin conservación comprobada; se omitió este golpe.`
- `[Venue] Regreso de cámara enviado. Si la vista sigue fija, usa /warland_venue:camara.`

Una maldición, cursor ocupado, lore lleno o registro pendiente pueden omitir el golpe de ese jugador; no cancelan la caída. No son una prueba de daño letal. Un traslado imposible pausa la construcción y devuelve cámaras; la preparación conserva su timeout. XP sigue el comportamiento nativo; consumo de tótem y desgaste legítimo no se deshacen.

```text
Fecha / participantes / versión exacta y dispositivo de A y B:
Centro / posiciones al contacto / criaturas y objetos cerca:
Casos y resultado / avisos EXACTOS / vídeo:
Inventario y equipo antes/después / tótem / shulker / drops:
[ind] [multi] [PC] [móvil] (solo lo observado):
```
