# Warland 3 · Evento Grietas del Vacío (Defensa del Núcleo) y Encantamientos

**0.1.120 · Emplazamiento vigente.** La apertura admite terreno mixto y hasta seis bloques de ajuste por columna. La salida y los inventarios se comprueban antes de construir. [Detalle y evidencia](docs/pruebas/grieta_terreno_0_1_120.md).

**0.1.118.** En Desarrollo, la vista previa marca el recinto superficial y la salida antes de la apertura manual. [Uso y prueba](docs/pruebas/vista_de_parcela_0_1_118.md).

**Emplazamiento desde 0.1.114.** La fisura busca hasta 16 parcelas y cuatro posiciones de salida. La apertura admite hasta dos bloques de ajuste por columna dentro de la huella. [Reglas, recuperación y prueba](docs/pruebas/colocacion_y_rendimiento_0_1_114.md).

**Estado:** Especificación técnica aprobada por el usuario (10 de diciembre de 2026).

**Versión objetivo del servidor:** Minecraft Bedrock `1.26.70` (`min_engine_version: [1, 26, 70]`, `@minecraft/server` y `@minecraft/server-ui`).

**Dependencias:** Arquitectura base de combate (`canAffectTarget`), diario de recuperación de terreno y sistema de PvP regional dinámico.

---

## 1. Visión General y Reglas de Zona

Las **Grietas del Vacío** son brechas dimensionales temporales que conectan la superficie del Overworld con una cámara subterránea sellada (`Y = -45`), donde los jugadores deben cooperar para defender un **Núcleo Astral** frente a cuatro oleadas de criaturas de la Oscuridad.

* **Modo Desarrollo vs. Producción:**
  * **Fase de pruebas (actual):** Generación automática desactivada por defecto (`autoSpawnEnabled: false`). Desde 0.1.117 un operador puede activar la programación y ajustar el intervalo en **Desarrollo → Programación de eventos → Grietas del Vacío**. Valor inicial: 24 horas. La apertura manual sigue disponible. [Ensayo y reglas de reintento](docs/pruebas/grietas_programadas_0_1_117.md).
  * **Configuración del addon:** Todos los parámetros (frecuencia, duración, vida del núcleo, oleadas, tablas de botín y niveles de experiencia del yunque) quedan expuestos en `VOID_RIFT_CONFIG`.
* **Zonas de combate diferenciadas:**
  * **Exterior de la Grieta (Superficie):** Se activa una **zona PvP de `100 bloques` de radio** alrededor del portal en superficie mientras el evento esté activo.
  * **Interior de la Mazmorra (`Y = -45`):** **PvE Cooperativo estricto**. El filtro `canAffectTarget` bloquea cualquier daño directo o habilidad de área entre jugadores dentro de la cámara, permitiendo cooperar con armas especiales sin fuego amigo.
* **Protección de entorno:** La estructura del portal en superficie y la cámara subterránea tienen protección total contra colocación, rotura de bloques o explosiones. Al finalizar el evento (victoria, derrota o límite de tiempo de `25 minutos`), los jugadores son teletransportados de vuelta a la salida en superficie y tanto la cámara como la grieta se limpian automáticamente.

---

## 2. Flujo del Evento: Defensa del Núcleo (4 Oleadas)

1. **Apertura y Preparación (`60 segundos`):**
   * Al aparecer la Grieta en un punto despejado de superficie, se anuncia globalmente con coordenadas (`X, Z`).
   * Los jugadores entran interactuando con el núcleo del portal, apareciendo en la antesala segura de la cámara subterránea.
   * El ritual de defensa comienza automáticamente tras `60 segundos` desde el primer ingreso (o al interactuar con el **Núcleo Astral** central para iniciarlo antes).
2. **El Núcleo Astral (Objetivo):**
   * Entidad/estructura cristalina turquesa en el centro de la sala con barra de jefe (`BossBar`) de integridad ($500\text{ HP}$).
   * Durante la defensa, cada jugador agachado junto al núcleo puede recuperar 20 PV cada 4 s. El cupo compartido de 100 PV se renueva por oleada. Al superar las dos primeras oleadas con el núcleo vivo, recupera hasta 30 PV en cada transición. Al superar la tercera, vuelve a 500/500 PV y el equipo dispone del cupo manual completo para la cuarta. [Condiciones de reparación](docs/feedback/grieta_0_1_100.md).
   * Si su integridad llega a $0\text{ HP}$, el Núcleo colapsa, no se genera recompensa y todos los jugadores son expulsados a la superficie.
