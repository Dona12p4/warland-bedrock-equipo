# Warland 3 · Progresión del Mineral Astral (Luz y Oscuridad)

**Actualización 0.1.90.** El Herrero transforma cada pieza de netherita en su variante de Luz u Oscuridad con lingotes de la rama y dos polvos de blaze. [Detalle y prueba breve](docs/feedback/equipo_astral_0_1_90.md).

> Actualización 03/12, posterior al plan: **0.1.29 corrige Lanza/Guadaña y permite repetir muestras**. Ataques como vanilla sin excluir mascotas/jugadores; [feedback](docs/feedback/revision_armas_0_1_28.md). [Implementación](docs/disenos/implementacion_primera_pareja_0_1_28.md). Equipo personal en forja, PvP regional, Arco/Dagas y armaduras no quedan habilitados por esta entrega. Los apartados históricos se conservan como diseño de progresión.

**Estado:** Decisión de diseño aprobada por el usuario (2 de diciembre de 2026).  
**Alcance:** Define la cadena de transformación dual desde el `Fragmento Astral` (obtenido en *Impacto Astral*) hasta las dos variantes de lingotes y la mejora de equipo de Netherite en el futuro evento del **Herrero**.

**Actualización de alcance, 3 de diciembre de 2026:** la sección 4.1 conserva la decisión histórica anterior; fue sustituida expresamente por el usuario al adelantar lingotes (integrados en 0.1.27). Después se aprobaron [las armas](armas_de_luz_y_oscuridad.md) y el orden base común→Lanza/Guadaña→Arco/Dagas. La instrucción más reciente exige [documentar antes de programar](docs/disenos/diseno_base_combate_forja.md). No activa armaduras ni el calendario del Herrero.

---

## 1. Dualidad del Mineral Astral

El mineral extraído de los meteoritos (`warland_meteor:fragment`) es un material base inestable que reacciona según el catalizador utilizado en la forja, dividiéndose en dos ramas que reflejan el lore de Warland 3:

* **Rama de la Luz (Turquesa / Cian):** Estabiliza la energía celeste mediante ecos de las profundidades. Enfocado en protección, pureza y control.
* **Rama de la Oscuridad (Púrpura / Morado):** Corrompe el mineral mediante el marchitamiento del Wither, canalizando el poder del Dios debilitado. Enfocado en poder ofensivo y riesgo.

---

## 2. Cadena de fabricación aprobada

### Rama A: Luz (Turquesa)

| Paso | Entrada | Estación / Evento | Salida | Notas de diseño |
| :--- | :--- | :--- | :--- | :--- |
| **1. Extracción** | Núcleo Astral estabilizado (pico de diamante/netherite) | Cráter de *Impacto Astral* | `warland_meteor:fragment` (**Fragmento Astral**) | Máximo **24 fragmentos** por meteorito (sin Fortuna ni Toque de seda). |
| **2. Aleación** | **8 Fragmentos Astrales** (borde) + **1 Eco de fragmento** (`minecraft:echo_shard`, centro) | Mesa de crafteo estándar | `warland_meteor:raw_light_ingot` (**Lingote de Luz sin refinar**) | Un meteorito completo rinde **3 lingotes**. Conecta el evento con la zona del Warden. |
| **3. Purificación** | **1 Lingote de Luz sin refinar** | **Alto Horno** (`minecraft:blast_furnace`) | `warland_meteor:light_ingot` (**Lingote de Luz Refinado**) | Exclusivo de Alto Horno. Acabado metálico oscuro con bordes turquesa brillante (`#00f0d0`). |

### Rama B: Oscuridad (Morado)

| Paso | Entrada | Estación / Evento | Salida | Notas de diseño |
| :--- | :--- | :--- | :--- | :--- |
| **1. Extracción** | Núcleo Astral estabilizado (pico de diamante/netherite) | Cráter de *Impacto Astral* | `warland_meteor:fragment` (**Fragmento Astral**) | Comparte el mismo recurso base extraído del meteorito. |
| **2. Corrupción** | **8 Fragmentos Astrales** (borde) + **1 Rosa de Wither** (`minecraft:wither_rose`, centro) | Mesa de crafteo estándar | `warland_meteor:raw_dark_ingot` (**Lingote de Oscuridad sin refinar**) | Exige enfrentar/gestionar al Wither para obtener el catalizador de corrupción. |
| **3. Purificación** | **1 Lingote de Oscuridad sin refinar** | **Alto Horno** (`minecraft:blast_furnace`) | `warland_meteor:dark_ingot` (**Lingote de Oscuridad Refinado**) | Exclusivo de Alto Horno. Acabado metálico oscuro con bordes púrpura intenso (`#a040ff`). |

---

## 3. Mejora de Equipo (Evento del Herrero)

En el futuro evento semanal del **Herrero**, los jugadores podrán mejorar sus piezas de **Netherite** eligiendo la rama que deseen forjar (o combinando piezas según su estilo de juego):

| Pieza base requerida | Lingotes Refinados (Luz o Oscuridad) | Equivalente en Fragmentos | Catalizadores necesarios |
| :--- | :---: | :---: | :---: |
| **Botas de Netherite** | **1** | 8 | 1 Eco o 1 Rosa de Wither |
| **Casco de Netherite** | **2** | 16 | 2 Ecos o 2 Rosas de Wither |
| **Pantalones de Netherite** | **2** | 16 | 2 Ecos o 2 Rosas de Wither |
| **Peto de Netherite** | **3** | 24 | 3 Ecos o 3 Rosas de Wither |
| **Set Completo (4 piezas)** | **8 lingotes** | **64 fragmentos** (~2,7 meteoritos) | 8 catalizadores |

---

## 4. Reglas de implementación para Codex (Fases futuras)

1. **Entrega actual (`Impacto Astral`):** Mantiene únicamente el bloque de núcleo y el `Fragmento Astral` (`warland_meteor:fragment`) como recurso bruto. Los lingotes y recetas se activarán junto con el diseño de estadísticas/habilidades de las armaduras y el evento del **Herrero**.
2. **Identificadores reservados:**
   * Luz: `warland_meteor:raw_light_ingot` y `warland_meteor:light_ingot` (paleta cian/turquesa).
   * Oscuridad: `warland_meteor:raw_dark_ingot` y `warland_meteor:dark_ingot` (paleta púrpura/morado).
3. **Preservación de equipo:** Al mejorar una pieza de Netherite en el evento del Herrero, el sistema debe transferir íntegramente sus encantamientos, nombre personalizado y desgaste proporcional.