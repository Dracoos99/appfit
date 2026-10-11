# 02 · Base de datos de alimentos

La calidad de la app depende de este documento más que de cualquier otro. Reúne las fuentes verificadas el 11 de octubre de 2026, sus licencias, el modelo de datos y el pipeline que genera el catálogo.

Regla que gobierna todo el pipeline: **ningún valor nutricional se inventa ni se estima sin dejar rastro**. Cada cifra viene de una fila de una fuente identificable. Lo que falta queda vacío, y lo que el pipeline complete desde una segunda fuente queda registrado con su origen.

## 1. Fuentes y papel de cada una

| Fuente | Papel | Cobertura | Formato | Licencia |
|---|---|---|---|---|
| Tablas Peruanas de Composición de Alimentos (TPCA), INS/CENAN, 11.ª edición | Base de alimentos genéricos y platos preparados | 1 125 alimentos y 567 preparaciones | PDF y tablas HTML en la web oficial | Reproducción permitida citando la fuente |
| Tablas Auxiliares (TAFERA), CENAN, 2016 | Porciones en medidas caseras y factores de cocido a crudo | 1 027 porciones, 228 factores | Solo PDF | Reproducción permitida citando la fuente |
| Open Food Facts | Productos envasados por código de barras | 2 816 productos etiquetados para Perú | API, CSV, JSONL, Parquet | ODbL, con atribución y obligación de compartir igual |
| USDA FoodData Central (SR Legacy) | Completar nutrientes que las TPCA no traen | Genéricos | CSV, JSON, API | Dominio público (CC0) |
| Catálogo propio | Productos locales, recetas estándar, alias y porciones | Lo que el dueño agregue | CSV versionados en el repositorio | Propia |

## 2. Tablas Peruanas (TPCA)

- **Edición**: 11.ª edición digital, marzo de 2025 (titulada "versión digital 2023"), ISBN 978-612-310-178-7. Agrega 197 alimentos y actualiza 55 frente a la edición de 2017.
- **Valores**: por 100 g de porción comestible.
- **Nutrientes**: energía (kcal y kJ), agua, proteínas, grasa total, carbohidratos totales y disponibles, fibra dietaria, cenizas, calcio, fósforo, zinc, hierro, sodio, potasio, vitamina A, tiamina, riboflavina, niacina, vitamina C y ácido fólico.
- **Lo que no trae**: grasa saturada, azúcares ni colesterol. Además, muchas celdas están vacías, incluso fibra y sodio en alimentos comunes. En la web oficial un dato faltante aparece como `-1`.
- **Grupos**: cereales (198), verduras (133), frutas (170), grasas y oleaginosas (49), pescados y mariscos (103), carnes (134), lácteos (38), bebidas (32), huevos (16), azucarados (8), misceláneos (51), infantiles (18), leguminosas (88) y tubérculos (87), más el grupo S de alimentos preparados.
- **Acceso**: la web `tablasperuanas.ins.gob.pe` muestra las tablas ya estructuradas, 100 filas por página, con los códigos de nutriente de INFOODS. No ofrece descarga en Excel o CSV ni una API, y no se encontró ninguna digitalización abierta y confiable. El pipeline tendrá que leer el HTML o extraer el PDF.

### Platos preparados (grupo S)

Este grupo es la razón por la que la app puede ser mejor que las extranjeras, y también su punto más delicado.

- **Origen**: una encuesta de INEI y CENAN sobre menús consumidos fuera del hogar en 1 738 establecimientos de Lima Metropolitana y Callao, separada por estrato socioeconómico (A a E).
- **Estructura**: entradas (SE), segundos (SS), refrescos (SR), bebidas de desayuno (SB) y postres (SP). La web lista 1 103 filas, una por plato y estrato. Al consolidar los estratos deberían quedar las 567 preparaciones que declara el PDF.
- **Limitaciones**:
  - Son promedios por 100 g, en su mayoría calculados. No incluyen receta ni ingredientes.
  - No incluyen el peso de la porción. Saber que el cebiche tiene unas 90 kcal por 100 g no dice cuánto pesa un plato.
  - La variación entre estratos puede ser enorme. El cebiche de pescado va de 82 a 99 kcal por 100 g, pero el choclo con queso va de 39 a 239.

