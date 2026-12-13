# Warland 3 · Evento del Herrero Nómada y Forja Ancestral

**0.1.118.** «Previsualizar aquí» inspecciona el claro situado delante del operador. Permite confirmar en ese mismo centro o cancelar. [Uso y prueba](docs/pruebas/vista_de_parcela_0_1_118.md).

**Colocación desde 0.1.114.** El operador puede invocar desde un desnivel de hasta cuatro bloques. El campamento busca un claro plano próximo que respete contenedores, ocupantes y exclusiones. [Reglas y prueba](docs/pruebas/colocacion_y_rendimiento_0_1_114.md).

> Actualización 0.1.74: visitas ON aprobadas para el lote, cupo 2 por jugador/visita, santuario y ciclo persistente; programación del Herrero y meteorito desde menú. Automatismos inicialmente OFF. Recuperación guiada y ensayo con muestras. Nuevas funciones Por validar, armaduras fuera de alcance. Compras básicas personales con miembro aceptadas en 0.1.73. [Diseño/límites](docs/disenos/visitas_herrero_programacion_0_1_74.md) · [Guion único](docs/feedback/visitas_herrero_0_1_74.md).

**Estado:** Especificación de diseño aprobada por el usuario (3 de diciembre de 2026).  
**Dependencias:** `progresion_mineral_astral.md` y `armas_astrales_y_oscuridad.md` (reutiliza la base común de **Forja Segura**).

---

## 1. Ciclo de aparición y ubicación

* **Naturaleza del evento:** Evento temporal en el Overworld donde un **Herrero Nómada** instala un campamento con su forja portátil.
* **Frecuencia:** Configurable (por defecto cada **48–72 horas** o tras **2–3 eventos de *Impacto Astral*** completados).
* **Selección de terreno:** Claro despejado en el Overworld (radio `200` a `800` bloques del spawn global), evitando océanos, lava, barrancos pronunciados y contenedores/construcciones de jugadores (reutilizando las guardias de protección del meteorito).
* **Anuncio global:** Al asentarse, envía un mensaje global con **coordenadas exactas (`X, Y, Z`)** y sonido de yunque/campana sutil.
* **Duración y retirada:**
  * Permanece activo durante **35 minutos** (configurable entre 30 y 45 min).
  * A los **5 minutos restantes**, anuncia que está recogiendo su campamento.
  * Al finalizar el tiempo, el NPC y la estructura del campamento se retiran limpiamente mediante el diario de recuperación, restaurando el terreno original sin dejar bloques ni ítems sueltos.

---

## 2. Campamento y reglas de Santuario (No-PvP)

* **Estructura compacta (aprox. 7×7 bloques):**
  * Carpa textil con detalles en tonos turquesa (Luz) y púrpura (Oscuridad).
  * Estación de forja visual (yunque, piedra afiladora, fuego de almas/partículas astrales y barriles decorativos vacíos).
  * **NPC Herrero Nómada** (`warland_meteor:nomad_blacksmith`) ubicado frente a la forja.
* **Protección de estructura y NPC:**
  * Todos los bloques colocados por el campamento son **indestructibles** mientras el evento esté activo.
  * El Herrero es **invulnerable** a todo tipo de daño, inmóvil en su puesto (inmune a empujes, cañas de pescar, botes, vagonetas y pociones).
* **Zona Neutral (No-PvP):**
  * En un **radio de 15 bloques** alrededor del centro del campamento se desactiva completamente el daño PvP y el empuje entre jugadores.
  * Garantiza que los jugadores en dispositivo móvil puedan navegar la interfaz de forja con tranquilidad sin ser atacados con el menú abierto.

---

## 3. Reglas de economía, combustible y límite por visita

