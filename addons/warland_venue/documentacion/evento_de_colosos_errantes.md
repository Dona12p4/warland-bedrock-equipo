# Warland 3 · Evento de Colosos Errantes (Ciempiés Astral y Coloso de Geoda)

**Estado:** Especificación técnica completa aprobada por el usuario (9 de diciembre de 2026).  
**Versión objetivo del servidor:** Minecraft Bedrock 1.26 (`@minecraft/server`).  
**Dependencias:** Arquitectura base de combate (`canAffectTarget`), diario de recuperación de terreno y sistema de PvP regional dinámico.

---

## 1. Visión General y Variantes por Bioma

El evento introduce dos criaturas colosales itinerantes que recorren una trayectoria en línea recta (con adaptación al relieve superficial y sin destruir bases ni contenedores de jugadores), soltando **sus propios fragmentos exclusivos** al recibir daño mientras avanzan:

| Criatura | Identificador reservado | Bioma exclusivo | Recurso exclusivo que suelta | Desenlace al terminar ruta/tiempo |
| :--- | :--- | :--- | :--- | :--- |
| **Ciempiés Astral** | `warland_meteor:astral_centipede` | **Desierto** (`desert`) | **Fragmento Quitinoso del Desierto** (`warland_meteor:centipede_fragment`) | Se hunde bajo la arena con partículas y sonido sísmico, desapareciendo sin dejar rastro. |
| **Coloso de Geoda** | `warland_meteor:geode_colossus` | **Sabana** (`savanna`) | **Fragmento Lítico de Geoda** (`warland_meteor:colossus_fragment`) | Se petrifica en su posición final transformándose en una **formación rocosa/montaña natural** (sin minerales extraíbles). |

> **Nota de economía:** Ninguna de las dos criaturas suelta Fragmentos Astrales (`warland_meteor:fragment`). Sus fragmentos propios alimentan ramas independientes de equipamiento sin inflar la economía del meteorito.

---

## 2. Ciclo de Aparición, Ruta y Duración

* **Modo Desarrollo vs. Producción:**
  * **Fase de pruebas (actual):** El evento automático permanece desactivado por defecto (`autoSpawnEnabled: false`). Solo un administrador/operador puede invocar manualmente a cualquiera de las dos criaturas mediante comando o evento de script (`/scriptevent warland:spawn_centipede` y `/scriptevent warland:spawn_colossus`).
  * **Configuración del addon:** Todos los parámetros (activación automática, intervalo de aparición, distancia de recorrido, vida máxima, radio PvP, cooldowns y duración) quedan expuestos en `COLOSSUS_EVENT_CONFIG` para activarlos cuando se desee.
* **Operación desde 0.1.92:** un operador puede activar el calendario en Desarrollo → Programación de eventos → Colosos errantes. Los intervalos se guardan por mundo. [Ajustes y prueba](docs/feedback/programacion_0_1_92.md).
* **Selección de origen y ruta:**
  * Al iniciar, localiza un claro despejado dentro del bioma correspondiente (**Desierto** o **Sabana**), lejos de construcciones y contenedores protegidos.
  * Traza una ruta direccional de **`600` a `900` bloques** en línea recta controlada (ajustando altura al terreno sin atascarse en árboles o desniveles).
  * Envía un aviso global con las coordenadas iniciales (`X, Z`) y el rumbo general de avance.
* **Duración estricta:**
  * El recorrido tiene una duración de **mínimo 15 minutos y máximo 20 minutos** (ajustando la velocidad de desplazamiento para cubrir la distancia dentro de esa ventana).
  * Si se agota el tiempo o alcanza el final de la ruta (o el 100% de daño), ejecuta su animación de retirada (enterrarse en la arena o petrificarse en montaña estéril) y finaliza el evento.

---

## 3. Mecánica de Daño y Desprendimiento de Fragmentos (Anti-Farm)

* **Progresión por umbrales del 10%:**
  * La barra de jefe (`BossBar`) se divide en **10 tramos iguales (cada 10% de vida máxima)**.
  * No suelta ítems por golpes individuales (evitando abuso con armas rápidas como las *Dagas de Sombra*).
  * Cada vez que los jugadores reducen un **10% de su vida total**, la criatura emite un crujido, se sacude y expulsa **2 a 3 fragmentos exclusivos** (tope estricto de **24 a 30 fragmentos máximos** en todo el evento).
  * Los fragmentos se expulsan hacia atrás/los costados con breve invulnerabilidad al fuego/explosiones para que los jugadores puedan recogerlos en carrera.
* **Protección de cierre:**
  * La criatura no puede ser asesinada prematuramente ni encerrada para farmeo infinito; al llegar al último umbral (`0%` restante) o cumplirse los `15–20 min`, suelta el último lote y ejecuta su desenlace (enterrarse o volverse montaña sin minerales).

---

## 4. Repertorio de Ataques y Comportamiento Defensivo

Para evitar que los jugadores desvíen a la criatura de su trayecto o la farmeen sin riesgo pegándose a un flanco, ambas entidades son **defensivas en movimiento** (no persiguen jugadores) y comparten un **cooldown global entre habilidades de `7 segundos`** para garantizar legibilidad en pantalla táctil:

### 4.1. Ciempiés Astral (`warland_meteor:astral_centipede` — Desierto)

1. **Sacudida de Espinas (Pasiva de umbral):**
   * **Disparador:** Al perder cada `10%` de vida máxima.
   * **Efecto:** Repele suavemente a los jugadores pegados a sus segmentos y aplica *Lentitud I* durante `2 s`.
