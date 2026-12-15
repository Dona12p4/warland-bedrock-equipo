# Movimiento de la Capa de los Céfiros · 0.1.139

El «buho.mp4» de 8,63 s muestra una salida desde el bosque nevado y el cruce del lago en primera persona. Entre 0:05 y 0:07 se ve el terreno desplazándose alrededor de la mira. El jugador informa que las habilidades responden y que aún percibe parpadeo. La grabación no identifica cuánto aporta la presentación de fotogramas del cliente.

La sustentación se ajusta gradualmente al acercarse al límite de altura. Los cambios de impulso durante el planeo se reparten entre varios ticks, manteniendo inmediata la ráfaga y aplicando el límite de velocidad después del suavizado. El movimiento es común a ambas perspectivas. La cámara sigue bajo control del jugador.

En una copia aislada de BDS 1.26.70.3 dos actores sin IA recibieron las mismas órdenes durante 220 ticks, con giros alternos de 12° y ciclos de picado y remontada. Se comparó la diferencia entre aceleraciones consecutivas usando las velocidades que devolvió el motor.

| Medición del ensayo | 0.1.138 | 0.1.139 |
|---|---:|---:|
| Variación de aceleración, media cuadrática (bloques/tick³, raíz RMS) | 0,0495 | 0,0314 |
| Mayor variación en un tick (bloques/tick³) | 0,2136 | 0,1018 |
| Descenso en los 220 ticks (bloques) | 64,60 | 67,75 |
| Velocidad horizontal máxima (bloques/tick) | 0,903 | 0,919 |

La variación RMS bajó un 36,5 % en este recorrido. El ensayo mide la trayectoria física del actor. La percepción del paisaje en un cliente sigue por validar. Pasaron 875 pruebas automáticas, incluidas las de activación al segundo toque, ráfaga, desgaste y límite de altura.

| Un jugador · primera persona · mismo tramo del lago | Resultado |
|---|---|
| Abre las alas y mantén la vista en el borde de la cascada unos segundos. Observa si su contorno avanza con continuidad. | No probado |
| Haz un giro corto y pulsa Saltar para usar la ráfaga. Revisa si el giro entra suave y el impulso responde al toque. | No probado |

Registrar Pasa / Falla / Rechazo conservador / No probado con dispositivo y segundo aproximado de cualquier tirón.

El servidor de pruebas cargó la 0.1.139 y sus 538 archivos instalados coinciden por SHA-256 con el compilado.
