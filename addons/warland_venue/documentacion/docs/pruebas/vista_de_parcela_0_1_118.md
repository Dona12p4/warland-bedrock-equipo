# Vista previa de parcela · 0.1.118

Como operador en el Overworld, abre `/warland_venue:menu` → **Desarrollo**, elige **Herrero y campamento** o **Grietas del Vacío** y pulsa **Previsualizar aquí**. El centro se toma en la dirección horizontal de tu mirada: a 7 bloques para el campamento y a 24 para la grieta.

En una parcela apta, solo tú ves las marcas turquesas durante cuatro segundos. Delimitan el claro de 7 × 7 del herrero o el rectángulo de superficie de la grieta. Para la grieta, una columna dorada indica la salida al exterior. Las coordenadas se muestran en el chat y en la confirmación. La carga temporal de la inspección de grietas se libera antes de esperar tu decisión.

**Confirmar aquí** vuelve a inspeccionar esa parcela. Puedes girar la cámara durante la vista. El centro elegido sigue siendo el mismo. Si cambian el relieve de la fisura o la salida, aparece «[Grieta] Cambió el relieve o la salida. Previsualiza la parcela otra vez.» Un bloque protegido puede producir, por ejemplo, «[Grieta] Parcela rechazada: bloques protegidos en superficie · minecraft:chest en X, Y, Z.» **Cancelar** o cerrar el formulario descarta la vista. Los botones de apertura directa y los horarios configurados siguen disponibles.

## Prueba breve [ind]

| Orden | Acción de un operador | Qué observar | Resultado en cliente |
|---|---|---|---|
| 1 | Mira hacia un claro y previsualiza el herrero. Cancela. | Se distingue el borde, vuelves al mundo y no queda un puesto. | No probado |
| 2 | Repite, gira y confirma. Después retira el campamento desde su menú. | Aparece un solo herrero en el claro marcado. | No probado |
| 3 | Desde una pradera, previsualiza la grieta. Sigue la marca dorada con la vista, confirma, entra y regresa. Cierra y restaura. | La salida coincide con la columna y se recupera el terreno al cerrar. | No probado |

Si se rechaza una ubicación, registrar aviso literal, coordenadas, bloques cercanos, dispositivo y escala de partículas. Resultados: Pasa / Falla / Rechazo conservador / No probado.

**Prueba técnica.** En BDS estable 1.26.70.3 y mundo desechable se simularon la posición del operador y las respuestas al formulario. Cancelar dejó libre la parcela del herrero. Añadir un cofre antes de confirmar bloqueó la obra en ambos eventos. Una salida diferente obligó a repetir la inspección de la grieta. Al confirmar con la parcela apta, se construyó en el centro original y se restauró tras reiniciar. El servidor usó bloques, carga temporal y respaldos nativos. La apariencia de las partículas requiere revisión en cliente. [Comprobaciones](../../evidencias/0.1.118/comprobaciones.log).