2. **Latigazo Espiral 360° (Barrido de cola):**
   * **Disparador:** Cuando detecta **2 o más jugadores** pegados a sus flancos o cola durante más de `3 segundos`.
   * **Telegrafiado (`1.2 s`):** Detiene su avance, enrosca ligeramente la cabeza y emite chispas de cobre y ámbar desde la cabeza hasta la cola con sonido agudo de quitina/amatista.
   * **Ejecución:** Gira su cuerpo en un arco completo de **360°** en `0.6 s` barriendo un radio de `5.5 bloques`. Inflige **hasta 14 HP (7 corazones)** de daño, empuje radial fuerte y *Ceguera I* breve (`1.5 s`, efecto de arena levantada). Bloquear con escudo mitiga el daño directo.
3. **Emboscada de Arena (Inmersión relámpago):**
   * **Disparador:** Cada `20%` de pérdida de vida o si recibe daño sostenido a distancia sin jugadores cuerpo a cuerpo.
   * **Telegrafiado (`1.5 s`):** Se hunde parcialmente en la arena y genera partículas de arena + marca de advertencia bajo el jugador atacante más cercano (radio máximo `18 bloques`).
   * **Ejecución:** Emerge verticalmente en esa posición (`radio 3 bloques`), lanza al objetivo hacia arriba (`knockback` vertical moderado), inflige **hasta 16 HP (8 corazones)** y retoma inmediatamente su ruta hacia adelante sin perder el rumbo.

### 4.2. Coloso de Geoda (`warland_meteor:geode_colossus` — Sabana)

1. **Pisada Sísmica (Control frontal/inferior):**
   * **Disparador:** Cada `15 segundos` mientras avanza.
   * **Telegrafiado (`1.0 s`):** Partículas de polvo en el suelo alrededor de sus patas delanteras y sonido grave de piedra.
   * **Ejecución:** Empuje radial moderado (`radio 5 bloques`) para despejar a quienes bloqueen su paso.
2. **Desplome Sísmico Lateral (Aplastamiento de costado):**
   * **Disparador:** Cuando los jugadores se concentran en uno de sus flancos (izquierdo o derecho) pegados a su cuerpo.
   * **Telegrafiado (`1.5 s`):** Levanta las patas del lado atacado inclinando su cuerpo hacia el lado opuesto y emite un rugido grave con partículas de polvo bajo el flanco donde va a caer.
   * **Ejecución:** Se deja caer de costado contra el suelo aplastando un área lateral de `4 × 6 bloques`. Inflige **hasta 18 HP (9 corazones)**, *Lentitud II* (`2 s`) y empuje hacia afuera. Tarda `1.2 s` en incorporarse antes de reanudar la marcha.
3. **Mortero de Geoda (Descarga parabólica):**
   * **Disparador:** Cada `18–22 segundos` mientras camina, para presionar a atacantes a distancia o jugadores estáticos en retaguardia.
   * **Telegrafiado (`1.4 s`):** Los cristales de su cráter dorsal brillan y lanzan hacia arriba `3 a 4` esquirlas cristalinas con estela verde de geoda y marcas marfil.
   * **Ejecución:** Los proyectiles caen `1.5 s` después en un radio disperso alrededor de los jugadores dentro de `16 bloques` (marcando cada punto de caída en el suelo `0.8 s` antes del impacto). Cada impacto inflige **hasta 11 HP (5,5 corazones)** en un radio de `2 bloques` sin romper bloques del terreno. Bloquear con escudo mitiga el daño directo.

---

Equipo 0.1.88: Martillo Telúrico de 11 HP, Báculo de Quitina de 10 HP con ocho estaciones de mandíbulas. En duelo, las cuatro piezas de Geoda reducen el daño cuerpo a cuerpo residual un 15 % y las de Quitina el daño de proyectil residual un 20 %.

Las cifras anteriores son máximos por impacto. En 0.1.88 la intensidad alta aprobada se mide con Protección IV en cada una de las cuatro piezas: 3–4 corazones por impacto limpio. [Mediciones y prueba breve](docs/feedback/colosos_proteccion_iv_0_1_88.md).

## 5. Zona PvP Dinámica (Radio de 100 Bloques)

* **Aura PvP móvil:** Mientras cualquiera de las dos criaturas esté activa en el mundo, se habilita una **zona de PvP activo en un radio de `100 bloques`** centrado dinámicamente en la posición actual del jefe.
* **Reglas de combate:**
  * Dentro del radio de `100 bloques`, el PvP entre jugadores está habilitado para disputar el daño al jefe y los fragmentos expulsados.
  * Fuera de ese radio de `100 bloques`, prevalece la regla regional habitual del servidor.
  * Todos los ataques de área de las criaturas reutilizan el filtro central `canAffectTarget` (sin dañar mascotas domesticadas ni romper bloques o contenedores protegidos de jugadores).

---

## 6. Parámetros Configurables del Addon (`config.js`)

```javascript
export const COLOSSUS_EVENT_CONFIG = {
  autoSpawnEnabled: false,       // false durante desarrollo (solo invocación manual de admin)
  spawnIntervalMinutes: 1440,    // Configurable al activar en producción
  minDurationMinutes: 15,
  maxDurationMinutes: 20,
  routeDistanceBlocks: 750,
  pvpRadiusBlocks: 100,
  maxHealth: 2000,               // 200 HP por cada tramo del 10%
  fragmentsPerThresholdMin: 2,
  fragmentsPerThresholdMax: 3,   // Tope garantizado entre 24 y 30 fragmentos por evento
  globalAbilityCooldownSec: 7,   // Cooldown compartido entre habilidades del jefe
  petrifyBlocksOnEnd: true       // Coloso se convierte en montaña estéril al finalizar
};
```