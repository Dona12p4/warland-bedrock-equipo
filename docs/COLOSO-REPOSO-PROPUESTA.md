# Propuesta de reposo del Coloso — 11/12/2026

Estado: preparada para comparar, **no instalada**. Base instalada 0.8.19; no se asigna otra versión ni se sustituye el export oficial. El usuario pidió una propuesta porque el reposo parece temblar, y recuperar WARLAND al final de la entrada.

## Reposo

El recurso instalado mezclaba muestras de una curva anterior cada 0,05 s con otras posteriores cada 0,2 s. También coexistían claves equivalentes como `0` y `0.0`. Esto producía cambios bruscos entre muestras. Se sustituye únicamente `animation.warland.pasado.idle` por una curva limpia.

- Respiración de 8 s: inhalación 2,8 s, pausa 0,5 s, exhalación 3,8 s y descanso 0,9 s. Transiciones quinticas suaves; muestreo a 0,1 s.
- Pecho: elevación máxima de 0,16 unidades de modelo; expansión lateral 0,9 % y profundidad 1,8 %. Hombros, brazos y capa acompañan con amplitudes pequeñas y retraso de hasta 0,3 s.
- Pies, piernas y pelvis inmóviles; dedos cerrados conservados.
- Bucle completo de 24 s con tres respiraciones. La cabeza gira hasta −14° y +11° en aproximadamente 3 s, mantiene la mirada y vuelve sin sacudidas.
- `performance_v2`, gesto de mano, TP, partículas, geometría, texturas nativas, cámaras y audio no cambian. La actuación mantiene SHA canónico `5ddc3b3b5923f2b84fb1287790eabc18e298f5ddf4b80fd2aa3fb68ac999671c`.

## Logo final

La condición `!s.audio.intro` impedía enviar el logo de cierre en Drama. Se retira únicamente esa condición: Reverse y Drama envían el mismo cierre una sola vez al tick 160 de la llegada. La introducción negra de Drama, duración total, cámara, música y recuperación de controles se conservan.

## Visualizador

Abrir `http://127.0.0.1:8797/` mientras esté activo el servidor local, o servir `catalogo/coloso-reposo/` con `python -m http.server 8797 --bind 127.0.0.1` desde esa carpeta.

Incluye propuesta completa, respiración sin miradas y comparación con el recurso instalado 0.8.19. Se puede pausar, mover el tiempo, reducir la velocidad y revisar frente, espalda, perfil y tres cuartos. Usa la geometría nativa y los mismos fotogramas; el material aproxima la emisión del TGA. El botón del logo es una previsualización HTML, no una captura del HUD del juego.

El visor agrupa cubos por hueso y conserva THREE-LICENSE.txt. Para reconstruir `viewer.js`, empaquetar `viewer-source.js` con esbuild 0.25.11 y three 0.180.0, formato IIFE; dependencias locales existentes en `.runtime/model-tools` del workspace principal.

## Comprobaciones

- 108 pruebas completas, incluidas continuidad sin tiempos duplicados, límites de desplazamiento, apoyos inmóviles, miradas con pausas y conservación de la actuación.
- `team.py check`: 31 módulos, 1.458 archivos de packs y catálogo.
- BDS 1.26.70.3 aislado: 204 registros y 95 comprobaciones de llegadas/HUD; cero errores y `Quit correctly`. El log confirma `beta_title` para ambos jugadores/variantes al tick relativo 160.
- Candidato de ensayo: copia del completo instalado 0.8.19, 1.371 archivos; solo cambian la animación idle y `arrival-runtime.js`. No se distribuye ni instala como nueva versión.
- Visualizador revisado en Brave: modelo completo, ojos, perfil, pausa, selección de clips y control del tiempo. Esto no equivale a revisión visual de Minecraft ni medición Android.

Informes locales en `.local/native-idle-arrival/`, `.local/unit-rest.log` y `.local/candidate-correspondence.json`. No se controló Minecraft, no se abrió/copió la DB oficial y no se modificó el servidor 19152. Coordinar cualquier instalación posterior con el chat que revisa la población del Vacío; esta propuesta requiere aceptación antes de incorporarse.

