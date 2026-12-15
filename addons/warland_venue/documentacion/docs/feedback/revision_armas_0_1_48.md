# Caída Lenta del Pulso · 0.1.48

3 de diciembre de 2026. Cambio solicitado por el usuario tras actualizar `Arma.mp4`: **Caída Lenta de 3 a 1,5 segundos**, es decir, de 60 a 30 ticks. Impulso vertical 1,0 y horizontal 1,2 conservados; Guadaña, animaciones, partículas y demás valores intactos. **Por validar en cliente.**

Vídeo revisado: 69,583 s, actualizado a las 17:52. [Contacto](../../evidencias/0.1.48/arma.jpg) y [detalle 52–62 s](../../evidencias/0.1.48/pulso.jpg). Se ve la elevación de la vaca y ataques posteriores en el aire; no se deduce una duración exacta solo del vídeo porque hay golpes adicionales y desplazamiento del jugador. La solicitud ajusta exclusivamente la duración del efecto.

Fuente única: `addon/src/config/Equipment.ts`, `pulse.slowFallTicks = 30`. Se actualiza la expectativa del test existente y las sondas leen esta constante para no comprobar un tiempo obsoleto. Wither permanece en 60 ticks. 529 pruebas pasan; compilación 63 JSON / 158 archivos. Cuatro archivos de paquete cambian (configuración y tres de versión), 154 idénticos a 0.1.47. [Comparación](../../evidencias/0.1.48/cambios_paquete.json).

La [sonda BDS aislada](../../evidencias/0.1.48/bds_abilities.log) comprueba `slow_falling` de 30 ticks y `wither` de 60, sin Player. No valida la sensación en cliente. A 20 TPS son 1,5 s; con retraso de simulación el tiempo real puede variar. Al vencer el efecto vuelve la caída normal; no se añade protección permanente contra caídas.

## Única comprobación de este ajuste

Una persona, arma existente, Supervivencia, un objetivo delante a 2–3 bloques y espacio abierto encima. Activar Agacharse + Usar una vez y mirar la subida/descenso sin golpear durante la toma. No repetir el lote completo de armas.

| Caso | Esperado | Resultado |
|---|---|---|
| Duración del Pulso | Misma elevación; la amortiguación termina antes. Aviso habitual de Pulso y recarga 12 s, coste 12 de durabilidad. | [ ] No probado |

Registrar dispositivo, versión, minuto del vídeo, texto literal del aviso y obstáculos cercanos. Pasa / Falla / Rechazo conservador / No probado. No se declara ningún hito Hecho ni se extiende la aceptación visual a pruebas pendientes de Absorción, reconexión o multijugador.

Respaldo: paquete 0.1.47 inmutable. No hay interruptores nuevos ni cambios en Sports.
