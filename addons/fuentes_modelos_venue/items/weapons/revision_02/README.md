# Armas · corrección de agarre y orientación R2

3 de diciembre de 2026. Responde a `Primeras impresiones.mp4` y `Repeticion.mp4`: Lanza vanilla retexturizada, Guadaña sostenida como herramienta/hacha. Fuentes de R1 y entrega 0.1.28 preservadas; esta carpeta es una nueva revisión.

## Diagnóstico comprobable

La [geometría de lanza oficial](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/models/entity/spear.geo.json) usa `texture_meshes` sobre **la textura de entidad**. En vanilla, esa textura mide 32×32 y su punta queda arriba a la izquierda; el icono mide 16×16 y apunta arriba a la derecha. R1 utilizó el mismo icono diagonal para ambos usos. La cabeza junto a la cámara de `Primeras impresiones` a65s y77s es coherente con esa inversión; se corrige la entrada del modelo, conservando los offsets nativos.

Guadaña tenía textura/geometría/offsets derivados de lanza (`position:[0,22,-24]`) y una rotación adicional por `attack_time`. Es una configuración de arma de asta, no el render de herramienta solicitado. Se retiran su attachable y sus tres recursos auxiliares; `minecraft:hand_equipped:{value:true}` deja el agarre y swing al render vanilla. [Contrato oficial](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_hand_equipped?view=minecraft-bedrock-stable).

**No se demostró un fallo de acceso a variables Molang.** El [player.entity oficial](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/entity/player.entity.json) declara públicas `fp_melee_spear_use_attachable_rotation_z`, `tp_melee_spear_use_attachable_rotation_z`, `fp_melee_spear_attack_attachable_rotation_z`, `tp_melee_spear_attack_attachable_position_z` y `attack_time`. Por tanto, no se eliminan animaciones nativas de lanza bajo la hipótesis de que esas variables sean siempre inválidas en custom items. Si un pack externo sustituye `player.entity`, su exposición debe revisarse con logs de cliente; no se sobrescribe `minecraft:player` desde Venue.

## Fuentes y exportación

| Uso | PNG final | Dimensión | Máscara |
|---|---|---|---|
| Inventario | [astral_spear_item.png](astral_spear_item.png) |16×16|74 píxeles visibles, alfa idéntico al icono vanilla|
| En mano | [astral_spear_entity.png](astral_spear_entity.png) |32×32|122 píxeles visibles, alfa idéntico a la entidad vanilla|

Vista ampliada: [icono](astral_spear_item_preview.png), [entidad](astral_spear_entity_preview.png). El retexturizado de colores se generó con **imagegen integrado**, usando la fuente vanilla como forma y la Lanza R1 como paleta. No se repintó por código. [Prompts](prompts.json), `generated_item.png` y `generated_entity.png` conservan las salidas.

La exportación técnica con ImageMagick reduce por vecino cercano y copia el alfa original vanilla con `CopyOpacity`; por eso la silueta es exacta incluso si la salida generativa contiene adornos. El icono generado se recorta a sus límites visibles antes de reducir; la entidad conserva el lienzo completo. Hashes y comprobación de alfa en [procedencia.json](procedencia.json). PNG vanilla originales sin editar.

```bash
magick generated_item.png -trim +repage -filter point -resize 16x16! -alpha off '(' vanilla_item_netherite_spear.png -alpha extract ')' -compose CopyOpacity -composite PNG32:astral_spear_item.png
magick generated_entity.png -filter point -resize 32x32! -alpha off '(' vanilla_entity_netherite_spear.png -alpha extract ')' -compose CopyOpacity -composite PNG32:astral_spear_entity.png
```

Fuentes vanilla de imagen: [entidad](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/textures/entity/spear/netherite_spear.png), [icono](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/textures/items/spear/netherite_spear.png). Geometría, animaciones y controladores nativos fijados en `../referencias_oficiales/`; geometría/animación generada solo cambia identificadores de namespace.

## Contrato del generador

`writeEquipmentAssets({write,copy,remove})` requiere ahora `remove` para retirar cuatro archivos propios del RP antes de escribir el nuevo conjunto. La lista exacta se exporta como `EQUIPMENT_REMOVED_RESOURCES`. No debe borrarse ningún otro archivo ni una entrega histórica.

`EQUIPMENT_TEXTURES` declara todas las copias `{file,texture,size,sha256}`: icono16, entidad32 y Guadaña32 original. `verify.mjs` debe usar esta lista para no asumir que todas las texturas son32 ni leer exclusivamente la procedencia R1. La textura de Guadaña permanece idéntica; desaparece su override de agarre, no el arma ni sus estadísticas.

Ocho pruebas de recursos pasan, incluyendo máscara vanilla exacta, geometría/animación nativas, enlaces de recursos y retirada de archivos anteriores. La comparación alfa usa ImageMagick en lectura. **No se ejecutó build ni servidor desde esta tarea.** La orientación/escala percibida, el swing real y los controles requieren la siguiente prueba del jugador; no se declaran validados por un PNG o por el BDS sin cliente.