**Cómo se manejan en la app**, en tres niveles de confianza:

| Nivel | Origen | Etiqueta en la app | Valor de `quality` | Uso |
|---|---|---|---|---|
| 1 | TPCA grupo S, con los estratos consolidados | "Estimado de menú", con el rango mínimo a máximo | `menu_estimate` | Amplitud: cientos de platos desde el primer día |
| 2 | Receta estándar calculada por ingredientes desde las TPCA | "Receta estándar", con la receta visible | `recipe` | Los platos que más se comen |
| 3 | Receta del usuario | "Mi receta" | No aplica, vive en `user.db` | La versión real de cada plato |

- **Regla de consolidación del nivel 1**: una fila por plato. Para cada nutriente se guarda la mediana de los estratos que tengan dato (con un número par de estratos, el promedio de los dos valores centrales). Para la energía se guardan además el mínimo y el máximo. Si el máximo supera el doble del mínimo, el plato se marca como de alta variabilidad.
- **Recetas del nivel 2**: se arman con ingredientes en crudo y sus gramos. Los recetarios regionales de CENAN ("Almuerzos familiares saludables") sirven de referencia de ingredientes y cantidades. Cuando existe el estimado de menú del mismo plato, la receta lo referencia para que la búsqueda muestre primero la receta.
- **Porciones**: la app pide gramos y ofrece porciones guardadas. La forma más precisa y barata de calibrar es pesar el plato habitual una vez y guardarlo como porción personal.

## 3. Porciones y medidas caseras (TAFERA)

Las Tablas Auxiliares para la Formulación y Evaluación de Regímenes Alimentarios (2.ª edición, 2016) contienen tres tablas útiles:

- **Tabla I**: valor nutricional por unidad de consumo en medidas caseras y porcentaje de parte comestible, con 1 027 entradas. De aquí salen porciones como "1 unidad", "1 taza" o "1 cucharada" con su peso en gramos.
- **Tabla II**: factores de conversión de peso de alimentos cocidos a crudos, con 228 entradas. Sirve para registrar un alimento pesado ya cocido y para calcular recetas cuando no se conoce el peso final.
- **Tabla III**: guía visual de dimensiones de las unidades de consumo, con 557 entradas.

Solo existe en PDF. Su extracción se hace en la fase 6. Hasta entonces, los pesos de las porciones los ingresa el dueño en `curated/servings.csv` a partir de TAFERA o de su propia balanza, siempre con la fuente anotada.

## 4. Productos envasados

### Open Food Facts

- **Tamaño**: 2 816 productos etiquetados para Perú, con predominio de snacks, galletas y bebidas. La proporción con información nutricional completa no se pudo medir, y el pipeline debe reportarla.
- **Descarga**: para más de unos cientos de productos piden usar las exportaciones. Hay un Parquet en Hugging Face con la columna `countries_tags`, que se filtra por `en:peru` en local con DuckDB.
- **API para productos que no estén en el catálogo**: `GET /api/v3/product/{código}.json`. El límite es de 15 consultas por minuto por IP para lectura de productos y exige un `User-Agent` propio con el formato `NombreApp/Versión (correo)`. La búsqueda por texto no debe usarse para autocompletar.
- **Licencia y lo que exige**:
  - Atribución visible en la app: "Contiene datos de Open Food Facts, disponibles bajo la Open Database License", con enlaces.
  - Compartir igual: si se combina con otras bases, la base resultante debe publicarse como datos abiertos. Por eso los datos de Open Food Facts viven en un archivo propio (`off.db`) y nunca se mezclan en las tablas del catálogo con los del INS o los propios.
  - Al distribuir la app a otras personas hay que publicar el subconjunto derivado de Open Food Facts que se use. Esta es una lectura práctica de la licencia y no reemplaza una consulta legal.
