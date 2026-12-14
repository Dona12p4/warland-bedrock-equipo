# Warland 3 · Equipo, Armas y Armaduras de Colosos Errantes

**Estado:** Especificación técnica aprobada por el usuario (10 de diciembre de 2026).  
**Versión objetivo del servidor:** Minecraft Bedrock 1.26 (`@minecraft/server` y `@minecraft/server-ui`).  
**Dependencias:** `evento_colosos_errantes.md`, `evento_herrero_nomada.md` (Forja Segura) y filtro central `canAffectTarget`.

---

## 1. Aleaciones y Refinado en Alto Horno

En la mesa de trabajo, coloca el catalizador en el centro y ocho fragmentos de la misma rama alrededor. Una mezcla produce un lingote en el alto horno con combustible. Los fragmentos sueltos no tienen receta de cocción.

| Rama | Fragmento base (×8) | Catalizador (×1) | Resultado del Alto Horno |
| :--- | :--- | :--- | :--- |
| **Ciempiés Astral** (Desierto) | `warland_meteor:centipede_fragment` (×8) | **Polvo de Blaze** (`minecraft:blaze_powder`) | **Lingote de Quitina Templada** (`warland_meteor:tempered_chitin_ingot`) |
| **Coloso de Geoda** (Sabana) | `warland_meteor:colossus_fragment` (×8) | **Fragmento de Amatista** (`minecraft:amethyst_shard`) | **Lingote de Geoda Resonante** (`warland_meteor:resonant_geode_ingot`) |

---

## 2. Forja en el Herrero Nómada

Todas estas piezas se fabrican exclusivamente en el **Herrero Nómada**, respetando sus reglas globales:
* **Combustible adicional:** `+ 2 Polvos de Blaze` por cada pieza forjada.
* **Cupo por visita:** Consume `1` de las `2` forjas máximas permitidas por jugador en cada aparición del Herrero.
* **Forja Segura:** Las piezas que requieren equipamiento de Netherite conservan el **100% de encantamientos, nombre personalizado y durabilidad proporcional**.

### 2.1. Tabla de Recetas — Rama del Coloso de Geoda
| Ítem resultante | Pieza base requerida | Lingotes de Geoda Resonante | Combustible |
| :--- | :--- | :---: | :---: |
| **Botas Sísmicas de Geoda** | Botas de Netherite | **1** | 2 Polvos de Blaze |
| **Casco Sísmico de Geoda** | Casco de Netherite | **2** | 2 Polvos de Blaze |
| **Pantalones Sísmicos de Geoda** | Pantalones de Netherite | **2** | 2 Polvos de Blaze |
| **Peto Sísmico de Geoda** | Peto de Netherite | **3** | 2 Polvos de Blaze |
| **Martillo Telúrico** (`warland_meteor:telluric_hammer`) | Hacha o Mazo de Netherite | **3** | 2 Polvos de Blaze |

### 2.2. Tabla de Recetas — Rama del Ciempiés Astral
| Ítem resultante | Pieza base requerida | Lingotes de Quitina Templada | Combustible |
| :--- | :--- | :---: | :---: |
| **Botas del Ciempiés** | Botas de Netherite | **1** | 2 Polvos de Blaze |
| **Casco del Ciempiés** | Casco de Netherite | **2** | 2 Polvos de Blaze |
| **Pantalones del Ciempiés** | Pantalones de Netherite | **2** | 2 Polvos de Blaze |
| **Peto del Ciempiés** | Peto de Netherite | **3** | 2 Polvos de Blaze |
| **Báculo de Quitina** (`warland_meteor:chitin_staff`) | 2 Varas de Blaze (`minecraft:blaze_rod`) *(sin pieza base)* | **2** | 2 Polvos de Blaze |

---

## 3. Especificación de Armas

### 3.1. Martillo Telúrico (`warland_meteor:telluric_hammer` — Rama Coloso)
* **Rol táctico:** Control de masas, empuje radial y ruptura de formaciones enemigas.
* **Estadísticas base:**
  * Daño cuerpo a cuerpo: $9\text{ HP}$ ($4.5\text{ corazones}$).
  * Durabilidad: `2031` (equivalente a Netherite).
  * Empuje base aumentado ligeramente respecto a un hacha estándar.
* **Habilidad Activa — *Onda Sísmica* (`Agacharse + Usar`):**
  * **Efecto:** Golpea el suelo generando una onda expansiva circular de **`5 bloques` de radio** con partículas de piedra/amatista y sonido grave de impacto.
  * **Impacto:** Inflige **$5\text{ HP}$ ($2.5\text{ corazones}$)** en área, aplica **empuje radial hacia afuera y ligera elevación** (`knockup` controlado) a entidades válidas (`canAffectTarget`) y aplica **Lentitud I** durante `2 segundos`.
  * **Restricciones:** No rompe bloques ni afecta zonas protegidas / santuario del Herrero.
  * **Cooldown:** `12 segundos` · **Coste:** `-10` de durabilidad.

### 3.2. Báculo de Quitina (`warland_meteor:chitin_staff` — Rama Ciempiés)
* **Rol táctico:** Ataque lineal de medio alcance, corte de carrera y control de área frontal.
* **Estadísticas base:**
  * Daño cuerpo a cuerpo ligero: $5\text{ HP}$ ($2.5\text{ corazones}$).
  * Durabilidad: `1561`.
