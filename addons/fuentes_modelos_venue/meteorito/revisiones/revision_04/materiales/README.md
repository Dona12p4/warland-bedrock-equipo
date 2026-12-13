# Materiales R4 · propuesta visual aislada · iteración 02

Referencia: `venue/referencias/moodboard.jpeg` y vídeo `gemini_generated_video_b1998c8c.mp4`. Integrada en 0.1.10; pendiente de revisión visual del usuario. Modelo R3 y sus mapas originales conservados.

- `rock.png` y `core.png`: muestras propias de 16×16, opacas. Corteza de placas irregulares sin marco cuadrado; núcleo con canal violeta y rama cian secundaria.
- `meteorito_astral.png`: atlas 512×512 con las seis proyecciones 144×144, ocho regiones de placas y tira de destellos en las posiciones R3. Mantiene la máscara alfa exactamente y conserva las ventanas interiores norte/este.
- `meteorito_astral_emissive.png` y `meteorito_astral_mer.png`: mapas para estudio. No se enlazan al runtime automáticamente ni demuestran emisión en Bedrock.
- `comparativa_2d.png`: arriba, texturas instaladas 0.1.9; abajo, propuesta R4. Izquierda corteza, derecha núcleo. Escala nearest, no captura del juego.
- `rock_16x.png` y `core_16x.png`: muestras ampliadas sin filtrado.
- `materiales.json`: paleta, reglas, huellas y procedencia.

Reproducir: `node generar_materiales.mjs`, desde cualquier directorio. Escribe únicamente en esta carpeta. Lee el atlas y modelo original para registrar procedencia, y las muestras congeladas en `referencia_0_1_9/` para la comparativa. No ejecutar los generadores históricos R1/R2 sobre el modelo vigente.

Tres planos amplios dominan cada tile, con pocos valores por plano y contraste moderado. Dos incisiones cortas y sus labios discontinuos sustituyen la red de juntas de la primera iteración. Se reutiliza el material de bloque en las superficies del atlas a 16 píxeles por bloque; las grietas principales del cuerpo mantienen su trazado espacial para no romper su continuidad entre cubos. Los salientes no reciben canales luminosos. La matriz del núcleo usa el 48% del valor de la roca para no iluminar toda la cara al asignarle material emisivo; sus vetas conservan contraste violeta/cian. No se añaden IDs, estados, bloques jugables, mineral, cambios de luz ni mecánicas.

`iteracion_01/` conserva la primera propuesta y su generador como evidencia histórica. Se descartó su red de biseles completa tras verla sobre entidad/cuerpo: parecía mampostería repetida. No ejecutar el generador archivado desde esa subcarpeta, pues sus rutas relativas corresponden a su ubicación original.

Comprobación local: dimensiones y opacidad correctas; alfa del atlas idéntico a R3; fuente `.bbmodel` conserva su huella. Aspecto general, repetición a distancia y contraste de noche requieren render de la propuesta y revisión en cliente. La imagen de referencia no garantiza iluminación dinámica ni efectos de shader.
