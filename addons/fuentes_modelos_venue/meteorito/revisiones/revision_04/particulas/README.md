# R4 · estela y despeje visual

Propuesta aislada del 2 de diciembre de 2026, basada en `venue/referencias/moodboard.jpeg` y `gemini_generated_video_b1998c8c.mp4`. **Integrada en 0.1.10; Por validar visualmente.** R3 y Sports permanecen intactos.

El vídeo concentra la estela en torno a la trayectoria y permite leer pronto el cuerpo tras el estallido. El moodboard usa humo de contorno pixelado y chispas violeta/cian. Se conservan los sprites existentes: su máscara de humo 16×16 y estrella 8×8 ya encajan; no se introduce una textura suave ni fuego naranja.

## Archivos completos y diferencias

Estos cuatro JSON conservan sus identificadores y rutas de textura del RP 0.1.9. Son candidatos para sustituir únicamente los cuatro efectos homónimos. La integración debe reproducirlos desde su fuente; editar solo el RP generado se perdería al compilar.

| Efecto | Antes, 0.1.9 | Propuesta R4 | Recuento conservado |
|---|---|---|---|
| `estela_humo_v2` | Esfera radio 1,5; tamaño 0,9→1,7; vida 1,8 s; alfa 0,95→0,6→0 | Radio 0,85; tamaño 0,65→1,15; vida 1,6 s; alfa 0,7→0,3→0. Gris violáceo algo más legible, contorno estrecho. | 7 por emisión |
| `estela_chispas_v2` | Superficie de esfera radio 2,1; tamaño 0,22; vida 1,2 s | Volumen de esfera radio 1; tamaño 0,24; vida 1 s. Nacimiento violeta `#A040FF` aproximado y transición cian `#00F0D0`, con alfa 1→0,8→0. | 5 por emisión |
| `polvo_relevo` | Esfera radio 5, centro Y+2; tamaño 1→2,2; vida 1,8 s; alfa 0,9→0,6→0 | Anillo horizontal radio 4,8, Y+0,6; tamaño 0,5→1; vida 0,85 s; alfa 0,45→0,15→0. El polvo sale por la base y deja visible la mitad superior. | 32 por emisión, tres emisiones |
| `cobertura_relevo` | Esfera radio 3,8, Y+2; tamaño 1→2,2; vida 1,1 s; alfa 0,9→0,6→0 | Misma esfera; tamaño 0,75→1,25; vida 0,75 s; alfa 0,7→0,25→0. Mantiene cobertura breve para el fundido sin nube persistente. | 48 una vez |

Las tres claves de color/alpha están en edades normalizadas 0, 0,6 y 1. Los valores de tamaño son los parámetros del JSON; no una medición de ancho en pantalla. Se conservan velocidad inicial, dinámica, dirección de la estela, duración del emisor, intervalos de invocación y tiempos de cámara. Tampoco se modifican flash, onda expansiva, explosión inicial, escombros ni sonido.

## Presupuesto y despeje

`Presentation.ts` emite una tanda de estela cada dos ticks durante los 60 ticks de caída V3: hasta 30 tandas, 210 partículas de humo y 150 chispas, como antes. El comentario de `assets.mjs` que dice «máximo 16» corresponde a la duración anterior y no describe V3. La propuesta reduce vida, dispersión y superficie de humo; no aumenta llamadas ni cantidades. Esto no demuestra FPS móvil.

El polvo de relevo se invoca nominalmente a impacto +1, +2 y +3 s. Con vida 0,85 s, la última emisión termina a +3,85 s en ese calendario, antes del regreso nominal de cámara a +4 s. Antes persistía hasta +4,8 s. Saltos de ticks, carga del cliente y sus relojes pueden desplazar lo percibido; requiere cliente real. La cobertura final se invoca cuando termina la cola de formación y no depende del regreso de cámara; también queda más breve.

## Comprobaciones

Los cuatro documentos se parsearon y se cotejaron con su base: identificador, material, ruta de textura, cantidad, tiempo de emisor, velocidad inicial y dinámica iguales. Las rutas resuelven los sprites actuales. [Huellas y procedencia](fuentes.json) registra la base y la propuesta. No se afirma validación de Bedrock ni de transparencia en móvil.

El anillo usa `minecraft:emitter_shape_disc`, con `surface_only: true`, normal horizontal y offset; son campos documentados en la [referencia oficial](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/particlesreference/examples/particlecomponents/emitter_shape_disc?view=minecraft-bedrock-stable). Sus cambios son visuales; no excavan ni añaden objetos o recompensas.

## Previsualización honesta

La herramienta histórica `particulas_preview.mjs` lee las pistas de la animación R3 de 1,6 s. El runtime V3 elimina esas pistas y emite desde servidor durante 3 s. Por tanto, no presentar el vídeo R3 como una reproducción de 0.1.9 ni de esta propuesta.

Para comparar: usar la misma trayectoria `PresentationPlan`, las mismas llamadas de `Presentation.ts`, cámara, iluminación y semilla aleatoria en dos columnas; variar solo estos cuatro JSON. Marcar «aproximación local» porque el visor no reproduce Molang completo, iluminación/transparencia de Bedrock ni carga del cliente. El sprite estelar conserva su aspecto pixelado; esta propuesta no promete un rayo continuo con bloom como el vídeo generado.
