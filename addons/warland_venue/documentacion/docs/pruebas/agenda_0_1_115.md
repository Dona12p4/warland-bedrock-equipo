# Agenda ilustrada · 0.1.115

Un miembro en supervivencia puede usar `/warland_venue:agenda` o sostener y usar la **Agenda de Warland**. Se fabrica en la mesa con un libro y una hoja de papel, en cualquier posición. Para preparar la prueba como operador sirve `/give @s warland_venue:agenda`. El libro se conserva al leerlo.

| Orden | Ensayo breve con un jugador | Resultado esperado | En cliente |
|---|---|---|---|
| 1 | Abrir la agenda por comando sin operador. | Se abre Meteorito, con su ilustración, un estado y tres controles legibles. | No probado |
| 2 | Tocar «Anterior» una vez y «Siguiente» cuatro veces. | Desde Meteorito se vuelve a Grietas. Después aparecen Meteorito, Herrero, Colosos y Grietas. La lámina y el texto cambian juntos. La mira, el movimiento y el inventario vuelven al cerrar. | No probado |
| 3 | Fabricar el libro y abrirlo con «Usar». Cerrar y abrir de nuevo. | El libro permanece en la mochila y vuelve a la primera hoja. Ninguna hoja inicia o modifica un evento. | No probado |
| 4 | En una visita o evento ya activo, consultar su hoja. Después abrir un intercambio del herrero o un menú administrativo con el rol adecuado. | La agenda refleja la actividad. La otra interfaz conserva su aspecto habitual. | No probado |

En un mundo nuevo con automatismos apagados se espera «Sin fecha programada.» para meteorito, herrero y colosos. En grietas se espera «Apertura manual.» cuando no hay una abierta. Si el cliente está ocupado con otra pantalla y agota los reintentos, el aviso es «[Venue] Cierra la otra pantalla y vuelve a abrir la agenda.»

En el servidor dedicado estable se creó el ítem y se construyeron las cuatro páginas con la programación del mundo. Pasaron 814 pruebas automáticas. La suite comprueba la navegación, los permisos, los estados y el enlace entre cada título y su lámina. La imagen es un montaje de estudio con las texturas del paquete y estados de ejemplo. Quedan por revisar el render de JSON UI, la fabricación y el control táctil en cliente. Registrar Pasa / Falla / Rechazo conservador / No probado, dispositivo, escala de interfaz y aviso literal si lo hubo.

[Vista de estudio](../../evidencias/0.1.115/agenda_ilustrada.jpg) · [Prueba en BDS](../../evidencias/0.1.115/agenda_bds.log)