3. **Progresión de Oleadas (`~6 minutos` en total):**
   * **Oleada 1 — Acechadores Umbríos (`75 s`):** Zombis y Esqueletos corruptos con velocidad aumentada que priorizan avanzar directamente hacia el Núcleo.
   * **Oleada 2 — Incursores y Tiradores del Vacío (`90 s`):** Esqueletos arqueros en plataformas elevadas laterales + invocadores menores que aplican *Oscuridad I* breve (`2 s`).
   * **Oleada 3 — Rompedores de Obsidiana (`90 s`):** Devastadores y Brutos corruptos con alta resistencia al empuje que golpean el Núcleo con daño pesado (ideal para el *Martillo Telúrico* y los *Puños Sísmicos*).
   * **Oleada 4 — Heraldo del Eclipse (`105 s`):** Minijefe corrupto de élite acompañado de refuerzos rápidos. Tiene 400 PV. Cuando hay 2, 3 o 4 defensores simultáneos en la cámara, el daño necesario para agotar la vida restante se multiplica por 1,4, 1,8 o 2,2. El máximo alcanzado se mantiene hasta el final del encuentro. Al derrotarlo o resistir hasta completar la purificación final, el Núcleo emite un pulso de luz y desbloquea el **Cofre Astral Sellado**.

---

## 3. Cofre de Recompensas Instanciado (Botín Independiente por Jugador)

**0.1.107 · Por validar.** Tras la victoria hay 30 segundos para recoger el premio en el altar. Cada defensor con al menos 25 PV de daño propio a enemigos de esa grieta puede consultar su tirada personal. Después el grupo regresa a la superficie y se restaura el terreno.

Al tocar cualquiera de los tres cofres se abre una ventana con los nombres, cantidades, iconos y niveles de los libros. El defensor puede retirar una pila, recoger todo o cerrar. Puede volver durante la visita para recoger lo que dejó. Las tiradas pertenecen a cada jugador. Los cofres ocultos de materiales y provisiones están disponibles desde la preparación. [Botín de exploración y prueba](docs/feedback/grieta_0_1_107.md).

El usuario eligió mantener esta interfaz para los tres cofres. El ensayo físico de la 0.1.110 quedó retirado en 0.1.111. [Uso y prueba breve](docs/pruebas/libros_equipo_propio_0_1_112.md).

### Tabla de Recompensas del Cofre Instanciado

| Categoría | Ítem / Recompensa | Cantidad | Probabilidad |
| :--- | :--- | :--- | :--- |
| **Reparación Especial** | **Núcleo de Reparación Astral** (`warland_meteor:astral_repair_core`) — Restaura el 100 % de la durabilidad de una pieza de equipo de la forja de Venue. | `1` | `75%` |
| **Catalizadores Raros** | **Eco de Fragmento** (`minecraft:echo_shard`) / **Rosa de Wither** (`minecraft:wither_rose`) | `2–3` | `85%` |
| **Catalizadores de Forja** | **Fragmento de Amatista** (`minecraft:amethyst_shard`) / **Polvo de Blaze** (`minecraft:blaze_powder`) | `6–10` | `100%` |
| **Encantamientos Vanilla** | Libros encantados de rango alto (*Protección IV*, *Irrompibilidad III*, *Filo IV–V*, *Poder IV–V*, *Botín III*) | `1` | `100%` |
| **Encantamientos Nuevos** | Libro Encantado Personalizado de Warland 3 (*Sifón Astral I*, *Impulso Cinético I* o *Égida de Contraataque I*) | `1` | `60%` |

---

## 4. Encantamientos de Warland y yunque vanilla

En la 0.1.109 el yunque usa exclusivamente la pantalla y las operaciones vanilla. El núcleo es un material nativo para reparar el equipo de Venue. La aplicación y la fusión de los libros especiales quedan en pausa. Las habilidades siguen activas en el equipo que ya las recibió. [Prueba y alcance](docs/feedback/grieta_0_1_109.md).

En 0.1.112 se elige una pieza propia de la mochila por su nombre y ranura. El toque normal del yunque abre la interfaz vanilla. [Uso y prueba breve](docs/pruebas/libros_equipo_propio_0_1_112.md).

### 4.1. Catálogo de Encantamientos de Warland 3