## Corrección del visor de manos — 11/12/2026

El usuario señaló que los puños estaban invertidos y pidió compararlos con la animación aprobada. La pose nativa ya coincidía con el último cierre del gesto: el fallo estaba en el visor nuevo, que interpretaba coordenadas y ángulos Bedrock directamente como Three.js. Se recupera exactamente la conversión de `scripts/ruins4-open-final.js`: punto `[-x,y,z]`, Euler `[-rx,-ry,rz]`, orden ZYX y caras UV oeste/este correspondientes. Se aplica a pivotes, cubos y traslaciones animadas. Se revisaron también las imágenes originales `review/hand-20-0.png` y `hand-20-1.png`.

Se conserva byte por byte toda la propuesta nativa anterior (respiración y logo incluidos); no se invierten los signos del pack para compensar un fallo del visor. Se añade «Detalle del puño». Prueba geométrica: ocho dedos se acercan al punto de contacto de la palma, las puntas se recogen por encima de los nudillos y el pulgar se opone hacia los dedos; ambos cierres conservan simetría y la pose de referencia. Revisión visual en navegador del puño y espalda. No instalación ni control de Minecraft.

## Incorporación desde una rodilla — 11/12/2026

Nueva propuesta solicitada por el usuario: el Coloso espera arrodillado, mira al suelo y apoya un puño; después se levanta lentamente. Secuencia única de20s, con respiración discreta al principio y al terminar, apoyo del puño hasta6,5s y pasos de recuperación separados (derecho6,5–11s; izquierdo11,5–15,5s). Al terminar enlaza suavemente durante2s con el reposo de24s, que continúa respirando y mirando alrededor; «Reiniciar» permite volver a verla. No retorna de golpe a la rodilla como un bucle.

Los brazos usan cinemática inversa sobre las longitudes reales, y las piernas conservan sus longitudes y apoyos. Se comprueban las esquinas de la geometría para situar la armadura de la rodilla y los nudillos junto al suelo, sin hundirlos. Cierre de dedos y pulgar de la película conservado. Capucha y capa siguen el tronco, con respuesta suave al incorporarse. La cámara del estudio encuadra todas las posturas y la interfaz estrecha pone controles bajo el visor.

Recurso de propuesta: `assets/colossus-rest/kneel-rise.animation.json`; constructor reproducible `tools/build_coloso_kneel.mjs`, pasando como argumento el package.json de model-tools con Three0.180.0 ya disponible. La misma pista está en `catalogo/coloso-reposo/model.json`. Pruebas independientes de transformaciones verifican suelo, apoyo del puño, pies sin deslizar, pasos con despeje, elevación continua y ausencia de saltos angulares. No se ha añadido esta secuencia a los packs ni conectado al encuentro del juego; hay que aprobar la propuesta antes de esa integración. La corrección del logo permanece preparada. Mundo, DB, export oficial y servidor sin tocar.

## Revisión de apoyos, manos y reposo continuo — 11/12/2026

Propuesta del estudio8797, todavía sin instalar: al terminar la incorporación pasa durante2s al reposo respirando y mirando alrededor, sin congelarse ni volver a la rodilla. Pie trasero sobre los dedos al arrodillarse, muñeca izquierda alineada con antebrazo, dedos que aflojan al despegar el puño y recuperan el cierre. Capa/capucha negras mediante material del visor, mangas separadas. Revisión geométrica de1.201poses a60Hz, incluidas interpolaciones: tobillos/muñecas por debajo de39°, deriva de apoyos menor a0,0011unidades y mínima penetración numérica0,0015unidades. Revisión visual de poses desde frente, espalda, ambos perfiles y tres cuartos, con detalles de pie/puño. No equivale a verificar cada imagen en Minecraft ni todas las colisiones internas. La última entrega oficial0.8.20 fue instalada por el chat del Vacío durante esta ronda; no la sobreescribir con la base0.8.19 de esta propuesta.

