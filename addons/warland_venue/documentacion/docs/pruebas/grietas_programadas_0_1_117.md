# Grietas programadas · 0.1.117

En `/warland_venue:menu` → Desarrollo → Programación de eventos → **Grietas del Vacío**, un operador puede activar la aparición automática y elegir un intervalo de 1 a 720 horas. El servidor empieza **apagado**, con 24 horas como valor inicial. Al activar o cambiar el intervalo, el plazo cuenta desde el guardado. El ajuste y el próximo intento sobreviven al reinicio. La migración conserva las fechas y los contadores previos de los demás eventos.

Cuando vence el plazo, el planificador espera a que Venue esté libre y haya alguien en el Overworld. Elige allí un jugador al azar como punto de referencia, aunque sea miembro. Busca la parcela con las comprobaciones habituales de exclusiones, ocupación, terreno, contenedores y salida. Una apertura automática inicia el recorrido completo de cuatro oleadas. El calendario reserva el siguiente intento antes de construir. Si falla la búsqueda, reintenta en diez minutos mientras la programación siga vigente. Apagar o reprogramar durante una búsqueda invalida ese intento. Si la grieta ya está abierta, se puede terminar normalmente o cerrar con «Cerrar y restaurar».

La agenda de jugadores indica «Apertura manual.» cuando la programación está apagada, «Intento en 1 min.» al aproximarse el ensayo, «A la espera de condiciones.» si vence mientras falta una condición y «Fisura abierta.» cuando la grieta ya existe. La hoja consulta el estado al abrirla o al volver a ella.

## Prueba breve

Un operador en el Overworld, cerca de terreno apto. Un miembro puede acompañarlo para observar el anuncio y consultar la agenda.

| Orden | Acción | Esperado | En cliente |
|---|---|---|---|
| 1 | Abrir la programación de Grietas. Activar «Aparición automática» y marcar «Ensayar el próximo intento en 1 minuto». Guardar. | «[Venue] Programación guardada.» El resumen indica el plazo del ensayo. | No probado |
| 2 | Con Venue libre, esperar el anuncio. Abrir o volver a la hoja de Grietas y entrar si se desea. | «[Grieta] Abierta en X, Y, Z. Baja al centro de la fisura para entrar.» Se anuncia una sola grieta. La agenda indica «Fisura abierta.». | No probado |
| 3 | Desactivar la aparición automática y cerrar desde Desarrollo → Grietas del Vacío → Cerrar y restaurar. | La grieta abierta permanece hasta el cierre. «[Grieta] Grieta cerrada. Terreno restaurado.» Después, la agenda vuelve a «Apertura manual.». | No probado |

El ensayo adelanta solo el siguiente intento. Para conservar la programación después de probar basta con dejar el interruptor activado. Si falla una parcela, registrar el motivo del diagnóstico, las coordenadas, el dispositivo y qué había cerca. Resultados de cliente: Pasa / Falla / Rechazo conservador / No probado.

**Comprobaciones técnicas.** Pasaron 818 pruebas automáticas, entre ellas las de migración, intervalo, permisos, ensayo y cancelación. En una copia desechable de Bedrock estable 1.26.70.3, la vía automática abrió la grieta con oleadas 1–4 usando un miembro simulado como referencia. La apertura manual por ese miembro se rechazó. Un cambio de autorización antes de construir dejó libre el área y no creó una sesión. Tras reiniciar se restauraron el terreno y el cofre de la prueba. Pendiente observar el ciclo con un jugador conectado al servidor compartido. [Registro](../../evidencias/0.1.117/comprobaciones.log).
