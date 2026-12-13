# Dirección gráfica: Warland Sports

Las referencias de `sports_data/Gemini_Generated_Image_*.jpeg` definen un estilo de **pixel art deportivo con contraste marcado**: siluetas claras, contorno azul marino, luz fría sobre blancos y grises, y acentos azules, verdes y naranjas. Se adapta a modelos cúbicos de Bedrock; las imágenes son referencias de estilo, no una garantía de que el motor reproduzca exactamente sus ángulos o proporciones.

## Aplicación a los objetos existentes

- **Frisbee:** cuerpo claro y aro azul en la variante azul, con aros rojo, gris y dorado en las demás. La silueta de inventario y el modelo comparten el concepto de disco con aro; los cuatro identificadores y colores se conservan.
- **Balón:** silueta escalonada y paneles oscuros sobre blanco para el clásico. Neón y retro conservan sus paletas e identificadores como variantes del mismo diseño.
- **Guantes:** base oscura, palma clara y acentos verdes y azules, con pequeño detalle naranja en el icono.
- **Botas:** se recoge la pareja de la referencia: una oscura con verde y otra azul con naranja. El usuario confirmó que las botas se ven bien sujetas al cuerpo del jugador.

Los iconos son PNG de 32 × 32 con transparencia y los mapas de entidades de 64 × 64. Las formas 3D se mantienen deliberadamente sencillas para PC y móvil. El generador reproducible es `warland3-addon/sports/ultimate_frisbee/models_src/make_reference_style.py`; sincroniza los mapas predeterminados incrustados en los `.bbmodel` con los del Resource Pack. Las variantes de color se seleccionan con los controladores de render existentes. Las entradas antiguas `make_frisbee_textures.py` y `make_soccer_textures.py` redirigen al generador compartido.

## Verificación en Bedrock

El 1 de diciembre de 2026, el usuario confirmó que todos los modelos se ven bien sujetos al cuerpo, incluidas las botas. Sigue abierta la revisión de variantes y de situaciones concretas por plataforma, como ver el equipo de otro jugador en movimiento, el disco en vuelo y el balón en el suelo.