- **Copias privadas permitidas en `user.db`**: la copia de valores que guarda cada registro del diario y la caché de respuestas de la API (`off_cache`). Son datos del propio usuario en su teléfono y no forman parte de ningún catálogo que se distribuya.

### Etiquetas peruanas

- En Perú **la tabla nutricional no es obligatoria** en los alimentos envasados. La declaración es voluntaria según la norma técnica, salvo para las grasas trans.
- Un estudio de 2022 sobre 4 404 productos en tres supermercados de Lima encontró que cerca del 28 % no declaraba ninguna información nutricional y que solo el 46 % declaraba los cuatro nutrientes críticos.
- Consecuencia para la app: el flujo "crear producto desde la etiqueta" debe aceptar datos por 100 g o por porción y permitir campos vacíos. Cuando el envase no trae información, debe permitir enlazar el producto con un alimento genérico equivalente.

### Octógonos

La app puede calcular las advertencias de la Ley 30021 cuando el producto tiene los datos necesarios. Parámetros vigentes de la segunda fase (desde septiembre de 2021), con el criterio "mayor o igual a":

| Nutriente | Sólidos (por 100 g) | Bebidas (por 100 ml) |
|---|---|---|
| Sodio | 400 mg | 100 mg |
| Azúcar total | 10 g | 5 g |
| Grasas saturadas | 4 g | 3 g |

- Un producto se trata como bebida cuando su campo `basis` es `100ml`, y como sólido cuando es `100g`.
- El octógono de grasas trans no se calcula en la primera versión, porque la norma remite a otra regulación y ninguna de las fuentes trae ese dato de forma confiable.
- Como las TPCA no traen azúcares ni grasa saturada, los octógonos solo se calculan para productos con datos de etiqueta.
- Hubo un proyecto de 2022 para cambiar los parámetros a valores por 100 kcal y no se pudo confirmar si se adoptó, así que conviene revisar El Peruano antes de fijar los umbrales en el código.

## 5. USDA FoodData Central

- Datos de dominio público con licencia CC0. Solo piden citar la fuente.
- Para alimentos genéricos el conjunto útil es **SR Legacy**, de cobertura amplia y congelado desde 2018. Pesa pocos megabytes en CSV.
- Uso en este proyecto: completar azúcares, grasa saturada y fibra cuando las TPCA no los traen. Nunca reemplaza las calorías ni los macronutrientes de un alimento que sí está en las TPCA, y no aporta alimentos nuevos al catálogo.
- El emparejamiento entre un alimento peruano y uno de USDA se hace con una tabla revisada a mano (`curated/usda_map.csv`), no de forma automática por nombre. Cada valor completado así queda anotado en `provenance`.
- Se hace en la fase 6.

## 6. Fuentes descartadas

| Fuente | Motivo |
|---|---|
| FatSecret Platform API | Los datos localizados para Perú solo están en el plan de pago Premier. Los planes gratuitos dan datos de Estados Unidos en inglés |
| Edamam | Sin plan gratuito permanente y con fuertes restricciones para guardar datos en caché, lo que impide el uso sin conexión |
| Nutritionix | No se pudieron verificar precios ni términos. Orientada a Estados Unidos |

## 7. Licencias y atribución

| Fuente | Texto de la licencia | Acción |
|---|---|---|
| TPCA 2025 | "Se autoriza su reproducción total o parcial, siempre y cuando se cite la fuente" | Citar edición, autores e institución en la pantalla "Acerca de" |
| TPCA 2017 | "Prohibida la reproducción total o parcial de esta obra por cualquier medio sin autorización" | No usar esta edición como base |
| TAFERA 2016 | Reproducción permitida citando la fuente | Citar |
| Open Food Facts | ODbL 1.0 para la base, CC BY-SA para imágenes | Atribución, archivo separado y publicar lo derivado |
| USDA | CC0 | Citar |

