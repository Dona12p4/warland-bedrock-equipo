# R3 · acabado astral y presentación de armas

03/12/2026, corrección de `evidencias/test.mp4` sobre 0.1.29. Usuario acepta el funcionamiento observado y la animación de lanza; pide recuperar la identidad de su textura y corregir longitud/sentido de Guadaña.

## Lanza

Edición con imagegen integrado: R2 es la base de orientación/encuadre y la fuente aprobada R1 es referencia de estilo. [Fuente generada](generated_spear.png), [procedencia y hashes](procedencia.json), [entidad ampliada](astral_spear_entity_preview.png), [icono ampliado](astral_spear_item_preview.png). Hoja facetada turquesa, filo claro, pequeño engaste cian, mango oscuro y remate turquesa. No se recorta otra vez con la máscara vanilla: cortaría los detalles que se pidió recuperar. La silueta del sprite cambia ligeramente; la geometría, pose y animaciones de la lanza siguen idénticas a 0.1.29.

PNG de entidad e icono **32×32**; el icono recupera resolución R1 para conservar el engaste. La entidad apunta arriba-izquierda y el icono arriba-derecha. Exportación técnica por vecino cercano y alfa binaria, sin pintura por código. El icono es la reflexión horizontal de la entidad; no se generan dos acabados distintos.

```bash
magick generated_spear.png -filter point -resize 32x32! -channel A -threshold 50% +channel PNG32:astral_spear_entity.png
magick astral_spear_entity.png -flop PNG32:astral_spear_item.png
```

## Guadaña

Textura R1 intacta. [Geometría de herramienta, anclaje y límites](guadana_anclaje.md): 179 cubos con UV por texel, pivote en el mango, escala propuesta1.45 y orientación de hoja corregida en el modelo. Hereda swing de mano/brazo; no añade otro ataque.

## Criterio de animación

El tramo aproximado 52–54s del vídeo muestra el avance y regreso de lanza. Referencia fijada: reposo estable → gesto corto reconocible ligado al ataque/uso → contacto → retorno suave. Para Lanza es estocada; para Guadaña es barrido del brazo. No copiar una pose de arma de asta a todas las armas, ni añadir giros continuos, movimiento decorativo permanente o un segundo swing encima del vanilla. Primera y tercera persona deben mantener la empuñadura en la mano. Arco/Dagas siguen pendientes; esta regla no adelanta su implementación.

Geometría y [animaciones oficiales de lanza](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/animations/spear.animation.json) ya están fijadas en `../referencias_oficiales/`. Se conserva su contrato nativo, no se modifica `minecraft:player`.

Apariencia final y encuadre de esta revisión **Por validar en cliente**. Un PNG o una comparación matemática no valida cómo se sostiene en Minecraft.
