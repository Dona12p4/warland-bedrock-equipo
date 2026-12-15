# Control de la capa por toques · 0.1.131

Equipa la Capa de los Céfiros en el pecho y sal de una cornisa. Cada pulsación de **Saltar** en el aire realiza una acción. Abrir las alas inicia un planeo continuo. Con las alas abiertas, un toque consume una ráfaga si está disponible. Cuando no queda ninguna, el toque pliega las alas. Puedes volver a desplegarlas durante la misma caída. El límite de impulsos y la recarga persisten al plegar, cambiar de capa y reconectar.

El control usa el evento de pulsación de Bedrock y la física existente de la capa. En la API estable instalada, `Player.isGliding` es de solo lectura. En creativo el vuelo de Bedrock conserva su ascenso y muestra las alas equipadas. La secuencia de la capa funciona en caída libre. [Referencia oficial de Player](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/player?view=minecraft-bedrock-stable#isgliding).

| Prueba en una cornisa alta, un jugador | Resultado en cliente |
|---|---|
| Con capa base, pulsa y suelta Saltar para abrir. Espera dos segundos sin tocar el teclado, remonta con otro toque y pliega con el siguiente. Comprueba que vuelves a caer. | No probado |
| Reabre durante esa caída. Todavía puedes planear; otro toque pliega hasta que hayas aterrizado y se haya cumplido la recarga. | No probado |
| Con Segunda ráfaga, abre, remonta dos veces y pliega al cuarto toque en el aire. | No probado |
| En creativo comprueba desde una cornisa la misma secuencia con toques separados. Activa también el vuelo normal con doble toque y asciende con el pecho equipado y vacío. En móvil usa el botón Saltar. | No probado |

Anota Pasa / Falla / Rechazo conservador / No probado, dispositivo y texto exacto si aparece un aviso.

Pasaron 870 pruebas automáticas. El servidor de pruebas cargó Venue 0.1.131 y sus 535 archivos coinciden por SHA-256 con el compilado. Pendiente la comprobación del gesto en cliente.