Punto pendiente: la web y la app oficiales de las TPCA no incluyen una cláusula sobre reutilización de datos. Para uso personal no hay problema práctico. Antes de compartir el APK con otras personas conviene escribir al INS/CENAN, explicar el proyecto y pedir confirmación por escrito. Nada de esto es asesoría legal.

## 8. Modelo de datos

### `catalog.db` (solo lectura, generado por el pipeline)

```
foods
  id               INTEGER PRIMARY KEY   -- interno, cambia al regenerar el catálogo
  source           TEXT NOT NULL    -- 'tpca' | 'curated'
  source_id        TEXT NOT NULL    -- código estable: 'A12', 'SE25', 'dish-lomo-saltado'
  source_version   TEXT             -- 'TPCA 11.ª ed. 2025'
  kind             TEXT NOT NULL    -- 'generic' | 'dish' | 'branded'
  name             TEXT NOT NULL
  group_code       TEXT
  brand            TEXT NULL
  barcode          TEXT NULL
  basis            TEXT NOT NULL    -- '100g' | '100ml'
  energy_kcal      REAL NULL
  protein_g        REAL NULL
  fat_g            REAL NULL
  carbs_total_g    REAL NULL
  carbs_avail_g    REAL NULL
  fiber_g          REAL NULL
  sugars_g         REAL NULL
  sat_fat_g        REAL NULL
  sodium_mg        REAL NULL
  energy_kcal_min  REAL NULL        -- solo platos del grupo S
  energy_kcal_max  REAL NULL
  quality          TEXT NOT NULL    -- 'table' | 'menu_estimate' | 'recipe' | 'label'
  related_source_id TEXT NULL       -- en una receta estándar, el estimado de menú del mismo plato
  provenance       TEXT NULL        -- JSON: origen por nutriente cuando no es la fuente principal

food_servings      -- id, food_id, label ('1 unidad', '1 taza'), grams, source, is_default
food_aliases       -- food_id, alias
food_recipe_items  -- food_id (receta estándar), ingredient_source_id, grams_raw
food_nutrients     -- food_id, nutrient_code, value (calcio, hierro, vitaminas)
foods_fts          -- FTS5 sobre name, aliases y brand
meta               -- catalog_version, fecha de generación, fuentes y textos de atribución
```

Reglas:

- Un dato sin valor es `NULL`. Nunca `0` ni `-1`, porque un cero se sumaría como si fuera real. Esto incluye la energía y los macronutrientes.
- La identidad estable de un alimento es el par `source` + `source_id`. El `id` numérico solo sirve dentro de una misma versión del archivo.
- Valores de `quality`: `table` para los alimentos genéricos de las TPCA, `menu_estimate` para el grupo S, `recipe` para las recetas estándar y `label` para productos cargados desde una etiqueta.

### `off.db` (solo lectura, generado por el pipeline)

Una tabla `products` con las mismas columnas nutricionales que `foods`, `barcode` como clave primaria, más `completeness` y `last_modified`. Tiene su propio índice FTS5 y su tabla `meta`.

### `user.db` (lectura y escritura, con migraciones)

Todas las tablas llevan `id` UUID, `created_at`, `updated_at` y `deleted_at`. Esas tres marcas de tiempo van en UTC con formato ISO 8601. El día al que pertenece un registro (del diario, del peso, del agua o de `day_status`) se guarda aparte, como fecha local en texto (`2026-10-11`).

