# Primera pareja astral · fuentes de recursos

> R20 integrada en0.1.45: corrección TP; FP y reloj0.1.44 aceptados, intactos. [Registro de integración](../../../docs/disenos/tercera_persona_guadana_0_1_45.md); validación en cliente pendiente. Los README de los estudios conservan el estado de su creación.

> El usuario eligió fino84 deR11: [R20 integrada, conserva fino84](revision_20/README.md). R11 queda como estudio histórico.

Diseños de las cuatro armas aprobados por el usuario el 03/12/2026 con orden de iniciar el plan. Esta carpeta prepara **solo Lanza Astral y Guadaña del Vacío** para la primera entrega. Arco/Dagas conservan sus propuestas en [R1](../../../previews/armas/revision_01/README.md); no se publican ítems incompletos.

> Fuentes vigentes: Guadaña [R20](revision_20/README.md), reposos fino84 aceptados y barrido TP Por validar; FP aceptada [ind]; Lanza [R6](revision_06/README.md), aceptada visualmente. PNG aprobados conservados. El resto describe la exportación histórica R1.

## Texturas

- `astral_spear.png`, `void_scythe.png`: PNG RGBA 32×32, muestreo por vecino cercano de las fuentes aprobadas y umbral alfa 50%, sin repintar diseños. Las reducciones simplifican detalles pequeños; no son copias píxel a píxel de la fuente ampliada.
- `*_preview.png`: ampliaciones exactas 16× de los PNG finales para revisar los píxeles.
- [Procedencia y hashes](procedencia.json): fuentes, dimensiones, método y referencias oficiales fijadas.

Exportación técnica utilizada, desde la raíz de `warland_3`:

```bash
magick venue/previews/armas/revision_01/fuentes/lanza_astral.png -filter point -resize 32x32! -channel A -threshold 50% +channel PNG32:venue/models_src/items/weapons/astral_spear.png
magick venue/previews/armas/revision_01/fuentes/guadana_del_vacio.png -filter point -resize 32x32! -channel A -threshold 50% +channel PNG32:venue/models_src/items/weapons/void_scythe.png
```

Inspección visual del export realizada: siluetas continuas, punta turquesa, filo violeta, transparencia. **El tamaño final, posición en mano y animación necesitan cliente PC/móvil**; no se valida el aspecto por estos PNG.

## Generador e integración

[equipment_assets.mjs](../../../addon/tools/equipment_assets.mjs) exporta `EQUIPMENT_CATALOG`, `EQUIPMENT_ITEMS`, `EQUIPMENT_ATLAS_ENTRIES`, `EQUIPMENT_TEXTS`, `EQUIPMENT_RESOURCES` y `writeEquipmentAssets({write,copy})`.

`copy` mantiene el contrato de `assets.mjs`: entrada relativa a `models_src/meteorito`, destino relativo a `addon`. El generador comprueba el hash de los PNG antes de copiarlos. Atlas y textos se fusionan por el generador principal. No escribe manifiestos, versiones, scripts, recetas ni archivos instalados por sí solo.

Se conserva la apariencia Minecraft mediante **texture_meshes**, el mecanismo usado por la lanza vanilla: el motor obtiene la geometría del sprite transparente. El icono y el objeto en mano usan el mismo PNG; no hay una textura distinta de inferior calidad al cambiar de vista. Binding de mano por `q.item_slot_to_bone_name(c.item_slot)`; materiales vanilla con glint de encantamiento, sin PBR ni emisión de luz al mundo.

Lanza: animaciones de sujeción first/third y reacción al contacto cinético derivadas de las oficiales, con namespace propio. Se conservan las variables de ataque y uso del propietario; no se modifica `player.entity.json` ni la animación global del jugador. Guadaña: acento breve de barrido con amplitudes máximas 8°/24°/12°, ligado a `v.attack_time` del propietario y retorno a cero al terminar. El gesto de Usar no fuerza otro barrido ni una pose mantenida. Estos recursos no ejecutan daño.

Guadaña expone `warland_venue:scythe_use` vacío para el registro del componente por el coordinador al startup; el JSON no aplica habilidades. No incorpora food/shooter ficticios para provocar uso. Cadencia mecánica, eventos de uso y control táctil se comprueban en el motor, no mediante el generador.

## Referencias técnicas y límites

Fuentes oficiales consultadas el 03/12/2026 y fijadas en `referencias_oficiales/`:

- [Definición de netherite_spear](https://github.com/Mojang/bedrock-samples/blob/main/behavior_pack/items/netherite_spear.json): componentes cinéticos y de perforación, daño adicional 5, durabilidad 2030 y recarga de ataque 1,15 s. Se amplían solo máximos de alcance en +1,5; mínimo 2 y condiciones cinéticas se conservan.
- [Geometría oficial](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/models/entity/spear.geo.json), [animaciones](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/animations/spear.animation.json) y [controladores](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/animation_controllers/spear.animation_controllers.json).
- [Animación de jugador](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/animations/player.animation.json): `variable.attack_time` para la curva del golpe.
- [Daño de ítems](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_damage?view=minecraft-bedrock-stable): el valor es adicional al ataque base. Guadaña usa componente 7 como candidato para total nominal 8; la equivalencia real con hacha necesita la sonda del coordinador.
- [Swing duration](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_swing_duration?view=minecraft-bedrock-stable) afecta visuales, no frecuencia de ataque. No se importa el cooldown del hacha Java.
- [Interact button](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_interact_button?view=minecraft-bedrock-stable) y [Use modifiers](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/itemreference/examples/itemcomponents/minecraft_use_modifiers?view=minecraft-bedrock-stable): gesto de uso y botón táctil pendientes de prueba real.

Guadaña conserva compatibilidad de encantamientos de `axe`, max durability 2031 como candidato para la base, reparación con copia propia o netherite y no añade `digger`/tala. Equivalencia de desgaste, coste de reparación y filtros se comprueban con la forja; no se garantiza por definición estática. No hay recarga de ataque inventada ni raycast adicional de daño.

[Siete pruebas de recursos](../../../addon/tests/equipment_assets.test.js) comprueban IDs/atlas/textos, contrato nativo de alcance, ausencia de mecánicas no aprobadas, enlaces internos y huellas/PNG32. No equivalen a validación de Bedrock. Publicación y resultados del servidor los registra el coordinador.

Sonda inicial del coordinador en BDS 1.26.62.1 rechazó `fire_resistant: true` porque requiere objeto. Se corrigieron `fire_resistant` y `hand_equipped` a `{value:true}` y daño a `{value:n}` como la representación vanilla; regresión añadida. El relanzamiento nativo lo registra el coordinador.

Activas: el generador incorpora `warland_venue:astral_pulse` turquesa y `warland_venue:void_cut` violeta, con 10 partículas instantáneas, radio inicial0,3 y vida0,4s. Reutilizan `textures/particle/estela_astral`8×8, sin spin ni emisión continua; el coordinador los invoca una sola vez por activa. Son recursos de presentación y no causan daño. Apariencia/visibilidad en cliente pendiente.
