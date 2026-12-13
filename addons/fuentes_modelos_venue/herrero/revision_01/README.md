# Herrero Nómada · fuente de estudio R1

**Arte R1 aprobado.** [Integración R2](../revision_02/README.md) en 0.1.66 Por validar en cliente. [Galería y vídeo](../../../previews/herrero/revision_01/index.html). Diseño autorizado: [herrero_warland.md](../../../herrero_warland.md). Alcance: NPC, campamento y gesto de forja; sin armaduras, lógica del evento ni cambios en packs.

## Archivos

- `herrero.bbmodel`: NPC (33 cubos), edición Blockbench 5. `herrero_blockbench4.bbmodel`: copia compatible con Blockbench 4.
- `campamento.bbmodel`: escena de 168 elementos incluidos NPC, suelo de estudio y dos planos de fuego; `campamento_blockbench4.bbmodel` para Blockbench 4.
- `herrero_atlas.png`: atlas original 512 × 512 con 31 zonas de material; densidad de referencia 16 texeles por bloque, no una textura de 512 píxeles aplicada a cada bloque.
- `*.geo.json`, `*.animation.json`: exportaciones MCP de estudio, fuera de RP/BP. No son un paquete jugable.
- `preparar.py`: autoría reproducible del atlas y operaciones MCP. `*.ops.json`: lotes de creación; `materiales.json`: posiciones del atlas.
- `validacion_mcp.json`, `comprobacion.json`: comprobaciones técnicas, sin validación de cliente.

## Edición y reproducción

Abrir la copia correspondiente a la versión de Blockbench. Seleccionar `animation.warland_venue.herrero.estudio_reposo` para ocultar el martillo de la mano, o `animation.warland_venue.herrero.estudio_forja` para verlo trabajar. En el estado sin animación existen ambas variantes de martillo como piezas de autoría.

Ejecutar `python venue/models_src/herrero/revision_01/preparar.py` sólo regenera PNG/operaciones, no cambia `.bbmodel` ni los packs. Para reconstruir un modelo, `bbmodel_create` (bedrock, box_uv false, resolución 512²), seguido por `bbmodel_edit` con su `*.ops.json`. Después validar y exportar con MCP; regenerar las copias Blockbench 4 si se necesitan. No sobrescribir esta revisión cuando se apruebe: crear R2 para cambios posteriores.

## Parámetros artísticos

16 unidades por bloque. NPC: altura aproximada 34,2 unidades (2,14 bloques). Campamento: base de estudio X/Z −56…56, sin intención de sustituir el terreno del servidor. El martillado dura 1,6 s: brazo 67°→135° entre 0 y 0,65 s, pausa hasta 0,79 s, contacto 0,95 s, recuperación hasta 1,6 s. Hay un pequeño rebote a 75°. Son ángulos de autoría Blockbench; la exportación adapta las convenciones Bedrock.

Chispas: visibles aproximadamente entre 0,93 y 1,36 s del ciclo, sólo maqueta. Fuego en dos planos cruzados con alfa; no añade luz al mundo ni presume material emisivo. El acabado de partículas, luces, efectos finales por rama y sincronización con una transacción real queda para la integración posterior.

## Límites

El estudio no establece entidades para cada objeto ni obliga a usar toda la escena como una única entidad. La futura integración separará NPC, decoración y bloques/estructura según el diseño técnico. Tampoco implementa santuario, interacción, cuota o preservación de inventario. Se conservan sin cambios el addon 0.1.65 y Sports.

Las puertas MCP de estructura, referencias, dimensiones y animación pasan; se admiten los dos planos de fuego y detalles finos de ≥0,09 unidades. No se exige simetría porque el atuendo y el campamento son deliberadamente asimétricos, ni ausencia de solapes entre piezas constructivas. Esto no equivale a comprobar colisiones en Minecraft.