La revisión detectó dos problemas reales de la propuesta anterior: obligar al pie trasero a permanecer plano durante la flexión de la rodilla, y forzar la mano izquierda vertical con la muñeca doblada hasta87°. Ahora el pie acompaña la espinilla, se despliega al levantarse y la mano izquierda mantiene el eje del antebrazo. Los dedos derechos conservan el puño de referencia durante el apoyo, aflojan con un desfase entre dedos al separarse del suelo y se cierran de nuevo al asentarse. El pulgar permanece a más de3unidades sobre el suelo; son los nudillos los que apoyan.

La pista Bedrock de20s sigue fuera de packs. El reloj del visor enlaza con el idle, conserva sus endpoints y se verificó durante120s simulados; no es todavía un controlador del juego. El visor permite avanzar o retroceder0,05s y revisar ambos perfiles, tres cuartos trasero y detalles. Capucha y capa usan un material negro texturado sin emisión; no se modificó el atlas instalado ni las mangas.

`tools/audit_coloso_kneel.py` comprueba a60Hz el suelo, apoyos y límites de tobillos/muñecas mediante transformaciones independientes del autor IK. `.local/kneel-frame-audit.json` conserva las1.201muestras; `.local/kneel-contacts.json`, los datos del constructor. La tolerancia de suelo es0,004unidades de modelo (0,00025bloques). Se revisaron visualmente0/6,5/9/12/20/28/38s y los ángulos relevantes en el navegador. No se afirma inspección visual individual de las1.201imágenes ni ausencia de toda intersección de ropa.

Validación final de esta revisión:114pruebas completas aprobadas (incluidas las dos pruebas del reloj JS), check31módulos/1.458archivos; sin diferencias nuevas en packs frente ace630eb. El navegador no registró errores de consola. Informe `outputs/coloso-reposo-20261211/kneel-review-final.json` en el workspace principal. Rama local, sin publicación ni instalación.

## Propuesta corregida: carbón del cuerpo y subida continua — 11/12/2026

Aclaración del usuario: la capa debe usar el negro del Coloso, no negro puro. El visor toma la paleta corporal original RGB42/44/46 y conserva el grano del atlas, sin emisión ni el multiplicador oscuro que anulaba el detalle; mangas sin cambios. La secuencia pasa de20a8s. Curvas cúbicas con pendiente continua mantienen el impulso en las poses intermedias y respetan las pausas/apoyos reales; después sigue respirando y mirando alrededor. Reloj de reproducción a tiempo real sin el recorte que alargaba la secuencia al caer la tasa de fotogramas. Solo propuesta del estudio8797; sin modificar packs/cliente/DB/export/servidores. La base oficial0.8.20 del otro chat se conserva para cualquier integración futura autorizada.

Esta revisión sustituye los tiempos y el material de la propuesta anterior:1,2s de espera; apoyo del puño hasta2,4s; subida y ajuste de pies hasta6,7s; asentamiento hasta8s; transición de1,2s al reposo continuo. La curva Hermite monótona conserva velocidad entre claves, sin sobrepasar posiciones ni frenar en cada pose. Muestreo a60Hz,481claves; el auditor independiente revisa961poses a120Hz. Deriva máxima de apoyo0,0004unidades; suelo mínimo−0,001unidades; tobillos/muñecas hasta31,81°. La velocidad vertical durante el impulso2,5–6,5s permanece entre2,06y14,02unidades/s, sin pausas intermedias.

El material usa la paleta `body` leída en el constructor original `scripts/build-coloso-boceto.py` del workspace, sin ejecutarlo ni modificar imágenes. La luminancia del atlas conserva variación dentro de esa paleta y evita tiras claras distintas; la capucha y la capa comparten ese material. Se revisó la espalda y la incorporación de perfil/a tres cuartos, sin errores de consola. No es una validación visual dentro de Minecraft ni una medición móvil.

Validación final del ritmo/material:114pruebas completas aprobadas, check31/1.458 y auditoría961poses aprobada. Las tres pruebas JS de reloj/curva/bucle están incluidas. El navegador no registró errores. Informes en `outputs/coloso-reposo-20261211/rise3/` del workspace principal. No hay nueva delta nativa: comparar con acdbe19 deja packs sin cambios.
