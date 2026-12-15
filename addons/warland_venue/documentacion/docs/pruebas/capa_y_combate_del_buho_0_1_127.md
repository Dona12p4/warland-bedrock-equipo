# Búho Áureo y planeo · 0.1.127

En [buho.mp4](../../evidencias/buho.mp4), entre 5:21 y 5:25, las alas se abren y el jugador sigue vertical. La versión anterior volvía a ejecutar el clip del jugador cada 24 ticks. Esta revisión emite la animación al cambiar de estado, inclina desde la raíz todo el cuerpo y mantiene abiertas las alas durante el planeo sostenido. La postura objetivo son 48° en la ráfaga y 82° en el planeo. El jugador conserva el control de la vista. La muestra oficial de jugador usa la raíz para orientar el cuerpo entero y separa los brazos y piernas en el planeo. [Animaciones de Mojang](https://github.com/Mojang/bedrock-samples/blob/main/resource_pack/animations/player.animation.json).

## Libros y combate

| Libro de la capa | Sin libro | Nivel I | Nivel II |
|---|---:|---:|---:|
| Corriente sostenida · descenso objetivo en bloques/tick | 0,18 | 0,145 | 0,12 |
| Corriente sostenida · avance objetivo en bloques/tick | 0,38 | 0,42 | 0,46 |
| Segunda ráfaga · impulsos por vuelo | 1 | 2 | 2 |
| Segunda ráfaga · recarga desde el último impulso | 12 s | 10 s | 8 s |

El segundo impulso se reserva al lanzar el primero con el libro equipado. Se habilita al terminar la batida de 1,6 s. El cupo y la recarga son persistentes. Ambos libros salen en la tirada existente del Cofre Astral. Los rangos de alcance y velocidad son valores de prueba.

| Ataque | HP de contacto en 0.1.126 | Tope de HP en 0.1.127 | Referencia |
|---|---:|---:|---|
| Vórtice | 4 | 12 | El chorro del crustáceo aplica 12 HP base. El empuje del Vórtice también puede provocar una caída. |
| Picado | 9 | 18 | Misma potencia y tope que el Desplome de Geoda. |
| Andanada | 5 por pluma | 11 por jugador y descarga | Mismo tope que un proyectil de Mortero. Las cinco trayectorias pueden alcanzar jugadores distintos. |

## Pasada en supervivencia

Puedes recibir la capa y seis libros de nivel I en **Desarrollo → Grietas del Vacío → Libros de Warland → Recibir capa y libros de muestra**. Deja siete ranuras libres. Para encantarla, pon la capa en la mochila, sostén el libro y toca piedra o tierra mientras te agachas. Para invocar el recorrido usa Desarrollo → Colosos errantes.

| Quién | Acción y resultado esperado | Resultado |
|---|---|---|
| 1 jugador [PC/móvil] | Desde una cornisa, planea manteniendo Saltar, suelta y pulsa de nuevo para remontar. Mantén pulsado tras el impulso. En tercera persona el torso y las piernas quedan casi horizontales, la capa sigue al cuerpo y se pliega al aterrizar. Comprueba también primera persona. | No probado |
| 1 jugador | Desde la misma cornisa, compara el aterrizaje con y sin Corriente sostenida. Sigue el mismo rumbo, sin ráfaga. La capa encantada debe llegar más lejos. | No probado |
| 1 jugador | Usa Segunda ráfaga y espera «Segunda ráfaga disponible». Vuelve a pulsar Saltar en el aire. Un tercer intento debe esperar a aterrizar y cumplir la recarga. En nivel II el aviso comienza en «Ráfaga ascendente · 8 s». | No probado |
| 1 jugador | Con tu armadura habitual, provoca Vórtice al cruzar un umbral, Picado a 10–22 bloques y Andanada con dos impactos a distancia. Anota corazones antes y después, equipo, Protección y cualquier daño de caída adicional. | No probado |

Registra Pasa / Falla / Rechazo conservador / No probado, dispositivo y aviso exacto.

## 0.1.128 · Respuesta al arco

Durante la grabación con la 0.1.126, el servidor registró repetidamente `InvalidEntityError` en `Colossi.js:1236`. La flecha podía haber desaparecido al intentar leer su propietario después del golpe. La revisión guarda al tirador cuando se autoriza el impacto y recupera esa identidad cuando Bedrock confirma daño. En el caso de Andanada del guion, mantén más de 14 bloques y acierta dos tiros en menos de seis segundos. El búho aún puede estar terminando otro ataque.

El ensayo en BDS 1.26.70.3 midió estos puntos de vida perdidos en un zombi con cuatro piezas de netherita sin encantar. Vórtice 9,34 HP, Picado 13,00 HP y Andanada 9,10 HP. Sin equipo fueron 12, 18 y 11 HP respectivamente. Quedan por medir en un jugador con Protección IV. En una capa se aplicaron Corriente sostenida y Segunda ráfaga a nivel I y luego a nivel II junto con Reparación I e Irrompibilidad III.

Pasaron 868 pruebas automáticas. El BDS compartido cargó Venue 0.1.128 y abrió el puerto 19132. Los 534 archivos instalados coinciden por SHA-256 con el compilado. En el mundo aislado se comprobó también la recuperación de la identidad de una flecha ya retirada. [Registro del ensayo nativo](../../evidencias/0.1.128/buho_bds.log).
