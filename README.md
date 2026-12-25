# WARLAND 3 · Bedrock

**[Rama del autor · 0.8.129](docs/APORTES-DONA12P4-08129.md)** · Correcciones de Equipos, Guía y El Pasado.

**[Beta 0.8.127 y aportes por sistema](docs/APORTES-DONA12P4-08127.md)** · El mapa descargable y el código de juego se versionan por separado.

**[Versión jugable 0.8.124](docs/BETA-08124.md)** · [Picos y portales](docs/PICOS-Y-PORTALES.md) · [Revisión 0.8.105](docs/AJUSTES-08105.md) · [Ramas del equipo](docs/FLUJO-EQUIPO.md) · [Criterios de juego](docs/CRITERIOS-JUGABLES.md) · [Estado de la versión](docs/ESTADO.md) · [Guías por tema](docs/README.md) · [Herramientas](tools/README.md) · [Atlas del Umbral](docs/ATLAS-UMBRAL.md)

**[Mapa del equipo · WARLAND 0.8.127](https://github.com/Dona12p4/warland-bedrock-equipo/releases/tag/world-20261222-083110)** · El día 1 conserva el lobby y El Pasado. La descarga conserva la 0.8.127 y la rama del autor incluye las correcciones posteriores. Ejecuta PREPARAR-EQUIPO en un clon independiente para verificar la descarga y preparar el audio local.

La fuente de los 37 módulos está en [packs](packs/). El complemento completo reúne un paquete de comportamiento y uno de recursos. La partida con sus construcciones, inventarios y progreso se guarda por separado. El mundo de pruebas de `world-release.json` tiene su propia fecha de publicación.

| Para trabajar en | Abre |
| --- | --- |
| Mecánicas y lógica | [Comportamientos](packs/behavior_packs/) |
| Modelos, texturas, sonidos e interfaz | [Recursos](packs/resource_packs/) |
| Textos de la guía y fichas del Atlas | [Catálogo](catalogo/) |
| Pruebas y validación | [Pruebas](tests/) y [sondas de Bedrock](tools/probes/) |
| Preparar el entorno de otro colaborador | [Inicio en otro equipo](docs/INICIO-OTRA-CUENTA.md) |

Para comprobar un clon limpio, usa Python 3.10 o posterior y Node.js 22 desde la raíz del proyecto.

```bash
python -m pip install -r requirements-test.txt
python tools/team.py check
python -m unittest discover -s tests -v
node --test "tests/*.test.mjs"
```

Los sonidos de Mixkit con restricciones de redistribución se preparan en local. Consulta [la guía de audio](docs/LLEGADA-AUDIO-MIXKIT.md). Cada publicación del [Atlas web](https://dona12p4.github.io/warland-bedrock-equipo/) corresponde a la versión integrada en `main`.

## Primer uso del companero: Linux y Codex en terminal

El companero trabaja en Linux instalado directamente y tiene arranque dual Windows. Desde la terminal donde ya usa Codex:

```bash
git clone --branch main https://github.com/Dona12p4/warland-bedrock-equipo.git WARLAND-Equipo-104
cd WARLAND-Equipo-104
bash PREPARAR-EQUIPO.sh
bash ABRIR-CODEX.sh
```

Para conservar un laboratorio anterior, utiliza un nombre de carpeta que todavía esté libre. Si ya tienes un clon de esta versión, entra en él y ejecuta los dos últimos comandos. El preparador instala herramientas faltantes con apt cuando esta disponible, solicita su propia autenticacion GitHub, descarga la base, registra las comprobaciones y prepara BDS Linux en Ubuntu 22.04+ x86_64. Python minimo 3.10. En otra distribucion prepara codigo/contexto y deja indicada la prueba nativa pendiente. Tambien se puede elegir `bash PREPARAR-EQUIPO.sh --solo-codigo`.

`ABRIR-CODEX.sh` inicia su Codex instalado con la carpeta correcta, sin cambiar modelo, autenticacion ni permisos. AGENTS.md aporta las reglas de trabajo y dirige a las decisiones/estado compartidos. Puede pedir directamente una tarea; no necesita copiar las conversaciones del propietario.

- `bash ACTUALIZAR-Y-PROBAR.sh`: sincronizar y arrancar el BDS Linux local; cerrar con `stop`.
- `python3 tools/team.py smoke --seconds 15`: comprobar arranque/carga/cierre sin jugador.
- `bash ABRIR-CATALOGO.sh`: sincronizar y ver modelos, clips y recursos en su navegador.

Para la revision visual en Minecraft Bedrock de Windows, arrancar su Windows y usar otro clon con el preparador `.cmd`. Los cambios de codigo viajan por Git; las carpetas `.local`, los binarios y el progreso de cada laboratorio se mantienen separados. El servidor Linux no sigue funcionando durante el arranque de Windows. El kit no monta particiones ni abre puertos de red.

## Preparacion en Windows

1. Tener Minecraft **Bedrock para Windows** y la aplicacion ChatGPT/Codex instalada; iniciar sesion con la cuenta que usara el. Aceptar la invitacion con su cuenta GitHub para enviar cambios al proyecto; no hace falta para leer el atlas o descargar el mundo.
2. Descargar el kit inicial entregado por el propietario, descomprimirlo y abrir **PREPARAR-EQUIPO.cmd**. Instala Git, GitHub CLI y Python si faltan; pide autenticar GitHub y su gamertag una vez. Descarga el proyecto y el BDS fijado desde Minecraft, verifica los archivos y prepara la copia local del mundo.
3. Abrir la carpeta indicada como proyecto local en Codex. Escribir la tarea normalmente: «Haz que el sol no se mueva». La IA lee AGENTS.md, sincroniza y trabaja en una rama aislada.
4. Para jugar, **ACTUALIZAR-Y-PROBAR.cmd**; en Minecraft agregar servidor **127.0.0.1**, puerto **19152**. El servidor se cierra escribiendo `stop`, no cerrando la consola a la fuerza. Si el cliente requiere habilitar loopback, consultar el enlace oficial al final; los permisos los acepta el usuario.

No hay que configurar lenguajes ni copiar mobs a mano. Iniciar sesion en ChatGPT por si solo no abre el proyecto ni otorga acceso a GitHub. La preparacion inicial necesita esos pocos pasos y el computador encendido.

## Como se conservan ambos trabajos

- `python tools/team.py begin sol-quieto`: incorpora main y crea una rama.
- Editar `packs/`, probar, guardar un commit en la rama. La IA puede realizar estas tareas.
- `python tools/team.py sync`: trae los cambios oficiales y los combina con los commits de la rama. Si hay conflicto, se detiene para resolverlo; nunca descarta archivos automaticamente.
- `python tools/team.py prepare-lab`: comprueba que la rama contiene la main actual y prepara el laboratorio con TODOS los paquetes. Si otro acaba de agregar tres mobs, una rama anterior no puede probar/publicar sin incorporarlos.
- `python tools/team.py check` y `python -m unittest discover -s tests -v`: comprobaciones estructurales y del flujo. No sustituyen jugar ni probar la nueva mecanica.
- `python tools/team.py smoke`: arranque y cierre nativo BDS del laboratorio, sin jugadores. `play` abre la consola interactiva para la prueba real.
- `python tools/team.py proposal`: prepara evidencia de diferencias/base. Luego la IA puede enviar una rama y PR cuando el usuario lo autorice. El propietario revisa y decide integrar a main y, por separado, instalar en el mundo oficial.

Al haber un snapshot nuevo del mapa, el laboratorio se respalda y usa la copia nueva. Si solo cambian packs, se preservan su terreno, DB e inventarios. Cada tarea en worktree tiene `.local` independiente; cambiar el puerto en `.local/user.json` para ejecutar dos a la vez.

## Proponer cambios

1. Sincroniza el repositorio con el árbol limpio antes de editar. Crea una rama de trabajo y conserva la distribución modular de [packs](packs/).
2. Revisa el diff, actualiza el [estado](docs/ESTADO.md) y las [decisiones](docs/DECISIONES.md), y ejecuta las pruebas.
3. Envía la rama a GitHub y abre una solicitud de revisión para `main`. La integración, la instalación en una partida y la publicación de una copia del mundo son acciones independientes.

El complemento se construye desde las fuentes modulares. Evita usar el paquete instalado como sustituto de esas fuentes. Para una entrega, consulta [Paquete completo y paridad](docs/PACK-COMPLETO-Y-PARIDAD.md). Los archivos de trabajo, mundos, respaldos y exportaciones locales quedan fuera de Git.

## Otros archivos de referencia

- `pack-order/`: activacion y versiones del mundo, en orden.
- `baseline.json`: inventario y hashes de la base inicial.
- `world-release.json`: puntero verificado al snapshot publicado, sin guardar DB en Git.
- `catalogo/`: HTML, visor 3D y descripciones; datos generados desde packs al capturar, sincronizar, comprobar o publicar mundo. Los datos generados no se commitean para evitar conflictos.
- `tools/build_site.py` y `.github/workflows/pages.yml`: publicacion automatica del atlas desde main. Solo incluye packs, catalogo y documentos de estado; excluye datos locales y credenciales. La cobertura total es de archivos de packs, no de todas las pruebas manuales ni de prototipos no instalados.
- `docs/`: estado, decisiones y referencia histórica.
- `.local/`: mundos, BDS, descargas, respaldo, configuracion personal. Ignorado por Git.

Solo RP recibe identificadores propios dentro del laboratorio para separar la cache visual del mundo oficial. Los UUID BP y sus datos persistentes se conservan. No se registran packs en Shared ni se modifican instalaciones existentes. Las versiones y experimentos de la base se conservan.

Documentacion oficial: [Codex CLI y carpeta de trabajo](https://learn.chatgpt.com/docs/cli/reference), [AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md), [BDS para Ubuntu y Windows](https://www.minecraft.net/en-us/download/server/bedrock), [inicio del servidor Bedrock](https://learn.microsoft.com/en-us/minecraft/creator/documents/bedrockserver/getting-started?view=minecraft-bedrock-stable).
