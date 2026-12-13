# Warland 3 · 4º Coloso Errante: Búho Áureo del Páramo y Capa de los Céfiros

**Versión objetivo del servidor:** Minecraft Bedrock `1.26.70` (`min_engine_version: [1, 26, 70]`, `@minecraft/server` y `@minecraft/server-ui`).

**Dependencias:** Arquitectura base de Colosos Errantes (zona PvP dinámica de `100 bloques`, sistema de drops por tramos del `10%` de vida, filtro `canAffectTarget` y modo de invocación admin).

---

## 1. Visión General del 4º Coloso

El **Búho Áureo del Páramo** (`warland_meteor:golden_owl`) es un coloso aviar ancestral hecho de pizarra nevada, escarcha y runas de viento cian/doradas que domina las cumbres más altas del mundo.

* **Biomas de aparición:** Picos Nevados (`jagged_peaks`, `frozen_peaks`, `grove`, `snowy_slopes` con altura $Y \ge 110$).
* **Dimensiones y Escala:** `7.2 bloques` de altura posado / `14 bloques` de envergadura en vuelo.
* **Comportamiento de ruta:**
  * Patrola sobrevolando crestas montañosas durante `15 a 20 minutos` (trayectoria de `600` a `900` bloques) descendiendo periódicamente a puntos altos para combatir.
  * **Zona PvP Activa:** Radio de **`100 bloques`** alrededor del coloso mientras esté activo.
  * **Retirada:** Al agotarse el tiempo sin ser derrotado, se posa en la cumbre más cercana y se petrifica en una estatua de piedra y hielo estéril (desapareciendo tras unos minutos sin soltar botín).
* **Invocación de prueba (Admin):** `/scriptevent warland:spawn_golden_owl`.

---

## 2. Estadísticas y Sistema de Botín Anti-Farm

* **Vida Máxima (`BossBar`):** $2200\text{ HP}$.
* **Inmunidades:** Inmune a daño por caída, congelamiento y empuje ligero.
* **Mecánica Anti-Farm (Umbrales del 10%):**
  * Al igual que los demás colosos, la barra de vida está dividida en **10 tramos del `10%`**.
  * No suelta materiales por golpes sueltos; cada vez que pierde un `10%` de vida total, expulsa **`2 a 3` Plumas del Céfiro** (`warland_meteor:zephyr_feather`) hacia el terreno cercano (garantizando **`24 a 30` plumas** en total por combate completo).

---

## 3. Repertorio de Combate (3 Habilidades Principales)

El Búho Áureo alterna entre vuelo rasante sobre los picos y aterrizajes tácticos, respetando un **cooldown global de `7 segundos`** entre habilidades especiales y telegrafiado claro para PC y móvil.

### 3.1. Vórtice de Repulsión (Control de Terreno y Acantilados)
* **Activación:** Cuando `2+` jugadores lo rodean a menos de `6 bloques` o tras perder un `10%` de vida.
* **Telegrafiado (`1.3 s`):** Eleva sus alas mostrando runas cian brillantes y emite un chillido grave de viento (`mob.phantom.swoop` + partículas `wind_explosion`).
* **Efecto:** Bate violentamente sus alas generando una onda de viento radial de **`9 bloques`** que empuja fuertemente hacia afuera y atrás (tope de 12 HP de contacto).
* **Sinergia de diseño:** Pensado para empujar jugadores hacia los bordes de los riscos, permitiendo que quienes obtuvieron el **Gancho del Coloso Cangrejo** se enganchen a las paredes de piedra para salvarse.

### 3.2. Picado Sónico (Ataque Pesado en Área)
* **Activación:** Cada `18 segundos` cuando hay jugadores dispersos a media distancia (`10` a `22 bloques`).
* **Telegrafiado (`1.5 s`):** Asciende verticalmente `10 bloques` sobre el objetivo fijado, marcando el punto de aterrizaje con un anillo de partículas cian/blancas en el suelo.
* **Efecto:** Cae en picado a alta velocidad impactando un radio de **`4.5 bloques`** (hasta 18 HP de contacto, levanta a los enemigos `1.5 bloques` y aplica *Lentitud I* por `2 s`). No destruye bloques permanentes del mapa.

