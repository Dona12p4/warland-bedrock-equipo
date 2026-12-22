# Observatorio del Eclipse y portales de la Cuna

Versión de trabajo 0.8.110 basada en la entrega instalada 0.8.108. El aviso de bienvenida de la rama 0.8.109 se revisa por separado. Al integrar ambas ramas, conservar el aviso aprobado, actualizar la versión del paquete unificado y volver a probarlo antes de instalar.

## Orientación en la Cuna

Las cuatro placas de 10,5 bloques de ancho se colocan sobre los accesos. El color del borde coincide con el del portal. La placa utiliza la entidad de rótulo que ya tenía la puerta. Si el mundo conserva una etiqueta anterior, se recoloca y se quitan las copias sobrantes.

Al mirar hacia una puerta desde la plaza se obtiene el destino en la barra de acción, incluso cuando el cliente aún no muestra la fachada. La luz conserva su indicación para agacharse en la misma línea. Las placas están separadas de la apertura y del desgaste diario del arco.

## Juegos

La galería conserva las doce estaciones, la tarifa de 2 WC y la confirmación previa. Cada jugador ve el panel de la máquina a la que apunta, con su propio saldo y estado. La animación física se comparte. Al terminar la partida, el panel muestra el cambio neto y el saldo. Los resultados completos siguen en el chat. La vista vuelve a la Bitácora al salir del casino.

Tres Joyas utiliza cinco símbolos con índices idénticos en cada una de las tres columnas. Cuando la columna gira, dos piezas se reparten el área de la ventana. Al detenerse queda un único símbolo plano centrado. El resultado se registra antes de mostrar el giro.

La ruleta se inclina 38 grados hacia quien la mira desde el frente. La bola sale de la posición anterior y recorre al menos una vuelta antes de detenerse en el sector del resultado. El eje central es bajo y la bola es la única referencia de la casilla.

La carcasa utiliza dos alturas de bloques con colisión parcial. Se reserva el bloque de mando y se conservan las construcciones ajenas. La máquina mantiene su zona de interacción. Para retirarla, un administrador en Creativo se agacha y la usa. Para reponerla, hace lo mismo con la base. El ajuste de las salas existentes se ejecuta al cargarlas o al regresar dentro de una sala guardada, sin regenerar la isla.

## Comprobación

- `python tools/build_eclipse.py` vuelve a generar los recursos de las máquinas, las placas, las colisiones y los paneles.
- `node --test tests/observatorio.test.mjs tests/ajustes105.test.mjs tests/personal_hud.mjs tests/salon.test.mjs` comprueba geometría, pagos, control de los paneles y cambios de administrador.
- `python tools/review_eclipse.py RUTA/WARLAND_RP Modelos.png Giro.mp4` genera una vista independiente de los modelos. El vídeo opcional requiere FFmpeg. La cámara y la tipografía de la lámina son ilustrativas.
- En un servidor de prueba aislado, ejecutar por separado la sonda de menú con `WARLAND_GREEN_PROBE=1` sobre una copia cerrada del lobby y con `WARLAND_ARCADE_PROBE=1` en un terreno de prueba nuevo.

Comprobar dentro del cliente el giro, la legibilidad con escala móvil, el uso con ratón y el contacto táctil antes de afirmar paridad visual. Las sondas del servidor no renderizan los recursos de pantalla.
