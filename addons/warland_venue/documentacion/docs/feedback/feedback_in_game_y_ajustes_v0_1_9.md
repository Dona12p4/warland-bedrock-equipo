# Revisión In-Game `v0.1.8` → Ajustes para `v0.1.9` — Impacto Astral (Warland 3)

**Estado:** Validación positiva de transición entidad→bloques, excavación adaptable y limpieza limpia en Bedrock. Se requieren **4 ajustes de experiencia de jugador y presentación visual** observados en la prueba en vivo (`Feedback crater.mp4`) antes de avanzar al cierre de PvP/inventario.

## 1. Correcciones Obligatorias Observadas en Prueba In-Game (`v0.1.8`)

### 1.1 Tiempo de cámara post-impacto excesivo (`00:22` – `01:04`)
* **Problema observado:** Tras impactar el meteorito (`00:21`), la cámara automática permanece fija mirando la copa de un árbol durante **~42 segundos** antes de devolver el control al jugador (`01:04`). Esto rompe el ritmo, resulta incómodo en móvil y regala demasiado tiempo para triangular la posición exacta.
* **Solución técnica (`v0.1.9`):**
  * Mantener la toma post-impacto únicamente **3 a 4 segundos** (el tiempo justo para ver la explosión, el asentamiento de bloques y la onda de choque).
  * Devolver inmediatamente la perspectiva al jugador en el segundo `~T0 + 4 s` y publicar en ese instante el mensaje de coordenadas aproximadas (`±200` bloques).

### 1.2 Fuga de coordenadas exactas y ruido técnico en pantalla (`00:15` – `00:25`)
* **Problema observado:** Durante la secuencia aparecen mensajes internos en el chat del jugador (`[Venue] Sitio aleatorio listo: 217,136,73. Cámara global automática...`) que revelan las **coordenadas exactas X/Y/Z** y tapan la pantalla durante la cinemática.
* **Solución técnica (`v0.1.9`):**
  * Separar estrictamente los canales de mensajes:
    * **Jugador:** Solo recibe `"El firmamento se fractura…"` al iniciar la caída, y el aviso `[EVENTO]` con coordenadas aproximadas (`X/Z ±200`, sin `Y`) al recuperar su cámara.
    * **Diagnóstico:** Los mensajes `[Venue] Sitio aleatorio listo...` y detalles de celdas solo se emiten si el interruptor **Diagnóstico** está en `ON` (y únicamente hacia operadores).

### 1.3 Falta de relieve y contraste en la corteza en el suelo (`01:55` – `02:08`)
* **Problema observado:** En el mundo real de Minecraft, el bloque `warland_meteor:rock` se percibe como una silueta completamente negra y plana donde se pierden las aristas de los bloques.
* **Solución técnica (`v0.1.9`):**
  * Ajustar la textura 16×16 de `warland_meteor:rock` añadiendo **biseles/bordes en gris pizarra/basalto medio (`#3B3842` – `#4E4A59`)** y micro-fisuras muy tenues (`#5A3E7C`) para que cada cubo tenga volumen propio y lectura clara tanto de día como de noche sin perder su estética oscura.
  * Permitir que 2 o 3 bloques del núcleo (`warland_meteor:core`) queden parcialmente visibles entre las grietas de la base sin esperar a picar toda la corteza, guiando visualmente al jugador.

### 1.4 Copas de árboles flotando tras la excavación (`00:25` y `02:05`)
* **Problema observado:** Al recortar el volumen del cráter a una altura fija, el sistema elimina la base de los troncos cercanos pero deja **copas de hojas flotando en el aire** justo encima del meteorito.
* **Solución técnica (`v0.1.9`):**
  * Cuando la excavación del cráter elimine un bloque de tronco (`log`) o de hojas (`leaves`), extender un barrido vertical controlado (`+8` bloques hacia arriba dentro de un radio horizontal de `+2` bloques respecto al tronco cortado) para limpiar las hojas/ramas huérfanas de ese mismo árbol y evitar estructuras flotantes antinaturales.

---

## 2. Propuesta de Diseño de Cráteres (Comparativa y Recomendación)

Para que el impacto se sienta natural y épico en distintos biomas del Overworld, definimos tres perfiles visuales de cráter según el enfoque deseado, con nuestra recomendación oficial para **Warland 3**:

| Perfil de Cráter | Descripción Visual y Composición | Ventajas / Desventajas |
| :--- | :--- | :--- |
| **Opción A: Cráter Basáltico Quemado** *(Solo excavación)* | Hueco en el terreno natural (tierra/piedra expuesta) con el meteorito oscuro asentado en el fondo. Es la base actual de `0.1.8`. | **Ventaja:** Muy limpio y fácil de mantener.<br>**Desventaja:** Se ve algo "seco" o artificial si cae en praderas verdes porque falta transición de calor/impacto. |
| **Opción B: Cráter Astral Cristalizado** *(Recomendado para Warland 3)* | Hueco radial de profundidad 3–4 bloques con un **anillo de transición** que mezcla bloques naturales agrietados, algo de roca quemada/pizarra y **2–3 focos de brillo tenue** en el borde del impacto, con el meteorito semi-enterrado mostrando grietas violeta/cian en su base. | **Ventaja:** Conecta narrativamente con la dualidad **Luz/Oscuridad**, se distingue de lejos en cualquier bioma (bosque, montaña o llanura) y hace que el meteorito parezca realmente incrustado a gran velocidad. |
| **Opción C: Cráter Volcánico / Magma** | Bordes cubiertos de magma, fuego y bloques incandescentes naranjas/rojos. | **Ventaja:** Muy llamativo.<br>**Desventaja:** Choca con la paleta fría **violeta/cian/obsidiana** aprobada para Warland 3 y puede quemar drops o jugadores accidentalmente. |

### Recomendación Oficial para `v0.1.9`
Adoptar la **Opción B (Cráter Astral Cristalizado)** manteniendo la regla de seguridad:
1. Excavación adaptable de radio `7` y profundidad `3–4` bloques sin copas flotantes.
2. En el anillo interior del cráter (1–2 bloques alrededor del cuerpo), reemplazar bloques superficiales por una mezcla ligera de **roca quemada (`warland_meteor:rock`)** y **piedra oscura** (sin bloques que quemen al jugador), dejando visibles 2–3 vetas del núcleo en la parte baja del meteorito para generar contraste inmediato.
3. Mantener el criterio de limpieza: al terminar los 30 minutos se retira el meteorito y las piezas extraíbles, conservando la forma del cráter como cicatriz permanente en el mundo.