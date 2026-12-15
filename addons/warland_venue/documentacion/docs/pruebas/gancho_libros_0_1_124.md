# Gancho de muda y libros · 0.1.124

En el vídeo de la 0.1.123 se ve el disparo hacia las hojas y la aproximación bajo la copa, alrededor de 0:45. La prueba de esta entrega reproduce esa aproximación y la subida desde un costado. [Vídeo del jugador](../../evidencias/crustaceo.mp4).

| Mejora | Sin libro | I | II |
|---|---:|---:|---:|
| Alcance de fibra, distancia desde la mirada hasta la cara del bloque | 25 bloques | 32 bloques | 40 bloques |
| Carrete veloz, intervalo entre lanzadas | 4,25 s | 3,50 s | 2,75 s |

Los dos encantamientos pueden compartirse en el mismo gancho. Cada Cofre Astral tiene un 60 % de probabilidad de incluir uno de los cinco libros de Warland. La probabilidad de encontrar cada uno de los nuevos libros I es del 12 % por cofre. Con el libro seleccionado, agáchate y toca piedra o tierra. Elige el gancho en tu inventario. Aplicar el rango I cuesta 5 niveles. Subir al II con otro libro I cuesta 10. También puedes fusionar dos libros I del mismo tipo por 6 niveles y aplicar el libro II por 10.

## Una pasada en cliente

Un operador puede abrir **Desarrollo → Grietas del Vacío → Libros de Warland → Recibir gancho y libros de muestra** con siete huecos libres. El lote incluye tres libros I de cada tipo. Para llegar a II en ambas mejoras por aplicación directa se necesitan 30 niveles. Usa el mismo gancho para comparar las tres distancias.

| Orden | Prueba de un jugador | Resultado |
|---|---|---|
| 1 | Desde suelo firme, apunta al lateral de una repisa a unos 24 bloques. Deja que el gancho te lleve por encima del borde. A más de 25 bloques debe pedir que apuntes más cerca. | No probado |
| 2 | Repite el tiro bajo una hoja aislada de la copa con un costado libre y cielo abierto. Comprueba que los pies llegan arriba. Bajo un techo continuo, observa que la tracción respeta la colisión. | No probado |
| 3 | Aplica un libro I de cada clase. Prueba una cornisa a 31 bloques y dos lanzadas seguidas. Sube ambos a II con sendos libros I, repite a 39 bloques y compara el intervalo. | No probado |

El aviso fuera de alcance sin libros es «Gancho de muda · apunta a un bloque sólido a 2–25 bloques.». El número cambia a 32 o 40 según el libro. Si se rompe el apoyo, muestra «Gancho de muda · anclaje perdido.». Si se interpone una pared, muestra «Gancho de muda · camino bloqueado.». Ante una diferencia, anota dispositivo, cara del bloque, distancia y aviso exacto.

## Evidencia técnica

El servidor aislado utiliza Bedrock 1.26.70.3 estable. La prueba de libros emplea contenedores e ítems nativos. Comprueba que ambos rangos II coexisten, que se conserva el nombre del gancho y que una operación interrumpida tras cobrar XP se recupera una sola vez. [Registro de libros](../../evidencias/0.1.124/libros_gancho_bds.log).

La prueba de costa mantiene separados el obstáculo y el anclaje eliminado, comprueba la pinza única al 50 % y la recuperación tras reiniciar. [Registro de costa](../../evidencias/0.1.124/costa_bds.log).

La sonda del gancho mueve un actor con la colisión de un jugador de pie (0,6 × 1,8) y la física nativa y simula los controles del jugador. En tres repisas a 24,5, 31,5 y 39,5 bloques horizontales, terminó sobre el bloque. También coronó una hoja desde abajo. Se registraron ciclos de 85, 70 y 55 ticks. En un nicho con dos bloques de aire entró y quedó de pie. Al reducir el hueco a uno, la misma repisa dejó de ofrecer subida. La cámara, los controles táctiles y el movimiento de un jugador quedan por probar. [Registro de recorridos](../../evidencias/0.1.124/gancho_bds.log).


## Orientación de la pinza · 0.1.125

**Resultado comunicado de 0.1.124 [ind].** Pasa el uso del gancho con y sin encantamientos y la aplicación de los libros. El jugador no indicó el dispositivo ni desglosó las distancias. Falla la orientación de la pinza en primera persona. En el vídeo anterior se distingue el carrete por delante de la pinza en primera persona (0:01) y la pinza por delante del cuerpo en la vista frontal de tercera persona (0:24).

En 0.1.125 se gira la pose de primera persona 180° alrededor de la vertical que pasa por la mano. Se compararon los dos paquetes. La única diferencia de presentación es la rotación de primera persona. Pasaron 860 pruebas automáticas. [Comparación](../../evidencias/0.1.125/orientacion.txt).

| Quién | Prueba breve | Resultado |
|---|---|---|
| Un jugador con el gancho que ya tiene | En primera persona, apunta a una pared y lanza una vez. La pinza debe quedar delante del carrete antes de lanzar y al volver a la mano. | Pasa [ind] según el jugador («ya esta bien»). Dispositivo sin indicar. |