1. ***Sifón Astral I–II*** *(Compatible con: Espadas, Hachas, Lanza Astral, Dagas de Sombra, Guadaña del Vacío, Martillo Telúrico, Báculo de Quitina, Arcos)*
   * **Efecto:** Al eliminar a una entidad enemiga (jugador o criatura hostil), absorbe energía residual y restaura salud al portador:
     * **Nivel I:** $+1\text{ HP}$ ($0.5\text{ corazones}$).
     * **Nivel II:** $+2\text{ HP}$ ($1\text{ corazón}$).
   * **Balance:** Cooldown interno de `4 segundos` por jugador para evitar curación abusiva frente a grupos masivos de mobs.

2. ***Impulso Cinético I–II*** *(Compatible con: Botas vanilla y botas especiales de Luz, Oscuridad, Quitina y Geoda)*
   * **Efecto:** Activa el impulso vertical al **saltar desde el suelo mientras ya estás esprintando**. Agacharse + saltar conserva la inmersión de Quitina. Alturas previstas por nivel:
     * **Nivel I:** Salto vertical potenciado de hasta **`2.5 bloques` de altura** e inmunidad al daño de caída equivalente a esa elevación.
     * **Nivel II:** Salto vertical potenciado de hasta **`3.5 bloques` de altura** e inmunidad al daño de caída equivalente a esa elevación.
   * **Balance:** Cooldown de `5 segundos`. Solo se activa con contacto en el suelo (sin doble salto en el aire ni desplazamiento horizontal que compita con el *Paso Umbrío* de las Dagas de Sombra).

3. ***Égida de Contraataque I–II*** *(Compatible con: Pecheras vanilla y pecheras especiales de Luz, Oscuridad, Quitina y Geoda)*
   * **Efecto:** Funciona por acumulación predecible de impactos recibidos en combate: cada **4 golpes** recibidos, la pechera se carga (emitiendo un sonido agudo de amatista templada); el **5.º golpe** libera automáticamente una onda defensiva de **`3 bloques` de radio** alrededor del portador:
     * **Nivel I:** Empuja a los atacantes cercanos, inflige $2\text{ HP}$ ($1\text{ corazón}$) de daño de retorno (`canAffectTarget`) y otorga **Absorción I** ($2\text{ corazones}$ amarillos) durante `4 segundos`.
     * **Nivel II:** Empuja a los atacantes cercanos, inflige $3\text{ HP}$ ($1.5\text{ corazones}$) de daño de retorno (`canAffectTarget`) y otorga **Absorción I** ($2\text{ corazones}$ amarillos) durante `6 segundos`.
   * **Balance:** Cooldown de `10 segundos` tras activarse la descarga.

### 4.2. Uso y costes de los libros de Warland

* **Aplicación y fusión.** Agacharse con el libro y usar sobre piedra o tierra abre el selector de equipo. Elegir la pieza o el segundo libro confirma el coste mostrado.
  * **Aplicar Nivel I a un ítem:** Coste de **`5 niveles` de experiencia**.
  * **Combinar dos libros de Nivel I $\rightarrow$ Nivel II:** Coste de **`6 niveles` de experiencia**.
  * **Aplicar Nivel II a un ítem (o subir de Nivel I a II):** cuesta **10 niveles de experiencia**. Una pieza con nivel I admite otro libro I del mismo encantamiento o un libro II. El máximo es II.
* **Compatibilidad total:** Los encantamientos personalizados conviven en el mismo ítem junto a encantamientos vanilla (por ejemplo, *Protección IV* + *Irrompibilidad III* + *Égida de Contraataque II*), preservando nombre personalizado, durabilidad y estadísticas base.

---

## 5. Parámetros Configurables del Addon (`config.js`)

```javascript
export const VOID_RIFT_CONFIG = {
  autoSpawnEnabled: false,          // false en desarrollo (invocación manual por admin)
  spawnIntervalMinutes: 1440,
  maxEventDurationMinutes: 25,
  exteriorPvpRadiusBlocks: 100,
  dungeonCenterY: -45,
  coreMaxHealth: 500,
  prepTimeSeconds: 60,
  participationMinDamage: 25,       // Daño mínimo para habilitar el cofre instanciado
  anvilCosts: {
    applyLevel1Xp: 5,
    combineBooksXp: 6,
    applyLevel2Xp: 10
  },
  enchantments: {
    astralSiphonCooldownSec: 4,
    kineticLeapCooldownSec: 5,
    counterAegisHitsRequired: 4,
    counterAegisCooldownSec: 10
  }
};
```