* **Combustible obligatorio:** Además de los lingotes refinados y la pieza base requeridos por cada receta, el Herrero exige **2 Polvos de Blaze (`minecraft:blaze_powder`)** por cada trabajo de forja para alimentar su crisol portátil.
  * **Recordatorio expreso del usuario (5 de diciembre):** pedir este combustible al jugador tanto para armas como para armaduras. Debe figurar en oferta y confirmación; sin los dos polvos no se cobra ningún material. Se consume con la operación completa, sin una confirmación adicional. Es requisito antes de habilitar equipo personal; 0.1.71 conservaba el coste anterior; 0.1.72 ya integra el cobro en muestras y prueba personal de operadores, Por validar en cliente. [Plan y pruebas](docs/disenos/salida_forja_personal_A2.md).
* **Límite por aparición:** Cada jugador puede realizar un **máximo de 2 forjas por visita** del Herrero.
  * El contador se persiste por jugador e identificador único de visita (`visitId`) mediante `DynamicProperties`, de modo que desconectarse o cambiar de equipo no reinicia el cupo.
  * Cuando un jugador agota sus `2/2` forjas, el Herrero le indica que debe esperar a su próxima visita al mundo.

---

## 4. Tabla consolidada de recetas en el Herrero

Todas las recetas requieren **+ 2 Polvos de Blaze** adicionales como combustible:

### Rama de la Luz (Turquesa)
| Resultado | Pieza base requerida | Lingotes de Luz Refinados | Combustible |
| :--- | :--- | :---: | :---: |
| **Botas Astrales de Luz** | Botas de Netherite | **1** | 2 Polvos de Blaze |
| **Casco Astral de Luz** | Casco de Netherite | **2** | 2 Polvos de Blaze |
| **Pantalones Astrales de Luz** | Pantalones de Netherite | **2** | 2 Polvos de Blaze |
| **Peto Astral de Luz** | Peto de Netherite | **3** | 2 Polvos de Blaze |
| **Lanza Astral** | Lanza de Netherite | **1** | 2 Polvos de Blaze |
| **Arco de Horizonte** | Arco vanilla | **1** | 2 Polvos de Blaze |

### Rama de la Oscuridad (Púrpura)
| Resultado | Pieza base requerida | Lingotes de Oscuridad Refinados | Combustible |
| :--- | :--- | :---: | :---: |
| **Botas de la Oscuridad** | Botas de Netherite | **1** | 2 Polvos de Blaze |
| **Casco de la Oscuridad** | Casco de Netherite | **2** | 2 Polvos de Blaze |
| **Pantalones de la Oscuridad** | Pantalones de Netherite | **2** | 2 Polvos de Blaze |
| **Peto de la Oscuridad** | Peto de Netherite | **3** | 2 Polvos de Blaze |
| **Dagas de Sombra** | 2 Palos (`minecraft:stick`) *(sin base)* | **2** | 2 Polvos de Blaze |
| **Guadaña del Vacío** | Hacha de Netherite | **3** | 2 Polvos de Blaze |

---

## 5. Interfaz de usuario (`@minecraft/server-ui`) y Forja Segura

1. **Interacción nativa:** Al interactuar con el Herrero (`playerInteractWithEntity`), se abre un `ActionFormData` adaptado a pantalla táctil y PC con:
   * Muestra de cupo actual: `Forjas disponibles en esta visita: X/2`.
   * **Botón 1:** *Forja de Luz (Turquesa)*
   * **Botón 2:** *Forja de Oscuridad (Púrpura)*
   * **Botón 3:** *Crónicas de la Forja (Lore y guía rápida)*
2. **Confirmación explícita:** Al seleccionar una pieza, se muestra el resumen exacto de materiales a consumir (pieza base con sus encantamientos actuales, lingotes refinados y 2 polvos de blaze).
3. **Ejecución con Forja Segura:**
   * Valida compatibilidad de encantamientos antes de retirar materiales.
   * Transfiere el **100% de encantamientos, nombre personalizado y durabilidad proporcional** de la pieza base al ítem resultante (excepto *Dagas de Sombra*, que se forjan nuevas).
   * Si ocurre cualquier error o incompatibilidad, cancela la operación sin descontar materiales ni consumir el cupo de visita.
   * Al completar, emite sonido de yunque/forja y partículas turquesa o púrpura según la rama elegida.