| Tabla | Contenido |
|---|---|
| `profile` | Sexo para la fórmula, fecha de nacimiento, estatura, porcentaje de grasa opcional, nivel de actividad |
| `goals` | Historial de objetivos: tipo, ritmo, calorías, macros, modo de macros, fecha de inicio. Cada fila guarda además una copia de los datos con que se calculó (peso, edad, estatura, porcentaje de grasa, nivel de actividad y fórmula), para poder explicar el resultado y comparar después contra el peso actual |
| `weight_log` | Fecha y peso. Se crea en la fase 2, con el peso del onboarding como primer registro |
| `diary_entries` | Fecha, comida del día, origen del alimento, clave del alimento, nombre, gramos y copia de los valores nutricionales por 100 g |
| `day_status` | Fecha y marca de "día completo" |
| `custom_foods` | Alimentos y productos propios, con `barcode` opcional y las mismas columnas nutricionales |
| `favorites` | Origen y clave del alimento |
| `saved_servings` | Porciones personales: origen y clave del alimento, etiqueta y gramos |
| `recipes` y `recipe_items` | Recetas propias: ingredientes, gramos en crudo, peso final cocido y número de porciones |
| `water_log` | Fecha y mililitros |
| `off_cache` | Respuestas de la API de Open Food Facts por código de barras |
| `settings` | Comidas del día, recordatorios, meta de agua |

Un registro del diario referencia su alimento con dos campos: el origen (`catalog`, `off`, `custom`, `recipe` o `quick` para el ingreso rápido sin alimento) y la clave estable dentro de ese origen. Como además guarda el nombre y la copia de valores, sigue siendo válido aunque el alimento desaparezca del catálogo.

### Actualización del catálogo

Al iniciar, la app compara el `catalog_version` de la tabla `meta` del archivo instalado con el del archivo incluido en los assets. Si difieren, vuelve a copiar el archivo desde los assets. Lo mismo para `off.db`. `user.db` nunca se reemplaza.

Lo que esto implica con `expo-sqlite` en el SDK 57, verificado en su documentación y su código:

- `SQLiteProvider` con `assetSource` copia la base desde los assets solo si todavía no existe en el teléfono. Un APK nuevo con otro catálogo **no** reemplaza la copia instalada. La comparación de versiones la hace la app, y cuando difieren fuerza la copia con `forceOverwrite`. Para conocer la versión incluida sin abrir el archivo, el pipeline puede generar una constante de TypeScript junto a los `.db`; se decide en la fase 1.
- No existe una opción para abrir una base en modo de solo lectura. La app ejecuta `PRAGMA query_only = ON` al abrir `catalog.db` y `off.db`.
- `useSQLiteContext` devuelve un solo proveedor. Las otras bases se abren con `openDatabaseAsync` después de copiarlas.
- Metro ya reconoce la extensión `.db` como asset, así que no hace falta configurarlo.

## 9. Búsqueda

- Índice FTS5 con `tokenize = "unicode61 remove_diacritics 2"`, de modo que "aji" encuentra "ají" y "platano" encuentra "plátano". Efecto secundario conocido: la `ñ` se trata como `n`, así que "ano" coincide con "año". La opción `remove_diacritics 2` existe desde SQLite 3.27, y `expo-sqlite` del SDK 57 trae la 3.50.3 con FTS5 activado.
- Consulta por prefijo: cada palabra escrita se convierte en `"palabra"*` y se combinan con Y lógico. La entrada del usuario se limpia antes de pasarla a `MATCH`. Esa conversión es una función pura con sus propias pruebas.
- La búsqueda consulta cada origen por separado y combina los resultados en TypeScript en este orden: alimentos propios, recientes y frecuentes del usuario; recetas estándar; resto del catálogo; productos de Open Food Facts. Dentro de cada bloque se ordena por la relevancia de FTS5.
- Alias iniciales para nombres regionales: palta y aguacate, camote y batata, choclo y maíz, betarraga y remolacha, cebiche y ceviche, culantro y cilantro, kion y jengibre, vainita y judía verde, arveja y guisante, maní y cacahuate, frejol y frijol.

## 10. Pipeline

Carpeta `data-pipeline/` en Python con `uv`:

