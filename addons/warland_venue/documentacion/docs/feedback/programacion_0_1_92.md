# Desarrollo y programación de colosos · 0.1.92

Con permisos de operador, abre `/warland_venue:desarrollo` → **Programación de eventos → Colosos errantes**. Selecciona aparición automática, intervalo de 1 a 720 horas y criatura. El ajuste inicial es **apagado · 24 h · Según el bioma**. Guardar devuelve al resumen. Cambiar el intervalo, la especie o la activación inicia una cuenta nueva. Los ajustes del meteorito y del herrero, sus fechas y sus contadores se conservan al actualizar.

Al vencer el intervalo, el planificador espera un hueco entre eventos y al menos un jugador del Overworld en un bioma apto. Con **Según el bioma** elige entre los jugadores elegibles: sabana para Geoda y desierto para Ciempiés. Los modos de especie única filtran esa selección. La aparición usa el recorrido completo. Si la búsqueda no encuentra terreno apto, programa otro intento en diez minutos. Tras una desconexión del servidor no se acumulan apariciones vencidas.

La invocación manual tiene su propia entrada en **Desarrollo → Colosos errantes** y conserva las pruebas cortas. La pantalla principal de Desarrollo reúne Programación, Meteorito, Colosos, Herrero y Grietas. Dentro de Meteorito están los interruptores, la parcela y el ensayo de inventario 0A.

## Prueba breve en cliente

| Paso | Un operador, PC o móvil | Resultado |
|---|---|---|
| 1 | Abrir Desarrollo. Entrar en Meteorito, comprobar sus ajustes y volver. Entrar en Colosos errantes y comprobar las acciones disponibles. | No probado |
| 2 | En Programación → Colosos errantes, activar la aparición, elegir una especie y guardar un intervalo. Debe aparecer «[Venue] Programación guardada.» y el resumen actualizado. | No probado |
| 3 | Cerrar y volver a entrar. Verificar que se mantienen el intervalo y la especie. Dejar la activación con el valor deseado para el servidor. | No probado |

La aparición por vencimiento se ensayó en BDS 1.26.70.3, con un jugador simulado, un corredor preparado en desierto y la fecha adelantada exclusivamente en ese mundo. [Registro nativo](../../evidencias/0.1.92/programacion_bds.log).
