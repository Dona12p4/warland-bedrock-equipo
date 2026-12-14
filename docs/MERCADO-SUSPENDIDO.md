# Mercado Suspendido

Cruza el portal dorado del norte de La Cuna. Llegas a una plaza de El Pasado, en 4104.5, 160, 4114.5, lejos de los dos pueblos. Para volver entra en el arco dorado que está a la derecha de la estrella. Sales en la cara interior de la puerta de La Cuna, mirando al centro.

## Compras

Los puestos de Salud, Provisiones y Estilo muestran sus artículos y la confirmación de compra en la interfaz de la Bitácora. Acércate al mostrador. Interactúa con el comerciante o agáchate delante de él. Elige un artículo, revisa el importe y confirma. El saldo es el de la cuenta de Warcoins. La maqueta de 150 WC no se transfiere a los jugadores.

| Puesto | Artículo | Precio normal |
| --- | --- | ---: |
| Corazón | Seguro de inventario para una muerte | 40 WC |
| Corazón | Recuperar un corazón de vida máxima | 100 WC |
| Moneda | Ocho panes | 4 WC |
| Moneda | Dieciséis antorchas | 3 WC |
| Estrella | Estela de ámbar | 24 WC |
| Estrella | Insignia violeta del perfil | 16 WC |

Cuando están activas la beta y la tienda gratuita, la confirmación indica que el coste es cero. Se respetan la validación del seguro y el máximo de diez corazones. El seguro protege el inventario durante una muerte. La experiencia y la pérdida de corazones siguen sus reglas habituales.

La estela se puede ocultar y volver a encender desde Estilo. La insignia aparece junto al nombre en el perfil de la Bitácora. Se guarda una sola compra de cada cosmético por cuenta. Para una provisión se necesita una casilla vacía o una pila compatible que admita el lote completo.

## Editar la tienda

Los dueños y los administradores de WARLAND pueden usar **Administración → Modo creativo** para romper y colocar bloques en el mercado. Al construir, agacharse deja de abrir las compras. Puedes interactuar con el vendedor directamente. En supervivencia se aplican las mismas protecciones que a los compradores. Tener creativo sin el rol de administración no permite cambiar el local.

En la primera visita a partir de la 0.8.78 se baja un bloque el mostrador, los dos faroles y el puesto de cada vendedor. El comprador y el vendedor quedan a la misma altura. La migración comprueba los materiales originales y guarda la marca `warland:market_counter_v3` para conservar las ediciones posteriores. Los precios y las reglas de compra siguen iguales.

## Mercado de bloques

En El Pasado, la primera visita carga los nueve chunks de la isla de 43 × 33 bloques. Una estructura nueva solo se coloca si el volumen está libre. Los locales, cubiertas, mostradores, barandillas, escaleras, faroles y el mosaico central usan bloques del juego. Permanecen tres vendedores y un emblema de moneda. El corazón y la estrella se dibujan con sus vendedores. Los identificadores antiguos se conservan para reconocer y retirar la decoración anterior.

El regreso tiene un marco de cuarzo, arenisca, oro y piedra negra. La superficie funcional es la misma puerta dorada de La Cuna, en tres columnas por cinco filas. El centro queda en X 4122, Z 4102 y la superficie abarca Y 161 a 165. Está despejada una fila completa de aire delante y otra detrás. El arco consume 40 ticks de contacto, se cancela al salir y comprueba que la superficie siga en su sitio. Se mantienen los precios, las reglas de beta, el saldo y el paso de confirmación.

## Conversión al visitar

El generador produce la estructura y una tabla de cambios desde el mercado original. Al entrar con la marca `warland:market_built_v1`, la versión nueva actualiza las celdas del diseño anterior en lotes de 160, sin volver a colocar toda la isla. Las ediciones con bloques distintos a los previstos se conservan. El aire y las sustituciones del mismo tipo que el original no se distinguen del terreno propio del mercado. El marcador `warland:market_blocks_v2` registra que el nuevo paso quedó despejado. Una visita normal posterior no vuelve a construir. Si se genera un mundo sin el terreno de la isla, ambas marcas deben corresponder a ese mundo.

## Comprobación

`python tools/build_market_island.py` genera la estructura y `market-upgrade.js`. La antigua maqueta de `node tools/build_market.cjs` solo se escribe en `.local/market-v1-reference`. Las comprobaciones de acceso, material y conversión se ejecutan con `python -m unittest discover -s tests -p test_market.py`.

En un laboratorio desechable con El Pasado, ejecutar la sonda del paquete completo con `WARLAND_MARKET_PROBE=1` y `--menu-probe`. Para la segunda ronda se incluye una copia exacta del mercado anterior bajo `structures/warland/market_v1_lab.mcstructure` únicamente en la copia de prueba. Se verifican dos visitantes simultáneos, compras, cancelaciones, regreso, protección de ediciones, ausencia de duplicados y las dos orientaciones de la sirena de poste.

La sirena se prepara sin base, con nueve cubos y media sección de poste por bloque. Al colocar dos orientadas hacia lados opuestos, los soportes forman un único poste visual de 4 × 4 píxeles. Cada lado puede activarse por separado. Se conserva el audio.

## Alcance de esta preparación

Fuente local `codex/mercado-bloques-sirena`, juego `cab6475` sobre 0.8.54 y candidato de estudio 0.8.57. Informes en `outputs/mercado-bloques-sirena-20261213`. El visor es una reconstrucción local de la estructura con materiales aproximados. Esta preparación no instala nada. Si existe una entrega posterior con estos cambios, conservar esa integración y no reinstalar este candidato.