```
data-pipeline/
  src/pipeline/
    fetch_tpca.py      # descarga las tablas HTML con caché local y pausas entre solicitudes
    parse_tpca.py      # normaliza columnas, convierte -1 en NULL, consolida los estratos del grupo S
    fetch_off.py       # filtra el Parquet de Open Food Facts por en:peru
    build_catalog.py   # escribe catalog.db y off.db con sus índices FTS5 y los copia a assets/db/
    quality_report.py  # genera out/quality-report.md
  curated/             # CSV versionados, ver abajo
  raw/                 # caché de descargas, fuera de git
  out/                 # catalog.db, off.db y quality-report.md recién generados
  tests/               # pruebas del pipeline y muestra de control
```

El pipeline genera los archivos en `out/` y, si todas las validaciones pasan, los copia a `assets/db/` en la raíz del proyecto. Los dos `.db` de `assets/db/` se versionan en git, para que la app compile sin tener que ejecutar el pipeline.

Los `source_id` de los alimentos propios (`source = 'curated'`) llevan siempre un prefijo que indica su tipo, como `dish-lomo-saltado` o `prod-7750000000000`. Así nunca coinciden con un código de las TPCA (`A12`, `SE25`), y las columnas de `curated/` que solo guardan `source_id` no son ambiguas. El pipeline falla si encuentra un `source_id` propio sin prefijo.

Archivos de `curated/`. Todos llevan una columna `source` obligatoria, y el pipeline falla si está vacía:

| Archivo | Columnas | Fase |
|---|---|---|
| `aliases.csv` | `source_id`, `alias`, `source` | 1 |
| `servings.csv` | `source_id`, `label`, `grams`, `is_default`, `source` | 1 (plantilla) y 6 |
| `products.csv` | Productos locales cargados a mano desde la etiqueta, con las columnas de `foods` | 4 |
| `dishes.csv` | `dish_id`, `name`, `servings`, `final_cooked_grams`, `related_source_id`, `source` | 6 |
| `dish_items.csv` | `dish_id`, `ingredient_source_id`, `grams_raw` | 6 |
| `cooking_factors.csv` | `source_id`, `method`, `cooked_to_raw_factor`, `source` | 6 |
| `usda_map.csv` | `source_id`, `fdc_id`, `nutrients`, `source` | 6 |

Validaciones que el pipeline ejecuta siempre:

1. **Conteos contra la fuente**: 1 125 alimentos y 1 103 filas de preparaciones antes de consolidar los estratos. Si no coinciden, el pipeline falla. Tras consolidar se esperan 567 preparaciones. Si el número es otro, se anota en el reporte para investigarlo.
2. **Rangos**: ningún valor negativo y ningún macronutriente mayor que 100 g por 100 g. Si ocurre, el pipeline falla, porque indica un error de lectura.
3. **Coherencia energética**: comparar las kcal declaradas con `4 × proteína + 4 × carbohidratos disponibles + 9 × grasa + 2 × fibra`. Si faltan los carbohidratos disponibles, se usan los totales menos la fibra. Si falta algún otro término, la comprobación se omite para ese alimento. Las diferencias mayores al 15 % se listan en el reporte, sin corregirlas.
4. **Duplicados** por nombre normalizado y por código de barras, listados en el reporte.
5. **Muestra de control**: `tests/golden_tpca.csv` con 30 alimentos copiados a mano desde el PDF oficial por el dueño del proyecto. El pipeline debe reproducirlos con exactitud. Esta muestra no la genera Claude Code, porque es la única verificación independiente del proceso.
6. **Búsqueda**: una prueba en Python abre el `catalog.db` generado y confirma que "aji" encuentra "ají" y que "platano" encuentra "plátano".
7. **Reporte de cobertura**: porcentaje de valores nulos por nutriente y por grupo, y completitud de los productos de Open Food Facts.

Buenas prácticas al leer la web del INS: revisar su `robots.txt`, identificarse con un `User-Agent` con contacto, guardar cada página en caché y dejar pausas entre solicitudes. Son 12 páginas de preparaciones y 12 de alimentos, así que no hace falta ninguna prisa.

