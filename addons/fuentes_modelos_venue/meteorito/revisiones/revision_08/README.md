# R8 · cuerpo fracturado — propuesta de estudio

Modelo estático para revisar la dirección aprobada en `propuesta_impacto_agrupado_y_fractura.md`. **No integrado, no aprobado como forma definitiva y no validado en Bedrock.**

- `cuerpo_fracturado.bbmodel`: 281 celdas en cuadrícula. Masa de 270; tres fragmentos de corteza de 5, 3 y 3. Hombro de 6 bloques y flanco opuesto más bajo; abertura lateral irregular de 1–2 bloques. Las esquinas de todos los fragmentos quedan a radio máximo 6,71, dentro de 7.
- Exactamente 24 núcleos: tres bajos expuestos en `(0,2,-2)`, `(2,1,-1)` y `(-3,1,3)`; 21 interiores con seis vecinos sólidos. Sus coordenadas se proponen para nuevos impactos. No trasladar ni renumerar un evento persistido.
- `cuerpo_pendiente.bbmodel`: 289 celdas en una ladera esquemática. Solo se modifica la base de corteza para llegar al apoyo local; no se rellena ni aplana el terreno. Conserva 24 núcleos y tres expuestos. No representa todavía el algoritmo de sondeo o construcción instalado.
- Mismos PNG de la entrega actual: corteza `7c311cd9…` y atlas del núcleo `74d532cf…`. Cada celda incluye `surfaceIndex`, `surfaceStates` y posición fuente en `estudio.json`; usa índices existentes 1–335, sin modificar su correspondencia. Se reutilizan recortes actuales, sin repintar texturas.
- `generar_estudio.mjs` reproduce los dos modelos; `verificar_estudio.py` verifica cuadrícula, 24/3/21, componentes conectados, apoyo de todas las columnas, radio, UV sin transparencia y hashes iguales al RP actual. `validacion_mcp.json` registra cero errores/advertencias en referencias, nodos, degeneración e interpenetración; las pruebas de defectos inyectados distinguen cada caso. Los grupos separados son fragmentos apoyados, no piezas suspendidas.

[Vistas y comparación](../../../../previews/meteorito/revision_08/index.html): día de estudio, iluminación reducida de estudio, pendiente, vista superior y posterior. La comparación sitúa **R8 candidata a la izquierda / R7 actual a la derecha**, a la misma escala.

El render utiliza iluminación de estudio, exposición 1 fija y materiales normales; no añade bloom, emisión, luz violeta ni aumenta exposición para la noche. La vista de noche reduce las luces al 20 %. No reproduce el nivel de luz del bloque en Minecraft, shaders del cliente, partículas, cámara ni rendimiento. El terreno gris es un apoyo esquemático, no un material nuevo del addon.

## Silueta negra: alcance de lo observado

El coordinador confirmó para el vídeo actual PC Bedrock 1.26.65, gráficos sofisticados y sin Vibrant Visuals, con recursos de caché iguales a los del paquete. Esta información no procede del render de estudio.

Por lectura del RP actual, durante `handoff > 0` el controlador V2 sustituye también los materiales de `nucleo` y `pulso_*` por `Material.fade` (`entity_alphablend`); antes usan `Material.glow` (`entity_emissive_alpha`). El cambio de material es un hecho del archivo; que origine la silueta negra todavía requiere contraste en cliente. La posible lectura de luz en una raíz rodeada por bloques opacos es otra hipótesis que investiga el coordinador, no una causa demostrada aquí.

Esta propuesta no altera la entidad de caída ni sus materiales/controlador. Los PNG exactos y las UV opacas descartan un error de transparencia en los recortes del candidato de bloques, pero **no cierran el fallo de negro de la entidad**. La aceptación de una imagen estática tampoco autoriza dar por resuelta su transición en Bedrock.


Actualización posterior: dirección R8 integrada en0.1.18 mediante módulos TypeScript propios y presupuesto incremental; este prototipo conserva el estado histórico y no es la implementación activa. El puente está fijado al compilado0.1.17 y puede rechazar regenerarse sobre la versión nueva. El usuario aceptó el negro de0.1.17; la forma R8 queda Por validar. La propuesta aprobada permite omitir fragmentos sin apoyo. La implementación corrige además26celdas de lecho sumergido no cubiertas por el primer oráculo de estudio.
