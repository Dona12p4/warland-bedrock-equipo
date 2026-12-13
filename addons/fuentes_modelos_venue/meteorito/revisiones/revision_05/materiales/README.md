# Materiales R5 · propuesta para revisión previa al juego

**Propuesta, no aprobada ni instalada.** Solo recursos visuales en esta carpeta. No cambia geometría, cantidad de núcleos, UV, animaciones, IDs, addon, paquetes o servidor. La forma aprobada se conserva.

## Diagnóstico

R4 redujo la corteza a tres planos casi lisos y una incisión diagonal idéntica en cada bloque. El detalle perdió variedad frente al moodboard; las superficies grandes revelan la repetición. La primera iteración R4 había fallado por el extremo contrario: red cerrada de juntas con apariencia de mampostería. R5 busca riqueza mineral entre ambos extremos.

El archivo `venue/evidencias/video apariencia.mp4` examinado dura 3,4465 s, 1920×1080 y 120 fps declarados. Sus fotogramas muestran un menú de pausa y una terminal, sin un meteorito visible; no acredita apariencia en juego, FPS percibidos o dispositivo. La propuesta se apoya en el moodboard, los renders anteriores y el comentario del usuario.

## Investigación y criterio

- [Blockbench: Minecraft Style Guide](https://blockbench.net/wiki/guides/minecraft-style-guide/): conservar densidad de píxel, distribuir detalle deliberadamente, evitar ruido sin función y revisar mosaico 3×3. Aplicación aquí: texturas 16×16, atlas/UV intactos, muestras ampliadas sin suavizado y mosaico propio para detectar repetición.
- [Raymond Schlitter: Pixelblog 2, Texture](https://www.slynyrd.com/blog/2018/2/15/pixelblog-2-texture): agrupaciones simples con distribución variada, detalle selectivo y zonas de descanso; no delinear cada pieza de una superficie. Aplicación aquí: grano agrupado, pocas fracturas y bordes incompletos. No se descargaron ni copiaron texturas del autor.

El moodboard local aporta la rampa pizarra/obsidiana y la separación entre corteza apagada y núcleo violeta/cian. Se interpreta como dirección artística, no como un catálogo de nuevos bloques o recompensas.

## Propuesta

La corteza recupera grano agrupado de 2–4 píxeles, huecos oscuros limitados y labios selectivos que sugieren roca fracturada. La rampa añade matices violetas a sombras y grises claros en pequeños grupos, sin borde luminoso cuadrado. En el atlas se alterna la orientación del grano por regiones para reducir la repetición diagonal; no se altera la escala de UV.

El núcleo conserva una matriz mineral oscura con matiz violeta. El cauce principal tiene borde violeta y luces claras; una rama secundaria usa cian. El atlas mantiene las ventanas interiores norte/este y el trazado espacial de las grietas R3. Los salientes siguen sin canales emisivos. La textura de estudio no promete iluminación dinámica ni glow de shader en Bedrock.

## Archivos

- `rock.png` y `core.png`: 16×16 opacos; `rock_16x.png` / `core_16x.png` son ampliaciones nearest.
- `meteorito_astral.png`: atlas 512×512 con máscara alfa idéntica a R3.
- `meteorito_astral_emissive.png` y `meteorito_astral_mer.png`: mapas para estudio, no integrados al motor.
- `comparativa_2d.png`: arriba R4, abajo R5; corteza a la izquierda y núcleo a la derecha.
- `mosaico_roca_3x3.png`: nueve repeticiones de la misma corteza para revisar el patrón.
- `materiales.json`: paleta, reglas, referencias y SHA-256 de fuentes/salidas.
- `comprobacion_local.json`: dimensiones, opacidad, máscara y conservación de fuente.

Reproducir con `node generar_materiales.mjs`. Solo escribe junto al generador. Las referencias R3/R4 se leen sin modificarlas.

El candidato necesita render sobre la forma aprobada, comparación cercana/lejana, moodboard y minivídeo antes de decidir su aplicación al juego. La repetición de un tile 16×16 y el contraste real de noche siguen sujetos a esa revisión; no se marcan validados.
