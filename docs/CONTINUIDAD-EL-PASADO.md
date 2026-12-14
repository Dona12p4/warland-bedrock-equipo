# Continuidad de El Pasado y sonido del corazón

Instalado en WARLAND 3 BETA y Shared: entrega 0.8.19, sobre la instalación 0.8.18 de Minecraft Windows 26.70. Un solo BP/RP, UUID conservados. No contiene modificaciones de terreno ni reinicios de jugadores.

La música ambiental conserva un único `SoundInstance` por jugador, con bucle nativo. No se vuelve a iniciar al comenzar el Coloso ni se detiene al cruzar la salida. El controlador de llegada recibe el mismo reproductor y, al terminar, ejecuta un desvanecimiento de cuatro segundos. El viento se retira al salir de las ruinas. Los efectos de mano y TP conservan su archivo y tiempos; los efectos de subida de Reverse/Drama quedan a 35% durante este recorrido para acompañar la música. Las pruebas independientes de esas variantes conservan su volumen anterior.

El glitch deliberado mantiene sus encuadres y flashes. Cuatro pulsos de «Small electric glitch» se sitúan a 0, 140, 210 y 380 ms del efecto, que empieza a 27,5 s. Un trueno privado suena al aparecer en la cueva a 28 s; no genera un rayo físico ni daño. Fuente y licencia: [Mixkit Glitch](https://mixkit.co/free-sound-effects/glitch/) y [Sound Effects Free License](https://mixkit.co/license/modal/sfxFree/). El original y el OGG aislado no se publican con la fuente; el constructor los prepara localmente y el complemento incorpora el efecto. Los cuatro pulsos tienen señal medida, entre −19,5 y −15,7 dB RMS.

La carga inicial queda cubierta antes de cambiar de modo, mover al jugador o fijar la cámara. El negro usa el límite nativo de diez segundos y se renueva si sigue cargando. La cámara interpola únicamente dentro de una toma: no anticipa el siguiente corte ni atraviesa el techo durante la aparición. Al terminar se restaura el cuerpo antes de liberar la cámara. La actuación del Coloso, sus perspectivas, cierre de mano, TP y nube de desaparición se conservan.

Solo cambia la animación de espera: respiración periódica de pecho, costillas, hombros y capa, cabeza mirando alrededor y dedos cerrados en ambos puños. El bucle vuelve a su pose inicial sin pausa. La mano izquierda refleja la pose cerrada aprobada de la derecha. Geometría, texturas y canales de la actuación permanecen iguales.

El corazón mantiene sus tres segundos y refuerzo de graves. Se midió contra `random.totem` de la instalación local 1.26.7003.0: tótem −11,63 LUFS; corazón final −11,73 LUFS, diferencia de 0,10 LU. Pico verdadero final −0,42 dBTP. El limitador evita saturación y la categoría pasa a Jugadores, igual que el tótem. El sonido es privado, no espacial, para conservar su nivel al moverse. La muestra vanilla solo se usa como referencia local y no se redistribuye.

La comprobación nativa del recorrido sigue el identificador del mismo sonido desde la introducción hasta el desvanecimiento. Incluye dos jugadores, desconexión, encuentro, portal, llegada y recuperación del control. Las pruebas automáticas verifican los cuatro golpes, los cortes, el estado de audio y la conservación de la actuación. Esto no equivale a una escucha o revisión visual del cliente ni a una medición de FPS en Android.

Instalar únicamente los paquetes y referencias sobre 0.8.18, con Minecraft cerrado y respaldo verificado. No abrir la DB ni importar un mundo de laboratorio. El servidor 19152 queda fuera de esta entrega; no iniciarlo ni reiniciarlo. Informes de instalación y auditoría en `outputs/past-continuity-0819` de la raíz local.

Instalación terminada con respaldo cerrado: 1.371 archivos de paquete exactos y 23 archivos ajenos a paquetes conservados. Export y auditoría coinciden. Pruebas: 104 de proyecto; BDS 204+93, 204+565+1 y 204+95+1. Main/Pages no integrados. No repetir el instalador ni aplicar deltas históricas.
