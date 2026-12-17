# Comparar el simulador con el juego

Lista de comprobación para quien prueba el menú en Minecraft y quiere contrastarlo con el simulador. El juego manda: cada diferencia que encuentres se anota en la tabla "Diferencias de dibujo" de [`../DIFERENCIAS.md`](../DIFERENCIAS.md). El simulador es un dibujo aproximado, no exacto al píxel.

1. **Qué menús comparar.**
   - El **menú de muestra** (`menu_muestra`, hecho con el generador). Para verlo en el juego hay que desplegarlo en un pack; esto no lo hace el simulador porque los paquetes desplegados son inmutables: lo decide quien prueba (por ejemplo, en la próxima versión de Warland API).
   - La **demo de Warland API** (`demo_warland_ui`), ya desplegada en 0.2.2: se abre en el juego con `/scriptevent warland_ui:test abrir player 0`.
2. **En el juego.** Anota la resolución, la escala de GUI y la versión del cliente. Haz la captura con la tecla de captura del juego.
3. **En el simulador.** Elige el mismo preset y la misma escala de GUI, modo JSON UI (`npm run simular -- menu_muestra` o `demo_warland_ui`) y captura la página del navegador.
4. **Dónde dejarlas.** En `capturas/` con el nombre `<escenario>_<página>_juego.png` y `<escenario>_<página>_simulador.png` (el `.gitkeep` mantiene la carpeta). Las `*_juego.png` están en `.gitignore` y una prueba falla si alguna entra al repo; las capturas que solo muestran el menú del addon pueden commitearse forzando la ruta (`git add -f`); si muestran UI vanilla (material de Mojang) no se commitean y se anota aquí en qué casos se dejó fuera.
5. **Qué mirar.** Posición y tamaño de cada botón y de cada texto (umbral inicial: una diferencia mayor del 5 % del ancho de pantalla cuenta como fallo), texturas, colores, fuente y animaciones.
6. **Volcar el resultado.** Cada diferencia va a la tabla de `DIFERENCIAS.md` con menú, página, elemento, lo que se ve en el juego, lo que se ve en el simulador, la causa y la decisión (corregir el simulador, aceptar o documentar).
