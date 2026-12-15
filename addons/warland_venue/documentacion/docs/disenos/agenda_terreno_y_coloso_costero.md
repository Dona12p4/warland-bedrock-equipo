# Próximas mejoras de Venue

| Propuesta | Qué podrá hacer el jugador u operador | Primer entregable | Coste y principal incógnita | Estado |
|---|---|---|---|---|
| Agenda ilustrada | Cualquier jugador hojea los eventos activos y sus próximos intentos desde el inventario o el chat. | Libro fabricable, cuatro láminas y navegación en ambos sentidos. Consulta la programación en cada paso. | Medio. Comprobar legibilidad y controles con la escala de interfaz del móvil. | Disponible. El jugador aprobó el aspecto del libro en mano y la interfaz de la 0.1.116. |
| Vista previa de ubicación | El operador identifica el borde y la salida de una parcela antes de construir. | Ensayo del herrero y de la grieta con partículas temporales y el motivo de rechazo. Reutilizar la misma inspección y repetirla al confirmar para detectar cambios posteriores. | Medio. Probar que la vista coincide con el volumen real y que cancelar libera la carga temporal. | Aprobada. La 0.1.119 busca otra parcela si falla la primera y admite terreno mixto. Pendiente repetir el recorrido en cliente. |
| Tercer coloso de costa | El grupo sigue una criatura entre agua y orilla, y aprende a leer sus movimientos en ambos terrenos. | Preview de desplazamiento, transición a la orilla y un ataque anticipado. Definir mineral, nombre y recompensa con el usuario antes de integrarlo. | Alto. El principal riesgo es la navegación en costas irregulares; ensayar playa llana, desnivel y agua somera. | El jugador aprobó el crustáceo R3 y el gancho R4. [Lote jugable 0.1.121 por validar](../pruebas/crustaceo_y_gancho_0_1_121.md). |

## Agenda de jugadores

El libro se fabrica con un libro vanilla y una hoja de papel en una mesa de trabajo. El comando público ofrece el mismo recorrido. Se abre en Meteorito y pasa por Herrero Nómada, Colosos errantes y Grietas del Vacío. Desde la última hoja se vuelve a la primera. Las hojas usan los modelos y escenas del proyecto. El tiempo es relativo y se actualiza al abrir o pasar de hoja. Un intento vencido puede esperar por jugadores, bioma, terreno u otro evento. El herrero también puede depender del número de meteoritos completados.

La referencia editorial fue el *Animal Dictionary* de Alex’s Mobs, con entradas por criatura. El formulario usa los botones de la API estable y el paquete de recursos dibuja la doble página para los títulos de la agenda. [Alex’s Mobs](https://modrinth.com/project/alexs-mobs) · [ActionFormData en Microsoft Learn](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/actionformdata?view=minecraft-bedrock-stable) · [Personalizar formularios en Bedrock Wiki](https://wiki.bedrock.dev/json-ui/modifying-server-forms).

[Vista de estudio con estados de ejemplo](../../evidencias/0.1.115/agenda_ilustrada.jpg) · [Guion de cliente](../pruebas/agenda_0_1_115.md)

Desde 0.1.116 el libro se ve en 3D en mano y la interfaz anima el pliegue en el sentido elegido. [Vista y prueba](../pruebas/agenda_0_1_116.md).

Desde 0.1.117 la hoja de Grietas muestra el próximo intento cuando el operador activa su programación. [Uso y prueba](../pruebas/grietas_programadas_0_1_117.md).

[Vista previa del herrero y la grieta](../pruebas/vista_de_parcela_0_1_118.md).
