# Rastro del TP del Coloso

Delta preparada sobre 0.8.14 para la entrega conjunta 0.8.15. Este documento no acredita una instalación ni una revisión visual del cliente.

La desaparición conserva el cierre de la mano y el fotograma 14,533333 de la actuación. Los diez localizadores emiten ahora 120 partículas cada uno: 1.200 en una única ráfaga compartida, frente a las 500 anteriores. No se repite la emisión por espectador ni se añade un emisor continuo.

La nube anterior duraba 3,8 s y desaparecía antes de devolver el control, 4,4 s después del TP. La nueva dura entre 9 y 11 s: queda un rastro durante 4,6–6,6 s después del retorno, incluido su fundido de cámara. Conserva el morado de la textura, sostiene la opacidad y se desvanece durante los últimos 4 s de cada partícula.

Las partículas siguen desligadas del actor; retirarlo un segundo después del TP no corta la nube. El tamaño deja de crecer a los 2,5 s, con un máximo de 0,3915 bloques por semieje del billboard. La resistencia y la elevación lenta mantienen el residuo cerca del lugar de desaparición. No cambia la geometría, poses, cámara, reloj, sonido, momento del TP ni retorno del jugador.

## Comprobación

`python -m unittest discover -s tests -p test_colossus_motion.py -v` comprueba los canales aprobados, localizadores y frame del gesto, además de ejecutar `tests/colossus_departure.mjs`. Este último evalúa las expresiones reales de vida, tamaño y opacidad a 20/30/60/120 pasos por segundo y comprueba su duración después del retorno. Son simulaciones y comprobaciones de recursos: no miden FPS Android ni sustituyen la imagen renderizada por Minecraft.

Validación de esta delta, 06/12/2026: `python tools/team.py check` aprobado (31 módulos y 1.452 archivos con los audios locales materializados); suite completa de 89 pruebas aprobada, sin omisiones. Registro local: `.local/coloso-rastro-tests.log`. El ensayo histórico independiente `colossus_clock.mjs` corresponde a la animación anterior sin sufijo `performance_v2` y no forma parte de esta suite; no se utilizó para acreditar el reloj vigente.

La integración se realiza en un solo complemento junto con los ajustes del puente, guía y llegada. El responsable de esa entrega ejecuta las sondas nativas finales del paquete combinado. No instalar esta delta por separado, no modificar la DB ni controlar el cliente mientras juega el usuario.
