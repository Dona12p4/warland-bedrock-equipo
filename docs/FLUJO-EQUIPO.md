# WARLAND · Trabajo en equipo

Los tres enlaces corresponden al mismo repositorio. Cada persona conserva su historial y propone cambios por separado.

| Espacio | Rama de referencia | Uso |
| --- | --- | --- |
| Autor | [codex/warland-autor](https://github.com/Dona12p4/warland-bedrock-equipo/tree/codex/warland-autor) | Cambios propios, con revisión de lo que se va a combinar |
| Compañero | [addons-Dark](https://github.com/Dona12p4/warland-bedrock-equipo/tree/addons-Dark) | Aportes de Dark, con su propia revisión |
| Combinado | [main](https://github.com/Dona12p4/warland-bedrock-equipo/tree/main) | Versión que el equipo ya integró |

## Cómo evitar que vuelvan errores de una versión anterior

1. Obtener el estado de las tres ramas con `git fetch origin`. Antes de editar, leer los [criterios de juego](CRITERIOS-JUGABLES.md).
2. Partir de la última combinación revisada. En una rama personal antigua, incorporar los cambios de `origin/main` sin forzar ni descartar su historial. Si contiene una estructura antigua del proyecto, trasladar los cambios concretos en una rama auxiliar desde la base actual.
3. Revisar lo que aporta cada persona con `git diff --stat origin/main...HEAD`. Si los dos modificaron una misma función, revisar las dos versiones, el estado del mundo ya visitado y las pruebas de regresión.
4. Proponer cada aporte por separado en GitHub con destino a `main`. Comprobar el paquete completo y los cambios de la otra persona antes de combinar. Mantener los autores originales. Evitar sobrescribir la rama de otra persona o subir un mundo de juego, perfiles, grabaciones privadas, credenciales o copias de seguridad.
5. Al integrar, compilar un único `WARLAND.mcaddon` con su BP y RP. Verificar identificadores, cambios, versión y huellas del paquete anterior. La publicación del código y la instalación en una partida se autorizan por separado.

Cada rama comparte el historial anterior. Los cambios de Dark que ya estaban integrados siguen jugando en las versiones del autor. El historial de GitHub y las solicitudes de revisión identifican los aportes nuevos.
