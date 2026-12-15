# Revisión Visual 02 → Ajustes para Revisión 03 — Meteorito Astral (Warland 3)

**Estado:** Bloques (`Núcleo astral` y `Corteza quemada`) **APROBADOS**. Se requiere ajustar la velocidad de caída (mucho más rápida y violenta) y añadir **explosión con destrucción de cráter controlada** al impactar.
**Archivos de referencia:**

* Modelo fuente: `venue/models_src/meteorito/meteorito_astral.bbmodel`

* Renders inspeccionados: `comparativa_bloques.png` y `frames_caida_efectos` (121 frames @ 20 fps).

## 1. Lo que queda APROBADO y congelado

* **Texturas de bloques (`comparativa_bloques.png`):** El contraste entre el **Núcleo astral** (vetas intensas violeta/cian) y la **Corteza quemada** (roca oscura con vetas apagadas) queda aprobado tal como está.

* **Jerarquía del modelo:** La separación entre corteza oscura exterior y grietas internas luminosas funciona perfectamente.

## 2. Cambios obligatorios para Revisión 03 (`revision_03`)

### 2.1 Caída rápida y violenta (Reducir duración de caída a 1.5 – 1.8 segundos)

* **Problema observado:** En `frames_caida_efectos`, el meteorito tarda `~4.6 segundos` (`92 frames`) en tocar el suelo, lo que sigue viéndose lento y flotante en lugar de un proyectil espacial.

* **Ajuste técnico en `animation.warland_meteor.caida`:**

  1. **Velocidad de proyectil:** Recortar el tramo de descenso aéreo a **30–35 frames (`1.5 s – 1.75 s` a 20 fps)** recorriendo mayor distancia vertical (que entre desde más alto y caiga en picada).

  2. **Aceleración agresiva:** Iniciar ya con velocidad alta desde el frame `0` (cuando aparece en el cielo) y acelerar fuerte hasta el impacto en el frame `32` (`1.6 s`).

  3. **Estela más densa y larga:** Aumentar el tamaño y densidad de la estela de humo oscuro y chispas violeta/cian para acompañar la alta velocidad.

### 2.2 Explosión visual, sonora y destrucción de cráter controlada al impacto

* **Cambio de regla de diseño (Actualización de P4):** El usuario requiere que el impacto **genere una explosión real y destruya/deforme el terreno alrededor** formando un cráter visible.

* **Implementación técnica (Segura para el servidor):**

  1. **Explosión visual y sonora en el impacto (Frame `32` / T0):**

     * Disparar explosión visual masiva (partículas de explosión, humo denso, escombros volando, flash violeta/blanco y onda expansiva en el suelo) + sonido fuerte de explosión/trueno (`random.explode` + `beacon.deactivate` / grave).

     * **Sin daño letal ni pérdida de objetos:** Si algún jugador está cerca del cráter, aplicarle solo **empuje físico (knockback) y sacudida**, sin matarlo ni destruir ítems en el suelo.

  2. **Destrucción de terreno para formar cráter (Controlada por Script):**

     * En lugar de usar una explosión vanilla sin control (que podría borrar bloques importantes o dejar cráteres feos), el script del evento excavará un **cráter semiesférico de radio ~6–7 bloques** alrededor del punto de impacto en terreno natural (tierra, piedra, césped, arena, grava, hojas/troncos).

     * **Seguridad de cráter:** El emplazamiento ya fue validado fuera de zonas excluidas (Templo, comercio, canchas, viviendas), por lo que la excavación solo afecta terreno salvaje. Dentro del hueco del cráter quedará encajado el meteorito de ~9 bloques rodeado de bloques quemados/magma/basalto decorativo propio del evento (registrados en el manifiesto de limpieza).

  3. **Actualización de limpieza (T0 + 30 min):**

     * Al finalizar los 30 minutos, se retiran los bloques propios del meteorito y la decoración quemada del evento, dejando el cráter natural en el terreno como huella física del impacto (o restaurando solo si se configura).

## 3. Entregable para validar `revision_03`

1. Video/frames de `animation.warland_meteor.caida` mostrando el **descenso rápido (`~1.6 s`)** y el **estallido/onda de choque** en el momento exacto del impacto.

2. Confirmación técnica de cómo el script excavará el cráter de ~6–7 bloques de radio de forma segura en terreno salvaje y aplicará empuje sin daño letal a jugadores cercanos.