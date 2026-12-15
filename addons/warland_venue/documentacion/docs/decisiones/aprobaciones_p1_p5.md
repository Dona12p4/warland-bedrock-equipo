# Aprobación Técnica y Decisiones (P1 – P5) — Impacto Astral (Warland 3)

**Estado:** Aprobado para iniciar implementación (Hito 0A).
**Referencia:** `diseno_addon_meteorito.md` (30 de noviembre de 2026).

---

## 1. Resolución de Decisiones Pendientes (P1 – P5)

Se aprueba la ficha técnica redactada en `diseno_addon_meteorito.md` bajo las siguientes resoluciones definitivas:

* **P1 — Conservación de inventario y muerte:**
  * **Decisión:** Aprobada la recomendación de Codex. Se mantiene la muerte real dentro del ámbito activo como requisito principal.
  * **Condición de avance:** Priorizar la investigación y prueba de conservación nativa reversible (`keepOnDeath`) durante el Hito 0A. Si los ensayos con tótems, contenedores transportados o ítems de otros addons demuestran riesgo de pérdida o duplicación, detener esa ruta y presentar los resultados antes de considerar la alternativa de derrota simulada.

* **P2 — Alcance de PvP y forma del área:**
  * **Decisión:** Aprobada la recomendación de Codex. `warland_venue` no modificará gamerules globales del mundo (`pvp` ni `keepInventory`).
  * **Delimitación espacial:** El radio de 50 bloques alrededor del cráter funcionará como un **cilindro horizontal con límites verticales (suelo y techo) acotados** al punto de impacto, evitando afectar cuevas profundas o construcciones aéreas. El PvP del evento se autoriza únicamente entre participantes ubicados dentro de ese cilindro y fuera de cualquier zona excluida.

* **P3 — Cinemática y compatibilidad con `warland_sports`:**
  * **Decisión:** Aprobada la recomendación de Codex. No se modificará ni acoplará el runtime de `warland_sports`.
  * **Implementación MVP:** Mantener el proveedor opcional de ocupación; mientras no exista integración directa, la cámara cinemática se gobernará mediante interruptor/sesión administrativa (omitiéndose automáticamente si el estado del jugador es desconocido o inseguro) para permitir entregar un candidato jugable sin bloqueos.

* **P4 — Dimensiones, balance económico y comportamiento temporal:**
  * **Decisión:** Aprobados los parámetros iniciales propuestos:
    * **Escala:** Meteorito de ~9 bloques de diámetro apoyado sobre terreno comprobado (sin excavación destructiva).
    * **Economía:** 24 bloques extraíbles de núcleo por meteorito (1 fragmento bruto por bloque, sin multiplicación por Fortuna ni obtención del bloque con Toque de seda) y un tope ordinario de 2 meteoritos semanales en producción.
    * **Reloj:** Tiempo real absoluto. Si el servidor permanece apagado y supera el plazo de 30 minutos, al reiniciar el evento pasará directamente a fase de limpieza sin reaperturas ni recompensas tardías.
    * **Zonas:** Las coordenadas reales de búsqueda y exclusión del servidor de producción se entregarán antes de la migración final; durante el desarrollo usar parcela de laboratorio explícita.

* **P5 — Interruptores iniciales y arquitectura de paquetes:**
  * **Decisión:** Aprobado. Empaquetado totalmente independiente en `venue/` (`warland_venue_<versión>.mcaddon`) con UUID, namespace (`warland_venue:*` / `warland_meteor:*`) y estado propios, copiando y caracterizando únicamente módulos puros necesarios sin enlace de ejecución con Sports.
  * **Estado por defecto:** Evento, cámara, modo reducido y diagnóstico apagados inicialmente, habilitados por comandos o menú administrativo durante las pruebas.

---

## 2. Instrucción de Ejecución para Codex

> **Luz verde para ejecutar el Hito 0A (Base y ensayo de capacidades) y crear la estructura del proyecto en `warland_3/venue/`.**
>
> * Procede con la creación del árbol de proyecto aislado, los ensayos de conservación nativa de inventario y las primeras pruebas geométricas del meteorito en Blockbench siguiendo la estética oscura/astral aprobada.
> * Mantén `sports_data/` y `warland_sports` estrictamente en solo lectura.