### 3.3. Andanada de Plumas Gélidas (Ataque a Distancia)
* **Activación:** Cuando recibe daño sostenido de arcos/báculos desde distancia (`> 14 bloques`).
* **Telegrafiado (`1.0 s`):** Planea estático en el aire orientando su pecho rúnico hacia los atacantes.
* **Efecto:** Dispara un abanico de **`5` proyectiles de pluma glacial** en cono frontal (`20 bloques` de alcance). Cada jugador recibe hasta 11 HP de contacto una vez por andanada y aplica congelamiento superficial (*Lentitud II* por `2.5 s` y escarcha temporal en el suelo).

---

## 4. Objeto Legendario: Capa de los Céfiros (`warland_meteor:zephyr_cloak`)

Artefacto de movilidad aérea que complementa al Gancho del Coloso Cangrejo (escalada/tracción horizontal) otorgando **planeo controlado e impulso vertical** sin reemplazar por completo las Elytras del End.

### 4.1. Fabricación (Mesa de Trabajo / Herrero Nómada)
* **Materiales necesarios:**
  * `12 Plumas del Céfiro` (`warland_meteor:zephyr_feather`)
  * `2 Membranas de Fantasma` (`minecraft:phantom_membrane`)
  * `2 Lingotes de Oro` (`minecraft:gold_ingot`)
  * `2 Fragmentos de Amatista` (`minecraft:amethyst_shard`)
  * `1 Hilo` (`minecraft:string`)
* **Ranura de pecho.** La capa posee modelo e icono propios, seis puntos de armadura y reparación con plumas del Céfiro. Si tienes las élitras marcadas de la 0.1.132, equípalas y pisa suelo firme para recuperar la capa en la misma ranura. La conversión conserva los datos compatibles de la pieza y sus libros.

### 4.2. Planeo y ráfaga · 0.1.137

* Desde tierra, salta, suelta el botón y vuelve a pulsar **Saltar** en el aire para desplegar la capa. Si sales caminando de una cornisa, basta pulsarlo una vez durante la caída. Mirar hacia abajo cambia altura por velocidad. Nivela para cruzar un valle o levanta la mirada para remontar con la velocidad acumulada. Un giro brusco frena más que uno suave. El límite de altura desciende a lo largo del vuelo. Tras picar, las alas permiten recuperar una parte pequeña de la altura perdida.
* Al levantar la mirada de 6° a 30°, las alas pasan progresivamente del planeo al aleteo. Se extienden para empujar y recogen las puntas al subir. En tercera persona el jugador se inclina al virar, con ambos brazos hacia delante y la mirada al frente. [Estudio de la postura](previews/capa_cefiros/postura_0_1_136/vuelo.mp4).
* El siguiente toque de **Saltar** gasta una ráfaga si está disponible. Cuando se agotan las cargas, otro toque pliega las alas. El vuelo libre en creativo conserva los controles de Minecraft.
* La capa base permite una ráfaga por vuelo y tiene 12 s de recarga. Aterrizar repone el cupo, respetando el tiempo restante. El gancho del crustáceo permite ganar altura antes de abrir las alas.

* La capa tiene 592 puntos de durabilidad. Cada segundo iniciado de planeo consume un punto en supervivencia, sujeto a Irrompibilidad. Admite Reparación y una pluma restaura 148 puntos en el yunque. [Prueba de movilidad](docs/pruebas/movilidad_0_1_137.md).

### 4.3. Libros del Cofre Astral

**Corriente sostenida I/II** mejora la sustentación y el avance del planeo. **Segunda ráfaga I/II** concede una segunda carga y reduce la recarga a 10/8 segundos desde la última ráfaga. Ambos libros pueden convivir en la misma capa. [Prueba del lote](docs/pruebas/vuelo_del_buho_0_1_134.md).

## 5. Parámetros Configurables (`config.js`)

```javascript
export const GOLDEN_OWL_CONFIG = {
  autoSpawnEnabled: false,          // false en desarrollo (invocación manual por admin)
  maxHealth: 2200,
  routeDurationMinutes: 18,
  pvpRadiusBlocks: 100,
  globalSkillCooldownSec: 7,
  dropsPerThreshold: { min: 2, max: 3 },
  skills: {
    repulsionVortexRadius: 9,
    repulsionVortexCap: 12,
    sonicDiveRadius: 4.5,
    sonicDiveCap: 18,
    frostFeatherCount: 5,
    frostFeatherCapPerVolley: 11
  },
  zephyrCloak: {
    upwardBoostBlocks: 8,
    upwardBoostCooldownSec: 12
  }
};
```