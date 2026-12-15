# Ascenso en creativo · 0.1.129

**Por validar [PC] [móvil].** La grabación de 57 s de [Búho](../../evidencias/buho.mp4) muestra el cambio a creativo hacia 0:13, otra «Ráfaga ascendente» hacia 0:34 y la retirada de la capa hacia 0:40. El ascenso posterior ocurre con el pecho vacío. La 0.1.128 consultaba el vuelo activo y permitía disparar la ráfaga en creativo durante el doble toque, antes de entrar en vuelo. Con el pecho vacío las dos rutas de impulso ya exigían una capa equipada. El origen de los tirones que quedan en ese tramo está por confirmar.

La 0.1.129 reserva la capa para supervivencia y aventura. Al entrar en creativo o quitar la capa se cierra la pose activa. El siguiente salto pertenece al juego. La recarga y las cargas consumidas en el aire siguen persistiendo.

| Caso · un jugador | Cómo probar | Resultado en cliente |
|---|---|---|
| Ascenso en creativo | Con la capa equipada, pulsa dos veces Saltar y mantén para subir. Repite con la capa en la mochila. El ascenso debe ser continuo y la capa debe quedar plegada. | No probado |
| Cambio durante una ráfaga | Activa la capa en supervivencia, cambia a creativo y vuela. La postura vuelve al reposo. Al regresar a supervivencia y aterrizar, la capa vuelve a responder una vez cumplida su recarga. | No probado |

Si se repite el tirón, activa el vuelo con el pecho vacío, ejecuta `/warland_venue:medir_vuelo` y mantén Saltar mirando al frente durante diez segundos. Al terminar aparece «[Vuelo] Medición guardada en el registro del servidor.». Se registra una muestra de altura cada diez ticks y se cuentan las pausas y retrocesos mientras el servidor observa vuelo y Saltar simultáneamente. La medición es voluntaria, de solo lectura y termina al salir del modo, dimensión o servidor. La comparación con el vídeo permite ver si los retrocesos llegan al servidor.

Anota Pasa / Falla / Rechazo conservador / No probado, dispositivo y el aviso exacto si aparece.

Pasaron 870 pruebas automáticas. Bedrock 1.26.70.3 reconoció el comando en un mundo aislado. En el servidor compartido se comprobó la carga de la 0.1.129 y la coincidencia de sus 535 archivos instalados con el compilado. La grabación revisada tiene SHA-256 `d162105adb5af2730c69c5c0441ceb1a85c22129017da7ef7f0abdb70b13521a`.

## 0.1.130 · Alas en creativo

En la 0.1.129 el filtro de modo impedía usar la capa en creativo. En esta revisión el doble toque controla el vuelo de Bedrock. Si la capa está equipada, despliega las alas durante ese vuelo. En caída libre, mantener Saltar cuatro ticks permite planear; agacharse y pulsar Saltar permite remontar con la recarga y los encantamientos de la capa.

| Prueba rápida, un jugador | Resultado en cliente |
|---|---|
| Equipa la capa en creativo, activa el vuelo normal y sube mirando al frente. Comprueba en tercera persona que las alas se abren y el ascenso es continuo. Quítate la capa y repite el ascenso. | No probado |
| Desactiva el vuelo desde cierta altura y mantén Saltar durante el descenso. Suelta, mantén Agacharse y vuelve a pulsar Saltar. Comprueba el planeo, el impulso y el aviso de recarga. | No probado |
Pasaron 870 pruebas automáticas. El BDS de pruebas cargó la 0.1.130 y se cotejaron sus 535 archivos instalados con el compilado.
