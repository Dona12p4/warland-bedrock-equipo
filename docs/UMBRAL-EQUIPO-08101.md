# WARLAND 3 · Cuevas, equipo y cristal · 0.8.101

Candidato preparado sin instalar el 14 de diciembre de 2026. Conserva la bienvenida de 0.8.99 y los recintos y precarga de 0.8.100. La partida se mantiene separada del servidor 19152. No usar los ensayos a–d como entrega.

- Rama local `codex/cuevas-y-equipo-08101`, juego `c3f9fa18229730598ecbea51ed00109706332536`.
- Complemento único `WARLAND.mcaddon`, SHA-256 `66691aaeec41e1aa18f3fa14366832f9df96b63a686602579d581ba491ed66c5`.
- 5.765 archivos comprobados contra el BP y RP descomprimidos. Frente al export 0.8.98 hay 21 altas, 73 cambios y ninguna retirada. Integrar con los trabajos posteriores antes de instalar. Verificar de nuevo la base y obtener orden de instalación. Respaldar el mundo cerrado y conservar DB, calendario, inventarios y construcciones.
- Evidencia y visor autónomo `Fauna.html` en `outputs/cuevas-equipo-08101-20261214` de la raíz de WARLAND.

## Lobby y equipo

La copia de validación tenía una única pieza de vidrio blanco a Y 71 en los 19 × 19 bloques alrededor de X 1240, Z −1368. El subchunk en X −1240 no figuraba en esa copia. El cambio se limita al bloque bajo la aparición. Adopta el blanco histórico aunque el calendario lo considerase una edición previa. Respeta futuras ediciones y los demás materiales. En la primera semana pasa por blanco, celeste, cian, azul, morado, gris y negro. En las semanas siguientes usa naranja, magenta, rojo y amarillo. El control de destino admite estos colores únicamente en el centro.

En Creativo hay ocho cascos, doce prendas de torso, ocho pantalones y ocho pares de botas en sus grupos de equipo. También se agrupan dos armas de la categoría espada y la guadaña que usa la etiqueta de hacha. No se añadieron picos.

## Umbral

Las provincias de 144 × 144 bloques mantienen los centros previos y su familia de mineral. La nueva cuadrícula usa también centros diagonales. Solo se admite una provincia si ninguno de sus 81 chunks fue registrado. Las entradas y sus pistas usan los mismos centros. El explorador de administración serializa solicitudes y espera la región cargada antes de enviar trabajos a la cola. Ante una reserva atascada la renueva hasta dos veces.

En una muestra de 625 regiones de coordenadas −12 a 12, la planificación produjo 108 sitios aptos en vez de 43. La mediana al centro de otra familia en la muestra interior fue de 204 bloques frente a 432. El máximo observado pasó de 611 a 407. No son distancias garantizadas para cada entrada. Se recorrieron las 108 bocas y 163.583 puntos interiores.

La visión nocturna normal conserva su duración y luz local. Claridad II y Eco siguen siendo necesarios para la vista ampliada. Un borde en generación deja un margen de 8 bloques en una columna completa y 4 en una pendiente, salvo la máscara del corazón. Siguen vigentes las cegueras temporales de combate.

El Pescador espera a un máximo horizontal de 3 bloques y comprueba la altura y la línea de visión. Tras el rugido y el salto, cada 18 ticks aplica 3 puntos de daño base. Al golpe 20 se desprende, cae en 12 ticks, sigue celdas de suelo transitables y trepa durante 24 ticks con hilo. El Mordebrote adelanta la mordida a 10 ticks y aplica 7 puntos base. La Sierpe, el Cascajo y la Voltaica tienen tiempos de impacto y animaciones ajustados. El Candil mantiene su defensa sin daño. Las cifras de daño efectivo dependen de dificultad, protección y efectos.

## Pruebas y límites

Pasaron 176 pruebas del proyecto y 126 de Node, además del control de los 37 módulos y 3.397 archivos. En el laboratorio Bedrock 1.26.70.3 se comprobaron 745 registros por ronda y 534 controles de cristal, incluido el aterrizaje en días 1 y 7, y 83 de cuevas con un jugador simulado. Ambas rondas finales cerraron correctamente. En la última prueba el Pescador volvió de unos 16 bloques, con 116 muestras sobre el suelo y un desplazamiento máximo de 0,311 bloques por muestra desde cinco ticks después de soltar. Las siete especies aparecieron y las seis con ataques dañinos registraron impacto.

El ensayo de cristal usó la compilación c. El único cambio posterior de código fue la reserva temporal del explorador de cuevas, verificada en d. La entrega e solo cambia ocho OGG respecto de d. Se verificaron decodificación, picos y correspondencia de los ocho sonidos. Se escucharon muestras fuera del cliente y se revisó el visor WebGL en 950 × 680 y 385 × 744. La trayectoria del visor es ilustrativa. Quedan sin comprobar la imagen final en el cliente, los grupos dentro de la interfaz de Creativo, el audio dentro del juego y el rendimiento en Android físico. No se inició ni detuvo ningún servidor ajeno al laboratorio.
