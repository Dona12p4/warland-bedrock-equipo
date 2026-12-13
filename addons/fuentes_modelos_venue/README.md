# Fuentes del meteorito

[Inicio de Venue](../README.md) · [Vistas comparativas](../previews/README.md).

**Fuente actual del herrero:** [R5: textura vanilla, martillo y chispas](herrero/revision_05/README.md), integrada en 0.1.69, Por validar en cliente.

**Antecedente:** [Herrero y campamento R1](herrero/revision_01/README.md), arte aprobado; modelos Blockbench, atlas original y animación de martillado. [Integración R2](herrero/revision_02/README.md) en 0.1.66 Por validar en cliente. Armaduras fuera de esta etapa.

## Fuentes vigentes y trabajo previsto

El siguiente resumen de materiales corresponde a **0.1.28**; la entrega vigente es **0.1.69**. Los [cuatro materiales astrales](items/astral/README.md) usan brutos R1 y refinados R4 aprobados. La textura vigente del meteorito procede de [materiales R11](meteorito/revisiones/revision_11/materiales/materiales.json): roca R9 y brillo de grietas, conservados en entregas posteriores. Ver [historial](../HISTORIAL_VERSIONES.md) para separar fuente artística y cambios del motor.

Lanza/Guadaña: [plan documental](../docs/disenos/diseno_base_combate_forja.md); [R1 aprobada](../previews/armas/revision_01/README.md) y [primera pareja PNG32/animaciones](items/weapons/README.md) integradas en 0.1.28; cliente pendiente. Las filas siguientes son **antecedentes históricos**, con el estado que tenían entonces; no indican qué materiales debe cargar el generador actual.

| Uso | Fuente |
|---|---|
| Forma R8 integrada en 0.1.18 | [Modelo, reglas y comprobaciones](meteorito/revisiones/revision_08/README.md). Masa y tres fragmentos bajos, 24 núcleos, mismas texturas. Forma R8 Por validar; nocturno 0.1.17 aceptado. |
| Prototipo histórico de adaptación R8 | [Prototipo, resultados y límites](meteorito/revisiones/revision_08/integracion/README.md). 24 núcleos; apoyo posterior al corredor, reubicación acotada. Implementación incremental en addon desde 0.1.18; aquí se conserva el estudio previo. |
| Entidad con atlas R6 aprobado | [Editable R6](meteorito/revisiones/revision_06/meteorito_astral.bbmodel) y [estado de aprobación](meteorito/revisiones/revision_06/README.md). |
| Geometría y animación R3 usadas por el generador | [Fuente R3](meteorito/meteorito_astral.bbmodel), `meteorito/exports/` y [registro artístico histórico](meteorito/README.md). |
| Atlas aprobado | [PNG R6](meteorito/revisiones/revision_06/materiales/meteorito_astral.png). |
| Proyección del atlas a bloques de 0.1.11 | Generada desde `addon/tools/meteor_surface.mjs`; [criterio y evidencia](../evidencias/0.1.11/materiales/criterio.md). |
| Núcleos legibles, entrega 0.1.12 | [Materiales R7](meteorito/revisiones/revision_07/materiales/README.md) y [cuerpo editable](meteorito/revisiones/revision_07/cuerpo_material_legible.bbmodel). Conserva la entidad R6; corteza sin falsas vetas. Por validar en cliente. |
| Versiones anteriores e iteraciones | `meteorito/revisiones/`; se preservan para interpretar aprobaciones y comparaciones. |

`cuerpo_materiales_r6.bbmodel` y los tiles de bloque de esa comparación son propuestas rechazadas. No deben sustituir los materiales proyectados de la 0.1.11. Los modelos históricos no son duplicados descartables solo porque compartan geometría: registran materiales y animaciones de cada revisión.
