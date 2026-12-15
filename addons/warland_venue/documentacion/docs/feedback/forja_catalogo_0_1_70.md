# Herrero · intercambios desde inventario · 0.1.70

Estado del lote individual: Pasa por reporte del usuario [ind]. Simplificación posterior en 0.1.71 Por validar. El usuario acepta el aspecto del herrero 0.1.69 [ind] («Para mí ya está super»); dispositivo no precisado. No se cambia modelo, textura, animación ni distribución.

## Prueba única, un jugador (2–3 minutos)

Entrar de nuevo y descargar los recursos. `/warland_venue:menu` → Desarrollo → Laboratorio del Herrero → muestras (o Repetir muestras; siete ranuras vacías). Colocar el campamento desde Desarrollo → **Herrero y campamento · Pruebas** → Colocar delante de mí. No hace falta abrir el aldeano del laboratorio para usar el catálogo.

Guardar las muestras fuera de la barra rápida y acercarse al NPC del campamento. Interactuar con mano vacía; en móvil buscar **Ver intercambios**. Es un catálogo de formularios con iconos, no ranuras nativas arrastrables. Solo acepta las muestras marcadas durante este lote.

| Caso, en orden | Esperado | Resultado |
|---|---|---|
| 1. Hablar con mano vacía | «Herrero · Intercambios»: cuatro armas con iconos y coste; Cerrar funciona | Pasa [ind], por reporte |
| 2. Elegir Guadaña, seleccionar hacha fuera del hotbar y cancelar | La lista identifica ranura/nombre/desgaste/encantamientos; cancelar conserva pieza y materiales | Pasa [ind], por reporte |
| 3. Repetir y confirmar | Vista previa identifica pieza, coste y resultado. Descuenta 3 Oscuridad de muestra y sustituye solo el hacha elegida, preservando datos compatibles | Pasa [ind], por reporte |
| 4. Elegir Dagas sin llevar palos en la mano | Consume 2 palos y 2 Oscuridad marcados; entrega una pareja de Dagas, sin sobrescribir otros objetos | Pasa [ind], por reporte |
| 5. Consultar oferta sin pieza marcada o con pieza personal | No consume equipo personal. Permite volver al catálogo | Pasa [ind], por reporte |
| 6. Abrir otro menú de Venue/Sports | Mantiene su interfaz habitual | Pasa [ind], por reporte |

Opcional, si hay segundo operador: retirar el campamento con la confirmación abierta; al confirmar debe indicar indisponibilidad y no cobrar. No requiere una segunda sesión para cerrar el caso individual.

Registrar **Pasa / Falla / Rechazo conservador / No probado**, dispositivo, modo gráfico, objetos cercanos y texto literal si falla. La prueba automatizada no equivale a resultado de cliente.

## Textos exactos

- Éxito: `[Venue] Forja completada: Guadaña del Vacío.` / `[Venue] Forja completada: Dagas de Sombra.`
- Inventario cambiado: `[Venue] La pieza o los materiales cambiaron. Vuelve a revisar la forja. No se ha cobrado nada.`
- Campamento no disponible: `[Venue] El Herrero no está disponible ahora.`
- Pieza ausente: `[Venue] No tienes una pieza de muestra para esta oferta. Puedes obtener muestras en Desarrollo → Laboratorio del Herrero.`
- Coste insuficiente: `[Venue] Faltan materiales de muestra para esta forja. No se ha cobrado nada.`
- Incompatible: `[Venue] No puedo conservar todos los encantamientos y el desgaste de esta pieza. No se ha cobrado nada.`

## Límites y respaldo

El laboratorio anterior sigue en Desarrollo y conserva su acceso sosteniendo la pieza. La interfaz nueva del campamento no exige sostenerla. Todos los planes de consumo, recetas, encantamientos y diario existentes se reutilizan. No se cambia daño ni comportamiento de armas.

Sigue pendiente A2: recuperación de equipo personal ante cierre abrupto. No se habilitan forja personal, coste público de blaze, cupo por visita, calendario, armaduras ni PvP regional. [Diseño y alcance](../disenos/forja_interfaz_comercio.md).

## Resultados del usuario

El usuario confirma que hizo todas las pruebas y todas pasan. Vídeo `Herrero.mp4` actualizado, cliente PC visible. Casos 1–6 Pasa por reporte [ind]; evidencia visual detallada en [revisión 0.1.71](herrero_menu_0_1_71.md). Móvil y caso opcional de segundo operador no inferidos. No hay declaración de Hecho.

La ruta del laboratorio descrita arriba corresponde a 0.1.70; desde 0.1.71 las muestras se reúnen en Herrero y campamento · Pruebas.