* **Habilidad Activa — *Erupción de Mandíbulas* (`Agacharse + Usar`):**
  * **Efecto:** Proyecta una línea recta de **`6 bloques` hacia adelante** siguiendo la superficie del suelo, haciendo emerger secuencialmente espinas/mandíbulas cristalinas (estilo colmillos de evocador con partículas turquesa/púrpura y sonido de quitina).
  * **Impacto:** Daña a todos los enemigos alcanzados en la trayectoria con **$6\text{ HP}$ ($3\text{ corazones}$)**, los levanta ligeramente interrumpiendo su sprint y aplica **Debilidad I** durante `3 segundos`.
  * **Restricciones:** Respeta `canAffectTarget` y no altera bloques del mapa.
  * **Cooldown:** `10 segundos` · **Coste:** `-8` de durabilidad.

---

## 4. Especificación de Armaduras y Bonos de Set Completo (4 Piezas)

Cada conjunto aporta 28 puntos de armadura, repartidos en casco (5), peto (10), pantalones (8) y botas (5). Los bonos especiales exigen las cuatro piezas de la misma rama. [Balance, medidas y prueba breve](docs/feedback/balance_colosos_0_1_87.md).

### 4.1. Armadura Sísmica de Geoda — *Puños Sísmicos*
* **Bono pasivo de set:**
  * Compensación del 65 % del incremento horizontal de velocidad hacia fuera al recibir un golpe o proyectil e inmunidad a *Lentitud*.
* **Habilidad Activa de Set — *Furia Telúrica a Mano Limpia*:**
  * **Condición obligatoria:** Tener las **4 piezas de Geoda equipadas** y tener la **mano principal completamente vacía** (sin ítems ni bloques).
  * **Mecánica de combo:**
    1. **Golpes 1 y 2 (`entityHitEntity` con mano vacía):** Contra un blanco sin armadura ni efectos, cada puñetazo inflige **$6\text{ HP}$ ($3\text{ corazones}$)** de daño contundente con sonido grave de roca y partículas de polvo.
    2. **Golpe 3 / Remate de Pisotón (o `Agacharse + Golpear` con mano vacía):** El jugador ejecuta un impacto sísmico contra el suelo frente a él en un **cono frontal de `3.5 bloques`**, infligiendo **$7\text{ HP}$ ($3.5\text{ corazones}$)** en área, aplicando un levantamiento vertical corto (`knockup`) y empuje frontal.
  * La defensa y los encantamientos del objetivo reducen el contacto inicial y el daño físico de la onda a los secundarios.
  * **Cooldown del remate de pisotón:** `6 segundos` (los golpes básicos de $6\text{ HP}$ con mano vacía permanecen activos siempre que no lleve arma).

### 4.2. Armadura del Ciempiés Astral — *Inmersión Subterránea*
* **Bono pasivo de set:**
  * Un 35 % menos de daño residual al arder, tocar fuego o pisar una hoguera. El contacto directo con lava conserva su tratamiento nativo.
  * *Velocidad I* ligera al desplazarse y reducción del `35%` en el daño por caída.
* **Habilidad Activa de Set — *Emboscada Bajo Tierra*:**
  * **Activación:** `Agacharse + Saltar` mientras el jugador pisa suelo sólido natural (tierra, arena, grava, piedra, pasto, arenisca, etc.).
  * **Cámara del portador.** Al iniciar la inmersión se activa la tercera persona trasera. Al terminar el gesto de salida se recupera la perspectiva elegida por el jugador.
  * **Fase 1 — Sumersión (`2.5 segundos`):**
    * El jugador se hunde visualmente bajo el terreno (`Invisibilidad` + reducción de hitbox/altura visual) mientras se desplaza a velocidad moderada.
    * **Telegraph visual justo:** Mientras está bajo tierra, genera continuamente **partículas del bloque sobre el que se mueve** en la superficie para que los rivales puedan rastrear su posición.
    * **Estado de combate:** Es inmune a proyectiles y golpes cuerpo a cuerpo mientras está sumergido, pero **no puede atacar ni usar ítems** hasta emerger. No atraviesa paredes verticales sólidas ni zonas protegidas.
  * **Fase 2 — Erupción (`al cumplirse 2.5 s` o al pulsar `Atacar` para salir antes):**
    * Emerge violentamente del suelo generando una onda de polvo/cristales en **`3 bloques` de radio**.
    * Inflige **$6\text{ HP}$ ($3\text{ corazones}$)** a enemigos cercanos (`canAffectTarget`), los impulsa hacia arriba (`knockup` breve) y aplica **Ceguera I** durante `1.5 segundos`.
  * **Cooldown:** `16 segundos` (comienza al emerger a la superficie).

---

### 4.3. Capa de los Céfiros

En supervivencia, pulsa **Saltar** durante la caída para abrir la capa. Otro toque usa la ráfaga si está disponible o pliega las alas.

En creativo, deja de volar y toca **Agacharse** dos veces en medio segundo durante una caída para abrir o plegar la capa. **Saltar** cierra el planeo y conserva el salto, el ascenso y la activación del vuelo de Minecraft. La ráfaga ascendente se usa en supervivencia.

## 5. Reglas de Seguridad y Consistencia (Codex)

1. **Filtro único de combate:** Todas las habilidades en área (*Onda Sísmica*, *Erupción de Mandíbulas*, *Pisotón de Geoda* y *Erupción Subterránea*) pasan obligatoriamente por `canAffectTarget(attacker, target)` (excluyendo mascotas domesticadas, NPCs protegidos y jugadores dentro de zonas No-PvP como el Santuario del Herrero Nómada).
2. **Sin modificación destructiva de terreno:** Ninguna habilidad destruye ni coloca bloques reales; todo el impacto visual se resuelve mediante partículas nativas (`spawnParticle`), sonidos (`playSound`) y vectores de impulso (`applyKnockback` / `applyImpulse`).
3. **Configuración centralizada (`config.js`):** Todos los daños, radios, duraciones y enfriamientos quedan expuestos en `COLOSSUS_GEAR_CONFIG` para ajuste fino en pruebas del servidor.
