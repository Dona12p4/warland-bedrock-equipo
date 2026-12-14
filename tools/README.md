# Herramientas de WARLAND

[Proyecto](../README.md) · [Documentación](../docs/README.md) · [Pruebas](../tests/)

Ejecuta los comandos desde la raíz del repositorio. Para consultar los modos de trabajo, usa `python tools/team.py --help`.

## Puntos de entrada

| Tarea | Herramienta | Alcance |
| --- | --- | --- |
| Revisar fuentes | [team.py](team.py) | La opción `check` valida los módulos y actualiza los datos generados del catálogo. |
| Generar el Atlas | [catalog.py](catalog.py) y [build_site.py](build_site.py) | La compilación web queda en la carpeta local del proyecto. |
| Preparar el complemento | [build_unified.py](build_unified.py) | Une los módulos manteniendo el orden de activación. |
| Preparar el sonido local | [prepare_arrival_audio.py](prepare_arrival_audio.py) y [prepare_past_glitch.py](prepare_past_glitch.py) | Material con distribución restringida. Consulta la [guía de audio](../docs/LLEGADA-AUDIO-MIXKIT.md). |
| Preparar estructuras | [prepare_discoveries.py](prepare_discoveries.py) | [Descarga y verificación local](../docs/EXPLORACION-REMOTA.md) de los cinco archivos. |
| Ensayar el paquete integrado | [verify_unified_native.py](verify_unified_native.py) | Usa las [sondas de Bedrock](probes/) sobre una copia de laboratorio. |
| Comprobar el arranque en Linux | [verify_linux_lab.py](verify_linux_lab.py) | Descarga la referencia pública del mundo y comprueba el inicio y cierre del laboratorio. |

## Cómo añadir pruebas

Coloca las pruebas de Python y de Node en [tests](../tests/). Los scripts de Bedrock que se copian temporalmente al servidor de ensayo van en [probes](probes/). Las rutas de estos archivos se resuelven desde el verificador. Mantén los archivos producidos por los ensayos en `.local/`.

## Instalación y migraciones

Las utilidades de instalación y las migraciones históricas son específicas de cada versión y destino. Antes de usarlas, contrasta la [versión instalada](../docs/ESTADO.md) con la [guía de paridad](../docs/PACK-COMPLETO-Y-PARIDAD.md). La validación del código se realiza por separado de cualquier instalación.
