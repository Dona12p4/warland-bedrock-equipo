# Nota de migración para Codex: de `hogar_render.cjs` al generador de giro

Para quien mantiene un addon que hoy llama a `hogar_render.cjs` (en Hogar, desde `hogar_ui.py`). Guía general: `docs/GUIA_GIRO.md`. El generador vive en `warland_api/tools/giro/`; desde Python se localiza el `cli.mjs` con una ruta configurable al checkout de Warland API (hoy `RENDERER` es un archivo hermano; pasa a ser una dependencia entre addons).

## 1. Qué sustituye

`hogar_render.cjs` (render de 32 vistas) y, en el paso (b), también la reducción y atlas de Pillow y la generación del fragmento `hogar_giro_*` de `libro_ui.py`.

## 2. Dos pasos

**(a) Sustitución directa por stdin, modo `hogar`.** Cambiar solo la ruta: `node <warland_api>/tools/giro/cli.mjs <lado>` con la misma entrada (array de `{elements, width, rgba base64, angle?}`) y la misma salida (32 vistas RGBA crudas por variante, `lado*lado*4` bytes). Las vistas coinciden con las de `hogar_render.cjs` (probado byte a byte con `WARLAND_EXTERNAL_ROOT`), salvo dos diferencias deliberadas: una UV fuera de la textura se descarta (Hogar pinta negro opaco) y `angle: null` da error (Hogar usa el valor por defecto -2.54). Hogar no provoca ninguna. El resto de `hogar_ui.py` (reducción, atlas) sigue igual. `lado` debe ser entero entre 1 y 1024.

**(b) Config por stdin con `elements` en línea, encuadre `estable` y fragmento.** Los `elements` de Hogar se preparan en Python (filtrado, escala, tinte, hamaca sintética), así que el CLI con `.bbmodel` no sirve; el config puede traer los `elements` directamente y leerse de stdin:

```python
cfg = {"raiz": str(RAIZ), "salida": "addon/RP/textures/ui/warland_experiencias/hogar",
       "espacio": "warland_experiencias_hogar", "prefijo": "hogar_giro", "fija": True,
       "variantes": [{"id": nombre, "elements": elements,
                      "textura": {"ancho": ancho, "rgba_base64": rgba_b64},
                      **({"azimut_inicial": -1.08} if es_hamaca else {})}  # hamaca; el resto usa -2.54
                     for nombre, elements, ancho, rgba_b64, es_hamaca in variantes]}
out = subprocess.run(["node", CLI, "-"], input=json.dumps(cfg), capture_output=True, text=True, check=True)
informe = json.loads(out.stdout)
```

Escribe `<id>.png`, `fija_<id>.png` y `<id>.giro.json`. Con el mismo `espacio`/`prefijo`, todos los `<id>.giro.json` son idénticos: basta fusionar uno.

## 3. Qué conserva el addon (spec §13.3)

- Filtrado de cubos, tinte, hamaca sintética y su `azimut_inicial` -1.08 (por variante; antes `payload['angle']`), nombres de archivo `{kind}_{wood}_{trim}` y `fija_`, y las vistas manuales `vista_0..15`.
- `PREVIEW_VISUALS` y la lista de modelos se quedan como están; el generador no los lee.
- Namespace `warland_experiencias_hogar` y `prefijo`: los define el addon; no pueden estar vacíos ni contener `/`, `..` ni `.`.
- La fusión del fragmento en su propio archivo UI: el generador no toca `_ui_defs` ni el archivo UI; el addon añade `type`, posición y `#texture`. `disable_anim_fast_forward` va dentro del `control` del fragmento (en Hogar hoy solo lo lleva `giro`); el simulador de menús lo ignora, el cliente no.

## 4. Avisos nuevos (spec §13.4)

- `estable` cambia la escala frente a `hogar` (un marco por vista, escala común del cilindro); el informe da `escala_estable`, `escala_hogar` y `factor_escala`. Si se aleja de 1, ajustar `margen` o `pivote`.
- La textura debe medir igual que `resolution` en `.bbmodel`; con `elements` en línea el alto sale de la longitud del RGBA.
- Topes: render ≤ 1024 px y atlas ≤ 4096 px por lado (stdin solo aplica el primero). Salidas bajo `<raiz>/INSTALLED_REL`, fuera de la raíz, con `..` o con symlink que escapa se rechazan; dos variantes no pueden escribir el mismo archivo.
- Modelo sin caras con textura: atlas transparente y aviso; con caras y extensión 0: error.

## 5. Cómo comprobar la equivalencia

Con `WARLAND_EXTERNAL_ROOT` apuntando a la carpeta que contiene `experiencias/`: `tests/giro_hogar_real.test.js` (vistas `hogar` byte a byte; atlas frente a Pillow con ±2 por canal, porque Pillow cuantiza a 8 bits el intermedio premultiplicado; byte a byte a 384 px sin reducir) y `stdin real` de `tests/giro_cli.test.js`. Se lanzan con `cd warland_api && WARLAND_EXTERNAL_ROOT=<carpeta> npm test`; sin la variable se saltan.
