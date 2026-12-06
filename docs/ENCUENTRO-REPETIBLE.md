# Encuentro y repeticion de El Pasado 0.8.16

Estado: candidato en segundo plano; NO instalado. El usuario juega y pide no controlar Minecraft. Mundo normal y Shared conservan 0.8.15; servidor 19152 sin cambios. No copiar ni abrir una DB activa, no cerrar el cliente ni servidores.

## Correccion de la interpretacion

Encontrar al Coloso de espaldas no significa cambiar su toma cinematografica. Se traslada a 275/62/-782 y mira al oeste (yaw90), de espaldas al jugador que llega desde el este. La pelicula recupera exactamente los puntos de camara, FOV55 e interpolacion aprobados de 0.8.14, transformados junto al actor en el encuentro. Ver el Coloso conserva su toma original en el set de archivo. Geometria, actuacion, reloj, mano y desaparicion de 0.8.15 no cambian.

La guia llega al nuevo encuentro sin el antiguo desvio de ida y vuelta hasta 298. Se conservan el camino original y el parkour sobre agua. Las tres luces del actor se trasladan con el; solo ocupan aire y conservan su limpieza persistente. No se modifica terreno.

## Repeticion completa

El boton administrativo se llama Repetir introduccion y recorrido. Tras completar la pelicula y aparecer en la cueva, borra solo la marca del encuentro de ese jugador y deja su etapa de introduccion en guia. El Coloso reaparece y la salida queda apagada hasta completar el encuentro. Al cruzarla vuelve la llegada al lobby.

Cancelar o fallar antes de terminar no reinicia esas marcas. Ver el Coloso por separado tampoco las cambia. Las marcas de otros jugadores, inventarios, saldos, misiones, equipos, parcelas, camas y temporada quedan fuera de esta operacion. Reconexion durante el paseo conserva la etapa guia.

## Logo

Mismo PNG aprobado. Sobre negro ocupa42% del ancho, maximo300x100 unidades de UI; en Reverse38%, maximo260x86,67. Antes eran76%/570 y90%/480. Fondo negro sigue cubriendo toda la pantalla; duracion6,2s y audios intactos.

El PNG de Reverse pasa a un control grafico independiente del stack de titulos vanilla. El titulo normal y su fondo rechazan todos los paquetes internos WL_, incluidos INTRO/BETA/OFF; ya no comparten su contenedor con el logo. No se agrega otro titulo tras el dibujo.

## Verificacion y entrega

Pruebas de regresion de runtime: repeticion despues de completar, cancelacion, aislamiento entre jugadores, reaparicion del actor, salida bloqueada y conservacion de la toma anterior. Verificacion del HUD: proporcion/tamano acotados y ausencia del logo dentro del stack vanilla.

`tools/verify_encounter_layout.py` solo lee un ZIP de terreno cerrado: comprueba suelo,191 posiciones de camara, lineas de vision y posiciones de luces; no es una captura de Minecraft ni modifica el mapa. Ensayos BDS desechables y resultado final en outputs/past-encounter-0816-candidate del proyecto local. No afirmar revision visual ni rendimiento Android.

Instalacion posterior: comprobar cierre de Minecraft y base0.8.15, respaldo cerrado, actualizacion del unico BP/RP y Shared sin abrir DB. No reemplazar `exports/WARLAND.mcaddon` oficial hasta instalar. No actualizar19152 sin nueva autorizacion que permita su ventana propia; el candidato no implica paridad.

Resultado final:91 pruebas completas y5 focalizadas finales; BDS204+561 y204+87 sin errores y Quit correctly. Unica diferencia posterior a BDS:alpha1 del control PNG persistente, comprobada por las5 pruebas de HUD. Los archivos BP y restantes recursos nativos son identicos. Candidato SHA256`e5a62c5b863806115896f1a6a74498f29ddd166239c07273d7a0645a5d70d9e2`,1366 archivos. Sigue sin instalar; no se controlo el cliente.
