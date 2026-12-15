# Feedback de 0.1.16 · día y noche actualizada

Revisión del 2 de diciembre de 2026. El usuario aporta «Feedback update.mp4» y confirma que sustituyó «feedback noche.mp4». No se atribuyen al archivo nuevo los resultados del nocturno histórico. [Análisis diurno, fotogramas y logs](../../evidencias/revision_feedback_0_1_16/auditoria/README.md); [procedencia y análisis nocturno](../../evidencias/revision_feedback_0_1_16/auditoria/noche_actualizada/README.md).

## Lo observado

| Caso | Evidencia | Resultado y límite |
|---|---|---|
| Aleatorio diurno, meteor_103 | Destello negro a 42.016–42.050 s; textura antes y cuerpo formado después. | **Falla visual**, aproximadamente 50 ms. Retorno normal del jugador después del relevo; todavía aparecen partes del paisaje durante el descenso. |
| Fijo diurno, meteor_104 | Destello a 86.000–86.066 s, ya desde la vista del jugador. Golpe anterior a unos 83.5 s. | **Falla visual**, aproximadamente 83 ms. Demuestra que no es solo el fundido de pantalla. Daño registrado 9.53 a 12.3 bloques, salud 20→10.47; el regreso por daño es la salida de seguridad. Sin muerte en este caso. |
| Nocturno actualizado, meteor_107 | Masa negra a 16.450–16.508 s; textura antes de 16.441 y cuerpo a 16.516. | **Falla visual**, aproximadamente 67 ms. Cámara devuelta hacia 17.5 s; no se ve retención prolongada. |

Las duraciones se deducen de fotogramas consecutivos, con incertidumbre aproximada de un fotograma por borde. Las tasas de los archivos no son medidas de FPS del juego. No se atribuye Pasa general ni validación de inventario, 24 extracciones, móvil, varios jugadores o compatibilidad de partido. El usuario había confirmado PC 1.26.65, gráficos sofisticados sin Vibrant Visuals para «Feedback improves»; la configuración y hardware de estos nuevos archivos no se vuelven a inferir.

La revisión distingue el oscurecimiento del cuerpo del fundido intencional de la cámara: la segunda caída muestra negro incluso cuando el jugador ya tiene control. Los tres casos reproducen el problema; no son una comparación controlada de velocidad con otra versión.

## Hallazgos técnicos y corrección

La sonda de 0.1.16 había encontrado el origen de la entidad dentro de roca con luz 0 al terminar de colocar el cuerpo. Además, el controlador seleccionaba el material translúcido para handoff 10 aunque ocultase sus partes. Son causas candidatas; el servidor no revela qué muestra exactamente RenderDragon.

La [corrección 0.1.17](../disenos/correccion_silueta_0_1_17.md) separa el origen físico de la posición visible, compensa la geometría y conserva el material opaco al ocultar. No cambia textura, trayectoria del cuerpo, cámara, corredor, daño o cantidad de mineral. El estudio R8 sigue fuera del paquete hasta cerrar la condición visual del usuario.

El registro de meteor_103 muestra un grupo de hasta **59 ms**, frente a máximo **3 ms** en la llamada nativa de sus grupos. La preparación repite lecturas de vecinos. Se incorpora caché solo dentro de cada preparación síncrona, descartada antes de escribir o confirmar; conserva presupuesto y guardias. No se promete una mejora del sondeo inicial, FPS ni tiempos en móvil.

## Procedencia

- Diurno: 136.533401 s, 1920×1080; [huella y metadatos](../../evidencias/revision_feedback_0_1_16/fuente.json).
- Nocturno actual: 28.266738 s, SHA-256 `6825e41bfee1b945c70f98a90e1e711a2889e5cb8793d88ff2e676bcb3d4b316`; meteor_107, 639 destinos, sesión 0.1.16.
- El nocturno histórico duraba 31.700066 s y tenía SHA `0ea5f599e5b6302a1c5f98d9d0ba5cf8eda5ea716a7b8cae2170ce4b8fca1fb4`. Sus informes y hashes se conservan; su contenido ya no está en la ruta sustituida por el usuario.

Siguiente revisión humana: una caída nocturna con el paquete corregido, observando aparición, relevo y retorno. No repetir daño, minado ni inventario para cerrar este defecto. **No hay hito Hecho.**
