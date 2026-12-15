## Puente de El Pasado e incorporación a 35 bloques · 0.8.23 instalada · 12/12/2026

El Coloso espera arrodillado hasta que un visitante con el encuentro pendiente se sitúa a 35 bloques o menos. Se mantiene el inicio por distancia, sin exigir mirada para levantarse. Sigue la incorporación compartida de 8 s y el enlace de 1,2 s. La película de la mano requiere 23 bloques o menos, línea de visión y 1,5 s de mirada después de levantarse.

En Administración > El Pasado y llegadas, «Entrar a El Pasado · introducción y recorrido» reproduce la introducción. «Sigue la luz» sale una sola vez al recuperar el control. «Desde la cueva · repetir el puente» y /warland:pasado_cenizas vuelven a habilitar el encuentro en un paseo voluntario aunque ya se hubiera completado. Solo afecta al solicitante. La reconexión, la introducción cancelada y «Solo cinemática del Coloso» conservan los puntos de control.

## Antecedentes de la versión 0.8.21

# Coloso: incorporación a 50 bloques

El encuentro empieza con el propio mob arrodillado. Cuando un visitante pendiente entra en una esfera de 50 bloques alrededor de sus pies, se incorpora durante ocho segundos y enlaza durante 1,2 segundos con el reposo. Permanece de pie respirando y mirando alrededor. No necesita que el jugador lo mire para levantarse.

La incorporación no usa cámaras, teletransportes, cambios de modo ni permisos de entrada. Se comparte por entidad: otro jugador observa el mismo movimiento y no lo reinicia. Salir del radio tampoco lo corta. Mientras haya visitantes pendientes, el mob conserva su estado. Si desaparece y se crea un nuevo encuentro, empieza arrodillado.

La película aprobada sigue separada, a 23 bloques, con visión directa y 1,5 segundos de mirada continua. Su espera comienza después de terminar la incorporación; no puede cortarla aunque el jugador llegue muy rápido. Levantarse por sí solo no desbloquea la salida ni marca el encuentro completado.

`past-coloso-rise.js` sincroniza estado y tiempo en la entidad. El cliente interpola a su propia frecuencia de cuadros entre las muestras del servidor y recibe la fase actual si entra tarde. `build_coloso_native_rise.py` conserva las poses revisadas y añade el mismo enlace al reposo del estudio. Los pies quedan apoyados, los dedos aflojan al despegar el puño y recuperan el cierre. El orbe permanece oculto en todo el reposo. La actuación de mano/TP, cámara y música de la película se conservan.

Base de la entrega: 0.8.20 con población inicial del Vacío. El candidato unificado 0.8.21 también conserva el logo final de Drama preparado en este chat. No modifica el atlas ni la geometría; el material carbón del visor continúa siendo una propuesta de apariencia separada. No añade entidades, efectos o tareas por jugador para este movimiento.

Validación: pruebas del límite exacto y de dimensión, ciclo compartido, entrada de otro jugador, salida del radio, apoyos y enlace de poses. Pruebas nativas con una copia cerrada y BDS 1.26.70.3 comprueban las propiedades reales, cámara sin llamadas durante la subida, posición y controles conservados, reposo posterior y película independiente. Los informes finales distinguen estas comprobaciones de una revisión visual del cliente o una medición Android.

Estado: instalado y auditado como 0.8.21 en WARLAND 3 BETA, Shared y export. Respaldo cerrado sobre 0.8.20; DB y progreso conservados. Servidor 19152 intacto. 119 pruebas completas; BDS 204+19, 204+93 y 204+95. Informes en outputs/coloso-rise-50-20261211 de la carpeta principal. Sin revisión visual del cliente.
