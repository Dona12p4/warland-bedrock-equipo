# Colosos 2.0 en WARLAND 3 BETA

## Cómo encontrarlos

La Agenda indica qué encuentro está programado. Usa `/warland:agenda` y, cuando la criatura aparezca, sigue el haz en el mundo normal. El haz se apaga a 48 bloques. Los cinco encuentros corresponden al coloso de geoda, el ciempiés astral, el cangrejo costero, el gorila y el búho áureo.

El descubrimiento puede iniciar una toma personal a 32 bloques o menos. Hace falta una vista despejada y que el jugador esté en condiciones de verla. El sistema comprueba el combate reciente, la salud, las opciones personales, la cámara y el movimiento. No todos los acercamientos activan una toma. La presentación y la despedida duran hasta cuatro segundos cada una. El búho tiene un vuelo de salida propio.

## Controles personales

- Usa `/warland:venue_vista` o agáchate al usar la Agenda para ajustar las cinemáticas, el movimiento reducido, el haz, el ambiente, la música y las partículas.
- Usa `/warland:venue_camara` para salir de tu propia toma de Venue. El comando de cámara de El Pasado se mantiene aparte.
- Abre el Bestiario para ver las notas y láminas de maestría obtenidas. Al usarlo agachado puedes consultar el progreso.
- Los administradores conservan `/warland:venue` y la prueba visual de lluvia en la Bitácora.

## Integración

Se compararon la base de Venue 0.1.144, la personalización instalada de WARLAND 0.8.84 y la [entrega 0.1.171 de TheDarkness6859](https://github.com/Dona12p4/warland-bedrock-equipo/commit/da8dd3039e1c64887794dc9b51aa9412c200d8c2). La fuente del juego conserva el par de módulos Venue en sus rutas habituales y el constructor produce un único BP y RP.

Se mantienen la agenda de temporada, los permisos de administración, el aviso de la misión de El Pasado, la lluvia de meteoritos, las reglas de desplazamiento del Umbral, la protección de inventario y los iconos de armadura de 16 × 16. Las cuatro miniaturas oscuras del paquete independiente medían 32 × 32. Se conservaron las miniaturas locales para que coincidieran con el resto del equipo. Sports y la actuación del Titán del puente son independientes de estos encuentros.

La actualización retira las tres representaciones antiguas del tótem y tres sonidos costeros retirados por Venue. El tótem sigue registrado. La migración solo puede retirar esos seis archivos si sus hashes coinciden con el paquete anterior. Los identificadores de los paquetes unificados y el mapa de propiedades persistentes no cambian.

## Pruebas

En la copia de laboratorio, la sonda de Venue crea cinco entidades reales y un jugador simulado, comprueba el bloqueo al desactivar las cinemáticas, inicia cada encuentro, comprueba el avance de la toma y libera la cámara. Con el búho comprueba además el final automático de la despedida. La interacción con los formularios se simula. El laboratorio no comprueba el renderizado ni el sonido en un teléfono o un cliente de Windows.

El Atlas carga las fichas técnicas grandes al desplegarlas, tanto desde archivo local como desde la compilación web. Las fichas conservan los datos JSON del paquete.
