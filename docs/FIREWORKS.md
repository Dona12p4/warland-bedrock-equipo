# Fireworks en WARLAND

La Bitácora muestra el lanzador en Guía > Objetos desde el primer día. Apunta al aire para soltar confeti en la dirección de la mirada. Se apilan hasta 64 lanzadores por casilla. Cada uso en Supervivencia o Aventura consume uno. Creativo conserva la pila completa. También se puede obtener con `/give @s hog:confetti_gun`.

| Mesa de trabajo | Izquierda | Centro | Derecha |
| --- | --- | --- | --- |
| Primera fila | Tinte rojo | Tinte verde | Tinte azul |
| Segunda fila | Papel | Pólvora | Vacío |
| Tercera fila | Vacío | Vacío | Vacío |

## Celebración

- Los administradores de WARLAND pueden ejecutar `/warland:fiesta` en el mundo normal. El evento empieza donde está el administrador. No mueve la cámara, no daña entidades, no altera bloques ni adelanta el calendario.
- Automáticamente, en el mundo normal, la última noche del año de Minecraft bloquea el descanso hasta medianoche. El evento consulta el día de Minecraft (índice 364, 729 y siguientes) y la hora 18000 con una ventana de 100 ticks. Requiere al menos un jugador en esa dimensión. Se guarda el año para no repetir la fiesta al recargar. El reloj no depende del avance manual de historia en WARLAND.
- Los espectadores próximos comparten una secuencia de 100 cohetes separados cuatro ticks, con lluvia de confeti al final. Los lanzamientos duran unos 20 segundos a 20 TPS. La secuencia se cancela si todos se alejan. Los lanzamientos se intentan encima de superficies cargadas con altura libre. El límite evita que el número crezca indefinidamente con los años.
- El cohete solo dispara efectos de luz y sonido. Una limpieza a los 40 ticks y un temporizador de respaldo evitan entidades residuales. Los proyectiles invisibles sin efecto de la fuente se han omitido. Los sonidos de confeti se seleccionan entre las cuatro variantes originales.

## Fuente y pruebas

Aporte local del usuario `Fireworks.mcaddon`, SHA256 0dd822e4f3109a1fa3f6595182a40a44e92042d6d5fd0b7feb23fe205ed97463. Se mantienen los identificadores hog y los dos PNG de juego. La geometría y la estela conservan la estética original. El guion de inicio usa el registro actual de componentes. La receta tiene filas de igual longitud. Son dos módulos de fuente internos incluidos en el BP y el RP unificados. No importar el paquete independiente junto al unificado. No subir los recursos del usuario a un repositorio público por inferencia.

Prueba de calendario con `node --test tests/fireworks.test.mjs`. Para la sonda de Bedrock usa `WARLAND_FIREWORKS_PROBE=1` en el proceso de prueba y `--menu-probe` sobre un escenario desechable. Comprueba el consumo en Supervivencia y la conservación en Creativo, el otro hueco, el comando como administrador, el ascenso y la desaparición de cohetes y los límites de una segunda fiesta coincidente. La sonda no confirma la apariencia ni el sonido en el cliente.
