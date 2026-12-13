# Warland Sports 1.10.47 · prueba individual

Esta candidata conserva la revisión de presentación anterior al prototipo de dash. La versión oficial aprobada es la 1.10.46. [Descargar la candidata](../warlandMcaddon/candidatas/1.10.47-presentacion/warland_sports_1.10.47.mcaddon)

| Qué probar | Recorrido | Qué observar |
|---|---|---|
| Primeros pasos | Abre una guía, toca dos pasos distintos y regresa con «Volver». | Cada botón muestra el icono original del paso. Arriba se lee la explicación del paso seleccionado. Comprueba que se actualiza al cambiar de paso y que en Ultimate corresponde al modo activo. |
| Banco | Entra al vestidor de cualquiera de los dos estadios. Rodea el asiento y abre una taquilla desde cada pasillo. | El asiento de roble ocupa tres bloques en línea, tiene un apoyo en cada extremo y deja un hueco bajo el tramo central. |
| Muestras deportivas | Usa Herramientas de prueba y abre «Muestras de sonido». Escucha Lanzamiento de frisbee y Chute de balón, además de Punto, Captura, Desvío y Falta. | Comprueba si reconoces las seis señales. Compara su claridad y volumen desde tu dispositivo. Las muestras son personales y se reproducen al pulsar el botón. |

En práctica, lanza el disco y chuta el balón con la bota. El disco debe hacer un sonido de aire al salir y la patada un golpe corto al contactar. Prueba también un chute suave y otro cargado. Un uso de la bota sin balón debe quedarse en silencio.

Para obtener el menú deportivo puedes usar `/give @s warland:sports_menu`. Para obtener las herramientas puedes usar `/function warland_sports/test_tools`.

**Pasa · sonido de gol.** El usuario confirmó que la señal se oye correctamente al marcar. Recorrido de la prueba: En un partido de fútbol, únete a un equipo y chuta primero por fuera de los postes. Debes oír la patada. Después marca un gol válido. Debes distinguir la patada al chutar y la muestra «Punto» una vez al anotarse el gol. Puedes comparar el tono con «Punto» en Herramientas de prueba.

**Pasa · distinción de las muestras.** El 1 de diciembre el usuario confirmó que distingue las seis señales del menú. Las nuevas jugadas que reproducen estas señales en la 1.10.49 tienen un recorrido de prueba propio. [Prueba en cancha](warland_sports_manual.md#probar-los-sonidos-en-la-11049)

## Orientación hacia la cancha guardada

**Pasa en móvil · Minecraft Bedrock 1.26.66 · Warland Sports 1.10.47.** El usuario probó el recorrido entre los dos estadios y confirmó que la ruta seguía apuntando a la cancha guardada después de desconectarse y volver a entrar. Pasos 1 a 3 aprobados. El paso 4 (otra dimensión) y la comprobación en PC quedan pendientes.

1. Abre la ficha del estadio A, toca **Guardar cancha** y anota el centro y la dimensión que aparecen en **Cancha guardada**.
2. Ve al estadio B. Desde **Cancha guardada**, toca **Enviar ruta al chat**. Comprueba que las coordenadas siguen siendo las de A y que el rumbo se entiende desde B.
3. Sal del servidor, vuelve a entrar y repite la consulta. Comprueba que la referencia personal sigue apuntando a A.
4. Si tienes acceso a otra dimensión, consulta allí la misma ficha. Debe indicar que estás en otra dimensión y conservar el centro de A. Al regresar a la dimensión de A, vuelve a pedir la ruta.

## Actualización de los vestidores

Los dos vestidores del servidor ya tienen el banco nuevo. Para otro mundo, la consola puede ejecutar `scriptevent warland:locker_bench overworld X Y Z` con las coordenadas del centro de la cancha registrada y la zona cargada. Se revisan las nueve losas antes de modificar el patrón original. Las instalaciones nuevas incluyen el banco.

## Comprobaciones

Se ensayaron las rutas del menú y la reproducción privada. Bedrock dedicado cargó el paquete, reconoció los tres tramos y aceptó las cuatro llamadas de sonido. Se comprobó que la migración conserva un banco modificado y que la actualización es repetible. En la revisión siguiente de la misma 1.10.47 pasaron las 39 suites del paquete. En Bedrock dedicado, un lanzamiento del disco y una patada con la bota emitieron una llamada de sonido cada uno. Un intento sin balón y otro con el disco retirado durante la carga quedaron en silencio. El usuario confirmó la presentación de las guías tras recuperar los botones con iconos. La prueba individual de orientación se registra por separado.

SHA-256 del paquete de prueba `ae046dfa3f1098611a3056f2902f8c34aea3620aa87efc35820e7fd910b53a18`.
