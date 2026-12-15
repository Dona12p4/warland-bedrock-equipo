# Aparición inicial de criaturas en El Vacío

## Juego desde la versión 0.8.80

El límite local es de cuatro criaturas para un jugador solo y sube una por compañero cercano hasta seis. La población de otro grupo distante o de otra planta de la cueva no ocupa esos puestos. Cuentan los encuentros a 36 bloques o menos y con una diferencia de altura máxima de 10. Si una criatura natural sin nombre se queda a más de 56 bloques de todos durante 8 segundos de simulación, se retira.

Las criaturas aparecen en terreno generado, entre 16 y 32 bloques. En una caverna se comprueba el suelo de la sala o la escalera. Se requieren tres bloques libres, cinco para la Sombra. Al correr, los primeros 32 intentos apuntan en la dirección del desplazamiento. Si el camino está obstruido, quedan 16 intentos alrededor. Al haber hueco y seguir corriendo se puede reponer un encuentro en 30 ticks, manteniendo los límites. La búsqueda se hace por turnos entre visitantes.

Colocar bloques del Umbral conserva la construcción. Los demás bloques desaparecen a los 15 segundos. El agua se evapora. Para salir de la dimensión hay que encontrar la grieta.

## Antecedentes de la versión 0.8.20

Candidato completo 0.8.20, preparado sobre la instalación 0.8.19. No instalado. Dark BP 0.15.4; un BP/RP, mismas UUID. Solo modifica la cadencia de población; no cambia el terreno, los mobs ni sus hábitats.

El usuario confirmó que sí aparecen, pero la espera hacía pensar que no funcionaba. El paquete instalado coincide exactamente con el candidato 0.8.19. La configuración guardada tiene dificultad normal y doMobSpawning activado; no es una lectura de los ajustes de una sesión en vivo.

Cuando el área activa está vacía, se retira el temporizador restante de la zona anterior y se forma el grupo inicial con un mob cada 20 ticks. Al alcanzar el cupo vuelve al intervalo existente: 120 ticks en general y 40 en el Bosque de las Miradas. Una baja aislada conserva ese intervalo; una zona completamente vacía inicia otra reposición rápida. Al salir todos los jugadores se descarta el temporizador. Un intento sin suelo válido conserva 20 ticks de espera y hasta 48 candidatos, sin una ráfaga de recuperación.

No cambia el cupo: cuatro para un jugador, uno adicional por jugador hasta seis entre las áreas activas de los visitantes. Conserva la distancia mínima de 16 bloques, el radio de aparición de 16 a 32, las comprobaciones de cinco bloques libres, suelo natural y chunk cargado/generado. No adelanta la generación, elimina criaturas extra, mueve al jugador ni modifica la probabilidad de los residentes.

La sonda nativa utiliza BDS 1.26.70.3 y una copia del respaldo cerrado del 08/12. Los jugadores simulados necesitan áreas de simulación explícitas para mantener cargada la dimensión; la primera sonda sin ellas se corrigió como problema del ensayo, sin modificar las reglas del juego. La comparación del intervalo vacía solo los mobs naturales de esa copia de laboratorio.

En la base 0.8.19 se midieron 370 y 380 ticks para formar cuatro mobs (18,5 y 19 s); otra zona esperó 120 ticks para el primero por el temporizador anterior. Con la corrección, las tres situaciones dieron 10 ticks para el primero y 70 para cuatro (0,5 y 3,5 s a 20 TPS), con terreno cargado y disponible. No se garantiza ese tiempo mientras se genera terreno nuevo ni bajo caída de TPS. No se ha controlado Minecraft ni medido FPS Android.

La geometría, actuación, partículas y audio del Coloso, la música continua, el corazón y el resto de los recursos de 0.8.19 se conservan. La propuesta de reposo y logo del otro chat sigue separada y pendiente de aceptación.

Instalación posterior: comprobar versión vigente y cierre del cliente, respaldo nuevo verificado, reemplazo exclusivo de paquetes/referencias en WARLAND 3 BETA y Shared. No abrir la DB, reiniciar progreso ni aplicar migraciones o deltas históricas. El servidor 19152 sigue fuera de esta entrega; no iniciarlo, detenerlo ni actualizarlo por inferencia. El export oficial continúa siendo 0.8.19.

Validación final: 105 pruebas completas y check de 31 módulos/1.459 archivos. BDS 1.26.70.3: 204 registros y 15 comprobaciones de población, cero errores y cierre correcto. Los 1.370 archivos nativos fuera de manifiesto/entrada instrumentados coinciden exactamente con el candidato de 1.372 archivos. Informes en `outputs/vacio-poblacion-0820-candidate` de la raíz local. Un primer armado del constructor tuvo un nombre con codificación incorrecta; la comprobación UTF-8 lo detectó, se corrigió y se repitieron la suite y la sonda con el candidato final. No se instaló ningún candidato.
