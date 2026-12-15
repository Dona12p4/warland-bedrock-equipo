# Revisión Visual 01 y Ajustes Técnicos — Meteorito Astral (Warland 3)

**Estado:** Modelo base aprobado en estructura y paleta; requiere ajustes en animación (`animation.warland_meteor.caida`), jerarquía de texturas y partículas antes de congelar el asset.
**Archivos de referencia:**
* Modelo fuente: `venue/models_src/meteorito/meteorito_astral.bbmodel`
* Renders inspeccionados: `vistas.jpg`, `poses_caida.png`, `frames_caida` (120 frames @ 20 fps) y `frames_giro` (96 frames @ 16 fps).

---

## 1. Lo que funciona bien (Mantener)

* **Identidad y paleta de colores:** El contraste entre la roca oscura tipo pizarra/obsidiana y las grietas en violeta astral (`#9D4EDD`) con destellos cian (`#00F5D4`) encaja al 100 % con la atmósfera dual de Warland 3.
* **Silueta voxelizada:** La distribución irregular de cubos rompe la forma de esfera perfecta y se integra naturalmente con el estilo visual de Minecraft sin verse sobrecargada.
* **Rotación en vuelo (`frames_giro`):** El giro continuo de la masa rocosa le da dinamismo mientras desciende.

---

## 2. Mejoras solicitadas para la Revisión Visual 02 (`revision_02`)

### 2.1 Física y curva de animación en `animation.warland_meteor.caida` (Prioridad Alta)

* **Problema observado:** En los 120 frames (`0 s` a `4.6 s` / frame `~92`), el descenso sigue una interpolación demasiado lineal/constante, lo que resta sensación de masa y peso al meteorito. Además, la transición entre el contacto (`4.6 s`) y el reposo (`5.95 s` / frame `119`) es completamente estática.
* **Ajuste técnico en Blockbench:**
  1. **Aceleración gravitacional (Curva Ease-In / Catmull-Rom):** Iniciar el descenso con menor velocidad vertical en los primeros frames (`0–30`) y acelerar progresivamente hacia el impacto (`frames 31–92`) para transmitir peso real y velocidad terminal.
  2. **Golpe y asentamiento (Impact & Settle, frames `92–102`):** En el instante exacto de contacto (`~4.6 s`), añadir un micro-hundimiento/rebote de 3 a 5 frames (pequeña compresión en eje Y y leve cabeceo/inclinación de asiento) antes de estabilizarse completamente hacia el frame `119`, sincronizado con el sonido de impacto y la sustitución por bloques sólidos.
  3. **Ángulo de entrada:** Mantener la trayectoria diagonal marcada para que la caída sea legible desde distintos ángulos de la cámara cercana (`minecraft:free`).

### 2.2 Jerarquía visual entre Corteza Exterior y Núcleo (Prioridad Alta)

* **Problema observado:** Actualmente la textura con grietas emisivas cubre por igual los cubos exteriores e interiores, haciendo que todo el meteorito parezca del mismo material.
* **Ajuste técnico en `meteorito_astral.bbmodel` y texturas de bloque:**
  1. **Corteza exterior (`warland_meteor:rock`):** Hacer que los cubos más sobresalientes del modelo (y el bloque exterior minable) sean predominantemente de roca oscura quemada/basalto con grietas muy tenues o apagadas.
  2. **Núcleo interno (`warland_meteor:core`):** Concentrar el brillo intenso violeta (`#9D4EDD`), cian (`#00F5D4`) y los canales emisivos en los cubos profundos/hundidos del centro del modelo (y en el bloque de núcleo). De esta forma, cuando los jugadores piquen la corteza en el juego, descubrirán visualmente el núcleo brillante en el interior.

### 2.3 Partículas de trayectoria y onda de choque al impacto (Prioridad Media)

* **Problema observado:** Las capturas de `revision_01` muestran la geometría limpia sin atmósfera alrededor.
* **Ajuste técnico (para integrar en el RP/entidad `warland_meteor:falling_meteor`):**
  1. **Estela de descenso (frames `0–92`):** Emitir partículas de humo oscuro denso y chispas violetas/cian detrás del meteorito durante toda la trayectoria aérea.
  2. **Onda expansiva en el suelo (frame `92` / `4.6 s`):** Disparar un anillo horizontal rasante de partículas de polvo, ceniza y destellos astrales en el punto de contacto para marcar la fuerza del choque sin destruir bloques del terreno.

---

## 3. Criterio de aprobación para `revision_02`

* Aplicar estos ajustes en `venue/models_src/meteorito/meteorito_astral.bbmodel` y exportar una nueva carpeta `venue/previews/meteorito/revision_02/` con:
  1. Nueva hoja comparativa de **poses de caída (`0 s – 6 s`)** evidenciando la aceleración y el asentamiento al impacto.
  2. Comparativa visual clara entre el **bloque de corteza exterior** (oscuro/apagado) y el **bloque de núcleo** (luminoso astral).