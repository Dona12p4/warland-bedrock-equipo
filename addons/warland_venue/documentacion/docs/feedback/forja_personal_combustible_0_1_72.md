# Forja personal y blaze · lote de operadores 0.1.72

Estado inicial del guion: **No probado en cliente**. Resultado posterior: compras, nombres, encantamientos y blaze aceptados en operador [ind][PC]; ver [revisión 0.1.73](forja_publica_0_1_73.md). Las filas siguientes conservan el guion original; los casos no individualizados siguen pendientes. No se declara A2 Hecho. Solo operadores pueden consumir equipo propio durante este lote, según elección del usuario.

## Preparación

Volver a entrar, colocar el herrero desde Desarrollo → Herrero y campamento · Pruebas. Usar objetos desechables **sin la línea `VENUE · MUESTRA DE FORJA`**, obtenidos del inventario creativo o normalmente. Guardar las muestras fuera del inventario para distinguir el ensayo.

No necesitas sostener la pieza. Preparar hacha de netherite con nombre, Filo/Irrompibilidad y algo de desgaste; 3 lingotes de Oscuridad y 2 polvos de blaze. Para las otras recetas: lanza de netherite + 1 Luz; arco + 1 Luz; Dagas con 2 palos + 2 Oscuridad. **Cada trabajo requiere además 2 polvos de blaze.**

## Una sesión de 5–10 minutos

| Orden | Caso y resultado esperado | Participantes | Resultado |
|---|---|---|---|
| 1 | Guadaña con 0 polvos y luego 1: rechaza sin consumir hacha ni lingotes | 1 operador | No probado |
| 2 | Con 2 polvos, abrir resumen y cancelar: conserva todos los objetos | Mismo operador | No probado |
| 3 | Confirmar una vez: consume 3 Oscuridad + 2 polvos; entrega una Guadaña con nombre, encantamientos y desgaste compatibles | Mismo operador | No probado |
| 4 | Reconectar después de la compra: persisten arma y saldo; no se cobra ni entrega otra vez | Mismo operador | No probado |
| 5 | Repetir una receta con dos piezas distintas: permite elegir y no toca la otra | Mismo operador | No probado |
| 6 | Lanza, Arco y Dagas con materiales propios: misma regla de combustible y sin marcas de muestra en las salidas | Mismo operador | No probado |
| 7 | Sin permiso de operador: pieza personal no aparece/consume; muestras sí. Repetir kit pide ocho ranuras e incluye ocho polvos marcados | Segundo jugador sin OP, o cambio coordinado de permisos | No probado |
| 8 | Dos operadores compran a la vez: sus piezas, materiales y recibos permanecen separados | 2, cuando estén disponibles | No probado |

No cortar el servidor compartido ni arriesgar equipo valioso. Reconectar después del éxito **no valida** un corte durante la compra. La interrupción real de una transacción de Player requiere un ensayo instrumentado y coordinado posterior; las sondas actuales son de contenedor nativo aislado.

## Avisos exactos

- Combustible/materiales: `[Venue] Faltan materiales o combustible para esta forja: se requieren 2 polvos de blaze. No se ha cobrado nada.`
- Permiso revocado: `[Venue] La prueba con equipo propio está limitada a operadores. No se ha cobrado nada.`
- Éxito: `[Venue] Forja completada: Guadaña del Vacío.`
- Recuperación conocida: `[Venue] Tu forja pendiente se ha completado. Se conserva el cobro único de materiales y combustible.`
- Tercer estado: `[Venue] La forja necesita revisión del administrador. No muevas los objetos implicados.`

Si aparece el último aviso, conservar vídeo/inventario y avisar; no borrar objetos para intentar desbloquearlo. Registrar dispositivo, objetos cercanos, cantidades y Pasa/Falla/Rechazo conservador/No probado. Estado de 0.1.71: vídeo actualizado muestra menú único y entrega de Guadaña; no inferir casos de combustible ni objetos sin marca a partir de ese vídeo.
