# Llegada del lobby: Reverse y Drama

Preparación del 06/12/2026 sobre la entrega instalada 0.8.12. Candidato 0.8.14;
este documento por sí solo no acredita instalación. No incluye las ediciones
de terreno ni encuentros del otro chat. El instalador exige que el mundo
coincida con la base y esté cerrado; conservar cualquier actualización posterior.

## Secuencias

| Versión | Entrada | Suelo | Fin |
| --- | --- | --- | --- |
| Reverse | Recorrido original y Reverse Cinematic Impact Trailer | 8 s: Movie Logo Intro Impact | 11,1 s |
| Drama | 1,2 s de logo WARLAND sobre negro, seguido del recorrido original | 9,2 s: clímax de Cinematic Drama Riser e impacto | 12,3 s |

Se conservan el centro de la espiral, la toma lejana a mitad de la bajada,
la apertura del techo, la formación del cuerpo y el retorno al jugador.
La versión Drama muestra el logo al inicio y no lo repite en el aterrizaje.
No se prolonga la espera para reproducir los 31 segundos del riser original:
se usa su tramo 16,75–29,05 s. El Movie impact se recorta a 4,45–7,55 s para
no introducir otra preparación al tocar el suelo. Reverse mantiene el tono y
se ajusta de 10,077 a aproximadamente 8 s.

Deep Cinematic Wind Hum está guardado sin incorporarlo a la mezcla.
Los tres efectos incorporados usan la categoría `ui`, independiente de Música.
Los truenos cosméticos se conservan al 30 % del volumen anterior para no taparlos.
La recuperación detiene únicamente los sonidos propios de esta llegada.

## Comandos y menú

Solo DanielGamerSC y Hatsudemiku, manteniendo el control administrativo actual.
En Administración > El Pasado y llegadas están las cuatro opciones nuevas.

- `/warland:llegada_reverse`: probar Reverse dentro de la luz del lobby.
- `/warland:llegada_drama`: probar logo breve + Drama dentro de la misma luz.
- `/warland:llegada_usar_reverse`: elegir Reverse para futuras llegadas.
- `/warland:llegada_usar_drama`: elegir Drama para futuras llegadas.
- `/warland:llegada`: conserva la prueba de la versión seleccionada.

La elección se guarda en `warland:arrival_audio_v1`. Una secuencia activa
conserva la variante con la que empezó. Cada jugador recibe su propio sonido;
no se emite una mezcla global al resto del servidor.

## Archivos y licencia

Fuente: https://mixkit.co/free-sound-effects/cinematic/
Licencia consultada: https://mixkit.co/license/#sfxFree

La licencia permite incorporar los efectos en videojuegos, pero no redistribuir
las pistas sueltas o con archivos fuente. Por eso los WAV y OGG de estos efectos
no se guardan en Git. El complemento completo contiene los OGG incorporados.
El atlas muestra los nombres, configuración y enlace al sitio original, sin
publicar una biblioteca independiente de sonidos.

```text
python tools/prepare_arrival_audio.py --download
python tools/build_unified.py --out .local/complete-arrival-audio
```

Requiere FFmpeg. La preparación verifica los SHA-256 de los cuatro originales.
El constructor completo obtiene los archivos locales que falten. El preparador
del laboratorio también los materializa antes de copiar paquetes. Los originales
quedan en `.local/arrival-audio`, incluido el viento reservado. No activar nuevos
experimentos ni cambiar APIs para esta incorporación.

## Verificación

La sonda `--arrival-audio-probe` del verificador unificado comprueba las dos
variantes, concurrencia, impacto al suelo, permisos, inventario, cama, selección
y recuperación durante el logo. Las pruebas del cliente visual y la escucha
dentro de Minecraft se declaran aparte; no se deducen del resultado de BDS.

Las mezclas locales `reverse-preview.ogg` y `drama-preview.ogg` sirven para
comparar tiempos y audio. No son una captura del recorrido 3D de Minecraft.