## 11. Pendientes por verificar

Lo siguiente no se pudo confirmar durante la investigación y queda como primera tarea de la fase de datos:

- **Qué platos trae exactamente el grupo S.** Solo se pudieron ver los primeros 45 (hasta "Chupe de pescado"), porque la herramienta de lectura devolvía siempre la primera página. Falta confirmar que estén lomo saltado, ají de gallina, arroz con pollo y los demás segundos. Los códigos SS llegan al menos hasta SS377, lo que sugiere buena cobertura.
- Que las 1 103 filas de la web correspondan a las 567 preparaciones del PDF.
- Completitud nutricional de los productos peruanos en Open Food Facts.
- Si el proyecto de 2022 que cambiaba los parámetros de los octógonos fue adoptado.
- Ubicación actual de la "Tabla de Composición de Alimentos Industrializados" de 2002, cuyo enlace oficial está roto.
- Términos de reutilización de datos de la web de las TPCA.

## Fuentes

- [TPCA, 11.ª edición (PDF)](https://repositorio.ins.gob.pe/bitstreams/6cc030c5-daf4-4f19-9357-6910343796d9/download)
- [TPCA: lista de alimentos](https://tablasperuanas.ins.gob.pe/lista-alimentos)
- [TPCA: lista de alimentos preparados](https://tablasperuanas.ins.gob.pe/lista-alimentos-preparados)
- [App oficial TPCA para Android](https://play.google.com/store/apps/details?id=app.tpca.ins.gob.pe)
- [TPCA 2017, 10.ª edición (PDF)](https://lamejorreceta.ins.gob.pe/sites/default/files/2020-12/tablas-peruanas-QR_0.pdf)
- [TAFERA 2016 (PDF)](https://lamejorreceta.ins.gob.pe/sites/default/files/2020-12/TAFERA%202016%20OK%20final.pdf)
- [Recetario CENAN "Almuerzos familiares saludables", Cajamarca](https://lamejorreceta.ins.gob.pe/sites/default/files/2023-06/06%20Almuerzos%20FAMILIARES%20saludables%20Cajamarca%202023.pdf)
- [Open Food Facts Perú](https://pe.openfoodfacts.org/)
- [Open Food Facts: datos y exportaciones](https://world.openfoodfacts.org/data)
- [Open Food Facts: términos de uso](https://world.openfoodfacts.org/terms-of-use)
- [Open Food Facts: condiciones de reutilización](https://support.openfoodfacts.org/help/en-gb/12-api-data-reuse/94-are-there-conditions-to-use-the-api)
- [Open Food Facts: documentación de la API](https://openfoodfacts.github.io/openfoodfacts-server/api/)
- [Open Food Facts en Hugging Face (Parquet)](https://huggingface.co/datasets/openfoodfacts/product-database)
- [USDA FoodData Central: guía de la API y licencia](https://fdc.nal.usda.gov/api-guide)
- [USDA FoodData Central: descargas](https://fdc.nal.usda.gov/download-datasets)
- [Estudio sobre declaración nutricional en productos de Lima (Rev Peru Med Exp Salud Publica, 2023)](https://scielosp.org/article/rpmesp/2023.v40n2/141-149/en)
- [DS 017-2017-SA, reglamento de la Ley 30021 (parámetros técnicos)](https://faolex.fao.org/docs/pdf/per171696.pdf)
- [Manual de Advertencias Publicitarias, DS 012-2018-SA](https://busquedas.elperuano.pe/normaslegales/aprueban-manual-de-advertencias-publicitarias-en-el-marco-de-decreto-supremo-n-012-2018-sa-1660606-1/)
- [FatSecret Platform: ediciones de la API](https://platform.fatsecret.com/api-editions)
- [Edamam Food Database API](https://developer.edamam.com/food-database-api)
- [FAO/INFOODS: tablas de América Latina](https://www.fao.org/infoods/infoods/tables-and-databases/latin-america/en/)
