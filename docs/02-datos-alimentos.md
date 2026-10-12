# 02 · Base de datos de alimentos

La calidad de la app depende de este documento más que de cualquier otro. Reúne las fuentes verificadas el 11 de octubre de 2026, sus licencias, el modelo de datos y el pipeline que genera el catálogo.

Regla que gobierna todo el pipeline: **ningún valor nutricional se inventa ni se estima sin dejar rastro**. Cada cifra viene de una fila de una fuente identificable. Lo que falta queda vacío, y lo que el pipeline complete desde una segunda fuente queda registrado con su origen.

## 1. Fuentes y papel de cada una

| Fuente | Papel | Cobertura | Formato | Licencia |
|---|---|---|---|---|
| Tablas Peruanas de Composición de Alimentos (TPCA), INS/CENAN, 11.ª edición | Base de alimentos genéricos y platos preparados | 1 125 alimentos y 567 preparaciones | PDF y tablas HTML en la web oficial | Reproducción permitida citando la fuente |
| Tablas Auxiliares (TAFERA), CENAN, 2016 | Porciones en medidas caseras y factores de cocido a crudo | 1 027 porciones, 228 factores | Solo PDF | Reproducción permitida citando la fuente |
| Open Food Facts | Productos envasados por código de barras | 2 823 productos etiquetados para Perú (11 de octubre de 2026) | API, CSV, JSONL, Parquet | ODbL, con atribución y obligación de compartir igual |
| USDA FoodData Central (SR Legacy) | Completar nutrientes que las TPCA no traen | Genéricos | CSV, JSON, API | Dominio público (CC0) |
| Catálogo propio | Productos locales, recetas estándar, alias y porciones | Lo que el dueño agregue | CSV versionados en el repositorio | Propia |

## 2. Tablas Peruanas (TPCA)

- **Edición**: 11.ª edición digital, marzo de 2025 (titulada "versión digital 2023"), ISBN 978-612-310-178-7. Agrega 197 alimentos y actualiza 55 frente a la edición de 2017.
- **Valores**: por 100 g de porción comestible.
- **Nutrientes**: energía (kcal y kJ), agua, proteínas, grasa total, carbohidratos totales y disponibles, fibra dietaria, cenizas, calcio, fósforo, zinc, hierro, sodio, potasio, vitamina A, tiamina, riboflavina, niacina, vitamina C y ácido fólico.
- **Lo que no trae**: grasa saturada, azúcares ni colesterol. Además, muchas celdas están vacías, incluso fibra y sodio en alimentos comunes. En la web oficial un dato faltante aparece como `-1`.
- **Grupos**: cereales (198), verduras (133), frutas (170), grasas y oleaginosas (49), pescados y mariscos (103), carnes (134), lácteos (38), bebidas (32), huevos (16), azucarados (8), misceláneos (51), infantiles (18), leguminosas (88) y tubérculos (87), más el grupo S de alimentos preparados.
- **Acceso**: la web `tablasperuanas.ins.gob.pe` muestra las tablas ya estructuradas, 100 filas por página, con los códigos de nutriente de INFOODS. No ofrece descarga en Excel o CSV ni una API, y no se encontró ninguna digitalización abierta y confiable.
- **Fuente que usa el pipeline (fase 1)**: la web. Es HTML generado en el servidor (Drupal), con paginación `?page=0..11` y cada celda identificada por su columna; su `robots.txt` permite las dos listas. Cada valor trae su unidad (`351kcal`, `9.20g`, `57µg`) y un dato faltante aparece como `-1` (`-1mg`, `-1.00g`). El PDF de la 11.ª edición (187 páginas, texto real) coincide en las filas comparadas y marca el faltante con "•"; leerlo es más frágil, porque los nombres se parten en varias líneas y la celda de código del grupo S está combinada entre estratos. El PDF sirve de referencia: la muestra de control `tests/golden_tpca.csv` se copia de él.
- **Marcas en los nombres**: algunos nombres terminan en asteriscos que la web conserva pero no explica. Según la leyenda al pie de las páginas del PDF, en los alimentos `*` es un valor imputado de la tabla INCAP 2012, `**` de la Tabla Boliviana 2005, `***` de la Tabla Uruguaya y `****` de FAO (50 alimentos en total); en el grupo S, `*` significa "información proveniente de análisis químico". El pipeline quita la marca del nombre y guarda su significado en `provenance`.

### Platos preparados (grupo S)

Este grupo es la razón por la que la app puede ser mejor que las extranjeras, y también su punto más delicado.

- **Origen**: una encuesta de INEI y CENAN sobre menús consumidos fuera del hogar en 1 738 establecimientos de Lima Metropolitana y Callao, separada por estrato socioeconómico (A a E).
- **Estructura**: entradas (SE, 144 platos), segundos (SS, 377), refrescos (SR, 20), bebidas de desayuno (SB, 9) y postres (SP, 17). La web lista 1 103 filas, una por plato y estrato; el código del plato se repite en cada estrato, así que agrupar por código da exactamente las 567 preparaciones que declara el PDF. Hay que agrupar por código y no por nombre: SS277 tiene dos grafías y "Cebiche de pescado" existe como SE25 y como SS59.
- **Platos de laboratorio**: 52 filas no tienen estrato (SS335–SS377 y SB1–SB9). Según el PDF son platos analizados químicamente, no de la encuesta de menús, y solo traen los valores proximales.
- **Agua**: en las sopas y bebidas, agua + macros + cenizas queda lejos de 100 g (en SE1, estrato A, suma unos 27 g), igual en la web y en el PDF. La energía sí cuadra con los macros. Se guarda como se publicó; el agua no tiene columna en `foods`.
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

- **Regla de consolidación del nivel 1**: una fila por plato, con el código como `source_id` estable. Para cada nutriente se guarda la mediana de los estratos que tengan dato (con un número par de estratos, el promedio de los dos valores centrales). Para la energía se guardan además el mínimo y el máximo. Si el máximo supera el doble del mínimo, el plato es de alta variabilidad; eso se calcula al leer el mínimo y el máximo, sin columna propia, y se lista en el reporte (37 platos). `provenance` guarda los estratos usados.
- **Excepción, decidida en la fase 1**: los 52 platos de laboratorio no se consolidan. Llevan `kind='dish'` y `quality='table'`, sin rango, porque su valor es un análisis y no un estimado de menú.
- **Recetas del nivel 2**: se arman con ingredientes en crudo y sus gramos. Los recetarios regionales de CENAN ("Almuerzos familiares saludables") sirven de referencia de ingredientes y cantidades. Cuando existe el estimado de menú del mismo plato, la receta lo referencia para que la búsqueda muestre primero la receta.
- **Recetas estándar (fase 6)**: los recetarios del CENAN dan medidas caseras y no el peso cocido. Decidido con el dueño: cada línea con cantidad pasa a gramos con la tabla I de TAFERA (tazas de loza al ras, cucharadas y cucharaditas llenas), con los gramos que imprime la receta o con el peso bruto por el % comestible de TAFERA; el peso cocido se estima con la tabla II (regla F6-11); la receta entra solo si todas sus líneas con cantidad se convierten; y la sal «con moderación» deja el sodio sin dato. Cada receta con arroz o quinua tiene dos variantes, porque el CENAN no dice qué taza usa: con taza de acero al ras para el arroz y la quinua (preseleccionada; con ella la energía de los menús completos coincide con la que publica el CENAN) y con taza de loza al ras. Las menestras, la arveja fresca y el choclo usan la taza de loza en las dos, porque TAFERA no las pesa con la de acero; una receta sin arroz ni quinua tiene una sola variante. Cada variante es una receta completa del catálogo; la búsqueda muestra solo la preseleccionada (`variant_of` vacío) y el detalle ofrece las dos, con sus propios valores. Son diez platos aprobados por el dueño: cuatro de su lista inicial y seis que eligió entre los platos principales del CENAN que se convierten completos y cuya preparación no usa nada que falte en la lista de ingredientes. `curated/dish_recipes.csv` y `dish_measures.csv` guardan cada línea tal como está impresa, y `python -m pipeline.dish_measures` escribe `dishes.csv` y `dish_items.csv` con la conversión anotada en la fuente de cada ingrediente.
- **Porciones**: la app pide gramos y ofrece porciones guardadas. La forma más precisa y barata de calibrar es pesar el plato habitual una vez y guardarlo como porción personal.

## 3. Porciones y medidas caseras (TAFERA)

Las Tablas Auxiliares para la Formulación y Evaluación de Regímenes Alimentarios (2.ª edición, 2016) contienen tres tablas útiles:

- **Tabla I**: valor nutricional por unidad de consumo en medidas caseras y porcentaje de parte comestible, con 1 027 entradas. De aquí salen porciones como "1 unidad", "1 taza" o "1 cucharada" con su peso en gramos.
- **Tabla II**: factores de conversión de peso de alimentos cocidos a crudos, con 228 entradas. Sirve para registrar un alimento pesado ya cocido y para calcular recetas cuando no se conoce el peso final.
- **Tabla III**: guía visual de dimensiones de las unidades de consumo, con 557 entradas.

Solo existe en PDF. La extracción (fase 6) usa la copia del repositorio del INS (registro 20.500.14196/989), cuyo MD5 publica el propio repositorio; la de `lamejorreceta.ins.gob.pe` corta la conexión. `python -m pipeline.extract_tafera` la descarga a `raw/`, comprueba el MD5 y escribe cada fila con su página en `curated/tafera_table1.csv` y `curated/tafera_table2.csv`. El dueño contrastó 20 filas de cada tabla con el PDF (`tests/tafera_sample.csv`), y una prueba las compara con lo extraído cuando el PDF está en `raw/`.

Cómo se lee (`pipeline/tafera.py`), sin estimar nada:

- Las palabras se arman desde los caracteres, línea por línea, porque pdfplumber mezcla las dos líneas de un nombre que están a 6 puntos.
- Una letra más pequeña es una nota (ε, µ1, Θ2, 1, 2) y nunca forma parte de una cifra. Las notas se guardan aparte.
- En la tabla I el código ancla cada fila. El alimento es el nombre del bloque de la columna de alimentos donde cae la fila, y la unidad es la celda más cercana dentro de ese bloque: una celda puede abarcar dos o tres filas (una unidad con dos pesos netos) o seguir en la línea de abajo si empieza en minúscula o con paréntesis. Algunas cifras traen punto decimal en lugar de coma (`160.5`).
- En la tabla II las columnas salen de los encabezados de cada tabla, que pueden ir lado a lado o una debajo de otra. Un título en mayúsculas (POLLO, RES, HUEVO DE GALLINA) es el grupo de las filas siguientes.
- Un asterisco marca los datos que la edición de 2016 tomó de la de 1985: 111 filas de la tabla I y 106 de la tabla II.
- La energía impresa en cada fila de la tabla I solo sirve para comprobar que la fila pertenece a su alimento: las kcal por 100 g deben parecerse a las del resto del bloque.
- El peso bruto y el porcentaje de parte comestible se guardan cuando la fila trae uno solo de cada uno (el pollo trae dos, con y sin pellejo, y quedan vacíos). Sirven para pasar a peso neto un ingrediente que una receta da en peso bruto («½ kg de papa blanca»).

De las tablas a `servings.csv` y `cooking_factors.csv` (`python -m pipeline.tafera_curate`, sin el PDF): cada alimento de TAFERA necesita una decisión en `curated/tafera_map.csv` (su alimento de las TPCA, o ninguno), las notas que distinguen dos filas de una misma unidad se nombran en `tafera_variants.csv` («con cáscara», «jugo colado») y las filas sueltas se excluyen o se mueven en `tafera_rows.csv`. Las porciones usan el peso neto y las filas con asterisco llevan «dato de 1985» en `source` (decidido con el dueño). La etiqueta es la unidad de TAFERA, con el calificador del mapa entre paréntesis y la variante al final: «Unidad (trucha pequeña), filete». El método de un factor lleva el calificador entre paréntesis: «Sancochado (en rodajas)». El comando se detiene si falta una decisión, si un alimento recibiría dos veces la misma etiqueta o el mismo método, o si alguna regla sigue pendiente de aprobación. Conserva las filas de `servings.csv` y `cooking_factors.csv` que no vienen de TAFERA.

Criterios del emparejamiento: el nombre, el estado (crudo o cocido) y la energía por 100 g que imprime TAFERA, que calculó sus valores con las TPCA. Una pieza con hueso o espinas no recibe factor de cocción, porque TAFERA no dice si el peso cocido los incluye.

Hallazgos del PDF que no se corrigen solos: en la página 57 las líneas y los nombres ponen las filas 7-6 y 7-13 en la leche fresca, pero sus kcal por 100 g son las de la leche evaporada y la leche en polvo; el código 11-91 aparece dos veces (el segundo debería ser 11-92); y tres alimentos repiten una unidad sin nota que la distinga (harina de trigo, charqui de llama/alpaca y frijol zarandaja sancochado).

## 4. Productos envasados

### Open Food Facts

- **Tamaño**: 2 823 productos etiquetados para Perú (11 de octubre de 2026), con predominio de snacks, galletas y bebidas. 1 665 traen kcal, proteína, grasa y carbohidratos por 100 g (59 %); el reporte de calidad da el detalle por nutriente en cada generación.
- **Descarga**: para más de unos cientos de productos piden usar las exportaciones. El pipeline usa el Parquet de Hugging Face (unos 8 GB, se actualiza dos veces al día): DuckDB lo lee a distancia y solo baja las columnas y los grupos de filas con `en:peru` (unos 375 MB, ~5 minutos). Hugging Face limita las solicitudes a su URL `/resolve/`, así que el pipeline resuelve una vez la redirección y DuckDB lee de la CDN. El extracto queda en `raw/off/peru.parquet`.
- **Cómo se normaliza, sin estimar nada**:
  - `energy_kcal` solo desde `energy-kcal`; los productos que solo traen kJ quedan sin kcal.
  - `sodium_mg` solo desde `sodium` (cambio de g a mg), nunca desde la sal.
  - Open Food Facts guarda un solo valor de carbohidratos, el de la etiqueta. Va a `carbs_total_g`, porque las etiquetas peruanas siguen el formato estadounidense ("Carbohidratos totales"); en productos con etiqueta europea es en realidad el disponible. `carbs_avail_g` queda vacío en `off.db`.
  - Líquido o sólido (revisado en la fase 4, decisión F4-1). Para los líquidos, los valores "100g" de Open Food Facts son por 100 ml, así que la regla solo decide cómo se lee cada producto y no supone ninguna densidad. En orden:
    1. `basis='100ml'` si `nutrition_data_per='100ml'` o `product_quantity_unit='ml'`.
    2. `'100g'` si `product_quantity_unit='g'`: la guía INACAL GP 110:2022 (4.1.2) clasifica por la unidad del contenido neto declarado, así que un yogur bebible vendido en gramos es sólido.
    3. Sin unidad, `'100ml'` si `categories_tags` incluye `en:beverages`. Solo el 35 % de los productos trae categorías.
    4. Si no, `'100g'`.
  - `needs_preparation=1` si alguna categoría indica un producto para preparar (`en:beverage-preparations`, `en:instant-beverages`, `en:dehydrated-beverages`, `en:dried-products-to-be-rehydrated`, `en:syrups`, `en:instant-coffees`, `en:cocoa-and-chocolate-powders`). Conserva la base de lo que se vende. La guía GP 110 (4.1.4) evalúa estos productos ya preparados, así que la app no les calcula octógonos.
  - Con el extracto del 11 de octubre de 2026: 177 productos por 100 ml (antes 129) y 46 para preparar. Las categorías tienen errores (hay un café instantáneo marcado solo como bebida); el reporte da los conteos en cada generación.
  - Nombre: la entrada en español, si no la del idioma principal, si no la primera no vacía. Un producto sin nombre se conserva para la búsqueda por código.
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

La app puede calcular las advertencias de la Ley 30021 cuando el producto tiene los datos necesarios. Parámetros vigentes de la segunda fase (desde el 17 de septiembre de 2021), con el criterio "mayor o igual a". Verificados el 11 de octubre de 2026 contra el Art. 4 del DS 017-2017-SA y la guía INACAL GP 110:2022:

| Nutriente | Sólidos (por 100 g) | Bebidas (por 100 ml) |
|---|---|---|
| Sodio | 400 mg | 100 mg |
| Azúcar total | 10 g | 5 g |
| Grasas saturadas | 4 g | 3 g |

- Un producto se trata como bebida cuando su campo `basis` es `100ml`, y como sólido cuando es `100g`. El azúcar que se compara es el total, con los azúcares naturales incluidos (definición del reglamento modificada por el DS 012-2018-SA).
- Un producto con `needs_preparation` no se evalúa: la guía GP 110 (4.1.4) usa el producto ya preparado, y la etiqueta da los valores del polvo o del concentrado.
- El octógono de grasas trans no se calcula en la primera versión, porque la norma remite a otra regulación y ninguna de las fuentes trae ese dato de forma confiable.
- Como las TPCA no traen azúcares ni grasa saturada, los octógonos solo se calculan para productos con datos de etiqueta.
- El proyecto de 2022 que pasaba los parámetros a valores por 100 kcal (RM 526-2022/MINSA, publicada para comentarios el 19 de julio de 2022) no se aprobó. Las modificaciones posteriores del Manual (por ejemplo, el DS 017-2023-SA) solo tratan de los adhesivos. Cualquier cambio de parámetros debe anunciarse con 12 meses de anticipación (Art. 4).
- Leyenda oficial: "ALTO EN SODIO", "ALTO EN AZÚCAR" o "ALTO EN GRASAS SATURADAS" dentro del octógono negro y "EVITAR SU CONSUMO EXCESIVO" debajo. La app dibuja los suyos con la nota de que los calculó ella.

## 5. USDA FoodData Central

- Datos de dominio público con licencia CC0. Solo piden citar la fuente.
- Para alimentos genéricos el conjunto útil es **SR Legacy**, de cobertura amplia y congelado desde 2018. Pesa pocos megabytes en CSV.
- Uso en este proyecto: completar azúcares, grasa saturada y fibra cuando las TPCA no los traen. Nunca reemplaza las calorías ni los macronutrientes de un alimento que sí está en las TPCA, y no aporta alimentos nuevos al catálogo.
- El emparejamiento entre un alimento peruano y uno de USDA se hace con una tabla revisada a mano (`curated/usda_map.csv`), no de forma automática por nombre. Cada valor completado así queda anotado en `provenance`.
- Se hace en la fase 6 (decisión F6-10): `pipeline/usda.py` elige los nutrientes por su nombre en `nutrient.csv` ("Sugars, Total", "Fatty acids, total saturated", "Fiber, total dietary", tal como los nombra la descarga de abril de 2018) y `fetch_usda.py` descarga SR Legacy a `raw/usda/` solo si el mapa tiene filas.
- Criterios del emparejamiento (aprobado por el dueño el 12 de octubre de 2026, con 289 alimentos): el mismo alimento (misma especie, o una variedad de la misma especie) en el mismo estado (crudo, cocido en agua, frito, seco, harina, en conserva, con o sin cáscara), con proteína, grasa y carbohidratos parecidos. No se comparan las kcal, porque las TPCA las calculan con los carbohidratos disponibles y USDA con los totales: en menestras y verduras las de USDA salen más altas aunque los macros coincidan. Un valor de USDA que supera aquello de lo que forma parte en las TPCA no se completa (F6-10). Las especies nativas sin equivalente, las preparaciones regionales y los productos de marca quedan fuera. `curated/usda_review.csv` guarda la decisión y el motivo de cada uno de los 1 125 alimentos; el pipeline no lo lee.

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
food_cooking_factors -- food_id, method, cooked_to_raw_factor, source (esquema 2, fase 6)
food_nutrients     -- food_id, nutrient_code, value (calcio, hierro, vitaminas)
foods_fts          -- FTS5 sobre name, aliases y brand
meta               -- catalog_version, fecha de generación, fuentes y textos de atribución
```

Reglas:

- Un dato sin valor es `NULL`. Nunca `0` ni `-1`, porque un cero se sumaría como si fuera real. Esto incluye la energía y los macronutrientes.
- La identidad estable de un alimento es el par `source` + `source_id`. El `id` numérico solo sirve dentro de una misma versión del archivo.
- Valores de `quality`: `table` para los alimentos genéricos de las TPCA y los 52 platos de laboratorio del grupo S, `menu_estimate` para los platos de la encuesta de menús del grupo S, `recipe` para las recetas estándar y `label` para productos cargados desde una etiqueta.
- `group_code`: la letra del código de las TPCA (`A12` → `A`) o el prefijo del plato (`SE25` → `SE`). Las etiquetas para mostrar están en `src/i18n/es-PE.json`.
- `food_nutrients` guarda solo los valores presentes, con la etiqueta INFOODS como `nutrient_code` (`ENERC_KJ` para la energía en kJ). El ácido fólico, que no trae etiqueta en las TPCA, usa el código literal `ACIDO_FOLICO`. Las unidades están en `meta.nutrient_units`.
- `foods_fts` es una tabla FTS5 normal (guarda el texto) sobre `name`, `aliases` (concatenados) y `brand`, con `rowid = foods.id` y más peso para el nombre que para los alias.
- `meta` guarda `catalog_version` (hash del contenido), `schema_version`, las fuentes y el texto de atribución. No guarda fechas de generación: los mismos datos producen el mismo archivo.

### `off.db` (solo lectura, generado por el pipeline)

Una tabla `products` con las mismas columnas nutricionales que `foods`, `barcode` como clave primaria, más `name`, `brand`, `basis`, `needs_preparation` (desde `schema_version` 2, fase 4), `completeness` y `last_modified` (UTC, ISO 8601). Tiene su propio índice FTS5 (`products_fts`, sobre nombre y marca) y su tabla `meta` con `off_version`, la fecha del dato más reciente (`off_snapshot`), la atribución de la ODbL y la nota sobre los carbohidratos.

### `user.db` (lectura y escritura, con migraciones)

Todas las tablas llevan `id` UUID, `created_at`, `updated_at` y `deleted_at`. Esas tres marcas de tiempo van en UTC con formato ISO 8601. El día al que pertenece un registro (del diario, del peso, del agua o de `day_status`) se guarda aparte, como fecha local en texto (`2026-10-11`).

| Tabla | Contenido |
|---|---|
| `profile` | Sexo para la fórmula, fecha de nacimiento, estatura, porcentaje de grasa opcional, nivel de actividad |
| `goals` | Historial de objetivos: tipo, ritmo, calorías, macros, modo de macros, fecha de inicio. Cada fila guarda además una copia de los datos con que se calculó (peso, edad, estatura, porcentaje de grasa, nivel de actividad y fórmula), para poder explicar el resultado y comparar después contra el peso actual. Desde la fase 2 guarda también la TMB, el GET, el ajuste pedido, los códigos de ajuste y de nota del motor (JSON) y el ritmo real estimado. Cada cambio es una fila nueva; la más reciente es el objetivo actual Desde la fase 7, `tdee_source` (`formula` o `adaptive`) dice si el GET salió del factor de actividad o del gasto observado (03 §10) |
| `weight_log` | Fecha y peso. Se crea en la fase 2, con el peso del onboarding como primer registro. Desde la fase 5 un pesaje se puede quitar (borrado lógico) y recuperar con "Deshacer"; si hay varios en un día, la tendencia usa el último |
| `diary_entries` | Fase 3. Fecha local, comida del día (`breakfast`, `lunch`, `dinner` o `snacks`), `origin` y `food_key` del alimento, copia de su nombre, marca, grupo y `quality`, `basis` (`100g`, `100ml` o `entry`), `amount` (gramos o mililitros; nulo con `entry`) y copia de las nueve columnas nutricionales en la base copiada. Índice por fecha |
| `day_status` | Fase 3. Fecha local (única) y `complete`, la marca de "día completo". Cambiarla actualiza la misma fila |
| `custom_foods` | Fase 3. Alimentos y productos propios: nombre, marca, `barcode` opcional, `basis` (`100g` o `100ml`) y las nueve columnas nutricionales. Un campo vacío es `NULL`; `carbs_avail_g` queda en `NULL` porque las etiquetas peruanas declaran los carbohidratos totales. Fase 4 (migración `0002_products`): índice por `barcode`, que guarda los dígitos tal como se escribieron o leyeron; `serving_amount`, la porción de la etiqueta en g o ml según `basis` (opcional), y `linked_origin` (solo `catalog`) con `linked_food_key`, el alimento genérico del que toma sus valores un producto cuyo envase no trae tabla nutricional. En ese caso sus columnas nutricionales quedan en `NULL` |
| `favorites` | Fase 3. `origin` y `food_key` del alimento, con índice único sobre los dos. Quitar un favorito es un borrado lógico y volver a marcarlo recupera la fila |
| `saved_servings` | Fase 6 (migración `0004_recipes`). Porciones personales: `origin` y `food_key` del alimento, etiqueta y cantidad (g, o ml en un alimento por 100 ml). Borrado lógico |
| `recipes` y `recipe_items` | Fase 6 (migración `0004_recipes`). `recipes`: nombre, porciones y peso final cocido en g. `recipe_items`: receta, `origin` (`catalog`, `off` o `custom`) y `food_key` del ingrediente, cantidad en crudo (g, o ml en un alimento por 100 ml) y orden. Solo referencias: los valores se calculan al leer la receta (F6-2). En el diario, una receta tiene `origin` = `recipe` y su UUID como clave |
| `water_log` | Fase 5 (migración `0003_tracking`). Fecha local y `amount_ml`, una fila por toma, con índice por fecha. "Deshacer" es el borrado lógico de esa fila |
| `off_cache` | Fase 4. Respuestas de la API de Open Food Facts por código de barras (único): `status` (`found` o `not_found`), nombre, marca, `basis`, `needs_preparation`, las nueve columnas nutricionales y `fetched_at` (UTC). Un `not_found` se vuelve a consultar a los 7 días; un `found` se conserva. Es la copia privada que permite la licencia (sección 4) |
| `settings` | Una fila por clave, con el valor en JSON. Fase 2: `appearance` (`automatic`, `light` o `dark`) y `water_goal_ml` (2 000 por defecto). Fase 5: `reminders`, con `{ on, time: 'HH:MM' }` para cada comida y para el peso, todos apagados por defecto. Después: comidas del día |

Un registro del diario referencia su alimento con dos campos: el origen (`catalog`, `off`, `custom` o `quick` para el ingreso rápido sin alimento; `recipe` llega con las recetas propias) y la clave estable dentro de ese origen: `tpca:SS155` (`source:source_id`) en el catálogo, el código de barras en Open Food Facts y el UUID en los alimentos propios. El ingreso rápido no tiene clave. Como además guarda el nombre y la copia de valores, sigue siendo válido aunque el alimento desaparezca del catálogo.

Cómo se valora un registro (fase 3, decisión F3-1):

- Con `basis` igual a `100g` o `100ml`, cada valor copiado se multiplica por `amount` / 100. Un registro por 100 ml guarda mililitros y nunca se convierte a gramos, porque eso exigiría una densidad que ninguna fuente da.
- Con `entry` (ingreso rápido), los valores son del registro entero y se usan tal cual. Solo las calorías son obligatorias; los macros que no se escriben quedan en `NULL`.
- El total del día suma los valores presentes. Si a algún registro le falta un nutriente, el total de ese nutriente se muestra como parcial; si a todos les falta, como "Sin dato".
- Los carbohidratos del diario son `carbs_total_g` (decisión F3-5).

### Actualización del catálogo

Al iniciar, la app compara el `catalog_version` de la tabla `meta` del archivo instalado con el del archivo incluido en los assets. Si difieren, vuelve a copiar el archivo desde los assets. Lo mismo para `off.db`. `user.db` nunca se reemplaza.

Lo que esto implica con `expo-sqlite` en el SDK 57, verificado en su documentación y su código:

- `SQLiteProvider` con `assetSource` copia la base desde los assets solo si todavía no existe en el teléfono. Un APK nuevo con otro catálogo **no** reemplaza la copia instalada. La comparación de versiones la hace la app, y cuando difieren fuerza la copia con `forceOverwrite`.
- Cómo quedó en la fase 1: el pipeline escribe `assets/db/manifest.json` con `catalog_version` y `off_version`, que la app importa como módulo JSON. Al arrancar, `src/db/bundled-databases.ts` abre cada archivo instalado, lee su versión en `meta` y lo cierra; si falta la tabla (archivo nuevo o vacío) o la versión difiere, lo reemplaza con `importDatabaseFromAssetAsync(nombre, { assetId, forceOverwrite: true })`.
- No existe una opción para abrir una base en modo de solo lectura. La app ejecuta `PRAGMA query_only = ON` al abrir `catalog.db` y `off.db`.
- `useSQLiteContext` devuelve un solo proveedor, así que no se usa `SQLiteProvider` para estas bases: `BundledDatabasesProvider` las abre y expone `useCatalogDb()` y `useOffDb()`.
- Metro ya reconoce la extensión `.db` como asset, así que no hace falta configurarlo.

## 9. Búsqueda

- Índice FTS5 con `tokenize = "unicode61 remove_diacritics 2"`, de modo que "aji" encuentra "ají" y "platano" encuentra "plátano". Efecto secundario conocido: la `ñ` se trata como `n`, así que "ano" coincide con "año". La opción `remove_diacritics 2` existe desde SQLite 3.27, y `expo-sqlite` del SDK 57 trae la 3.50.3 con FTS5 activado.
- Consulta por prefijo: cada palabra escrita se convierte en `"palabra"*` y se combinan con Y lógico. La entrada del usuario se limpia antes de pasarla a `MATCH`. Esa conversión es una función pura con sus propias pruebas.
- Los alimentos propios y el historial viven en `user.db`, sin índice FTS5. Desde la fase 3, `matchesQuery` (`src/features/diary/search.ts`) aplica en TypeScript la misma regla: cada palabra escrita debe ser el comienzo de una palabra del nombre o de la marca, sin tildes ni mayúsculas, y la `ñ` cuenta como `n`. Un reciente que el índice encontró por un alias también se muestra en su bloque (decisión F3-7).
- La búsqueda consulta cada origen por separado y combina los resultados en TypeScript en este orden: alimentos propios, recientes y frecuentes del usuario; recetas estándar; resto del catálogo; productos de Open Food Facts. Dentro de cada bloque se ordena por la relevancia de FTS5. Un alimento aparece una sola vez. Las recetas estándar todavía no existen, así que en la fase 3 ese bloque no aparece.
- Alias iniciales para nombres regionales: palta y aguacate, camote y batata, choclo y maíz, betarraga y remolacha, cebiche y ceviche, culantro y cilantro, kion y jengibre, vainita y judía verde, arveja y guisante, maní y cacahuate, frejol y frijol.
- Cómo se generaron en la fase 1 (143 filas en `curated/aliases.csv`): para cada alimento cuyo nombre contiene el término peruano, el alias es el nombre con el otro término ("Palta Hass" → "Aguacate Hass"), así funcionan los plurales. No se aplica al revés, porque "Maíz morado" no es "choclo morado"; solo los pares de grafía (cebiche y ceviche, frejol y frijol) van en los dos sentidos. Se omite el alias si el nombre ya contiene el otro término. Desde ahora el archivo se edita a mano.

## 10. Pipeline

Carpeta `data-pipeline/` en Python con `uv`:

```
data-pipeline/
  src/pipeline/
    http_cache.py      # descargas con caché en raw/, User-Agent con contacto y pausas
    fetch_tpca.py      # descarga las 24 páginas de las dos listas de la web
    parse_tpca.py      # lee las tablas HTML, comprueba unidades, convierte -1 en NULL, separa las marcas
    normalize_tpca.py  # alimentos y consolidación de los estratos del grupo S
    curated.py         # carga y valida los CSV de curated/
    fetch_off.py       # extrae los productos de Perú del Parquet de Open Food Facts
    normalize_off.py   # productos de off.db y exclusión de valores imposibles
    catalog_db.py      # escribe catalog.db y off.db con sus índices FTS5
    validate.py        # las validaciones de abajo
    quality_report.py  # genera out/quality-report.md
    build_catalog.py   # comando único: todo lo anterior y la copia a assets/db/
  curated/             # CSV versionados, ver abajo
  raw/                 # caché de descargas, fuera de git
  out/                 # catalog.db, off.db y quality-report.md recién generados
  tests/               # pruebas del pipeline y muestra de control
```

El pipeline genera los archivos en `out/` y, si todas las validaciones pasan, los copia a `assets/db/` en la raíz del proyecto junto con `manifest.json`. Los dos `.db` y el manifiesto se versionan en git, para que la app compile sin tener que ejecutar el pipeline. El comando único es `uv run --directory data-pipeline python -m pipeline.build_catalog`; con `--refresh` vuelve a descargar todo. `--skip-golden` omite la muestra de control y solo sirve mientras se llena: el reporte lo advierte.

Los `source_id` de los alimentos propios (`source = 'curated'`) llevan siempre un prefijo que indica su tipo, como `dish-lomo-saltado` o `prod-7750000000000`. Así nunca coinciden con un código de las TPCA (`A12`, `SE25`), y las columnas de `curated/` que solo guardan `source_id` no son ambiguas. El pipeline falla si encuentra un `source_id` propio sin prefijo.

Archivos de `curated/`. Todos llevan una columna `source` obligatoria, y el pipeline falla si está vacía:

| Archivo | Columnas | Fase |
|---|---|---|
| `aliases.csv` | `source_id`, `alias`, `source` | 1 |
| `servings.csv` | `source_id`, `label`, `grams`, `is_default`, `source` | 1 (plantilla) y 6 |
| `products.csv` | Productos locales cargados a mano desde la etiqueta, con las columnas de `foods` | 4 |
| `dishes.csv` | `dish_id`, `name`, `servings`, `final_cooked_grams`, `related_source_id`, `missing_nutrients`, `variant_of`, `variant_label`, `source` | 6 |
| `dish_items.csv` | `dish_id`, `ingredient_source_id`, `grams_raw`, `source` | 6 |
| `cooking_factors.csv` | `source_id`, `method`, `cooked_to_raw_factor`, `source` | 6 |
| `usda_map.csv` | `source_id`, `fdc_id`, `nutrients`, `source`, `note` (alimento de USDA y motivo) | 6 |
| `usda_review.csv` | Revisión de los 1 125 alimentos de las TPCA frente a SR Legacy, con la propuesta y su motivo (registro; el pipeline no lo lee) | 6 |
| `dish_recipes.csv` | `dish_id`, `name`, `servings`, `related_source_id`, `missing_nutrients`, `variant_of`, `variant_label`, `source` | 6 |
| `dish_measures.csv` | `dish_id`, `line`, `amount`, `measure` (`tafera`, `grams` o `gross_grams`), `tafera_code`, `source_id`, `method`, `note`, `source` | 6 |
| `tafera_table1.csv`, `tafera_table2.csv` | Filas extraídas de TAFERA con su página (las escribe `extract_tafera`) | 6 |
| `tafera_map.csv` | `table`, `group`, `tafera_food`, `source_id`, `qualifier`, `note`, `source` | 6 |
| `tafera_variants.csv` | `table`, `tafera_food`, `mark`, `variant`, `source_id`, `note`, `source` | 6 |
| `tafera_rows.csv` | `page`, `code`, `action` (`skip` o `move`), `source_id`, `note`, `source` | 6 |

Validaciones que el pipeline ejecuta siempre:

1. **Conteos contra la fuente**: 1 125 alimentos y 1 103 filas de preparaciones antes de consolidar los estratos. Si no coinciden, el pipeline falla. Tras consolidar se esperan 567 preparaciones. Si el número es otro, se anota en el reporte para investigarlo.
2. **Rangos**: ningún valor negativo y ningún macronutriente mayor que 100 g por 100 g. Si ocurre en las TPCA, el pipeline falla, porque indica un error de lectura. En Open Food Facts un valor imposible es un error de quien cargó el producto: el producto se excluye de `off.db` y se lista en el reporte. Ahí cuentan como imposibles un macronutriente o el sodio por encima de 100 g por 100 g y más de 950 kcal por 100 g (la grasa pura da 900 con el factor de Atwater, pero su energía bruta ronda 9.4 kcal/g y hay etiquetas de aceite que declaran 929). También se excluyen los códigos que no son GTIN.
3. **Coherencia energética**: comparar las kcal declaradas con `4 × proteína + 4 × carbohidratos disponibles + 9 × grasa + 2 × fibra`. Si faltan los carbohidratos disponibles, se usan los totales menos la fibra. Si falta algún otro término, la comprobación se omite para ese alimento. Las diferencias mayores al 15 % se listan en el reporte, sin corregirlas.
4. **Duplicados** por nombre normalizado y por código de barras, listados en el reporte.
5. **Muestra de control**: `tests/golden_tpca.csv`, con al menos 30 alimentos sacados del PDF oficial por el dueño del proyecto. El pipeline debe reproducirlos con exactitud, y falla si el archivo tiene menos de 30 filas. Esta muestra no la genera Claude Code ni sale del catálogo, porque es la única verificación independiente del proceso. Desde la fase 1 trae los 1 125 alimentos de la tabla principal, extraídos del PDF, y todos coinciden con lo leído de la web.
6. **Búsqueda**: una prueba en Python abre el `catalog.db` generado y confirma que "aji" encuentra "ají" y que "platano" encuentra "plátano".
7. **Reporte de cobertura**: porcentaje de valores nulos por nutriente y por grupo, y completitud de los productos de Open Food Facts.

Buenas prácticas al leer la web del INS: revisar su `robots.txt`, identificarse con un `User-Agent` con contacto, guardar cada página en caché y dejar pausas entre solicitudes. Son 12 páginas de preparaciones y 12 de alimentos, así que no hace falta ninguna prisa.

## 11. Pendientes por verificar

Resuelto en la fase 1 (11 de octubre de 2026):

- **Qué platos trae el grupo S**: la lista completa de los 567 platos está al final de `out/quality-report.md`. De los platos consultados están lomo saltado (SS155, "con arroz"), arroz con pollo (SS33), seco de res (SS294 a SS297), arroz chaufa de pollo (SS23), pollo a la brasa (SS196, "con papas fritas"), causa (SE15, SE17, SE18) y papa a la huancaína (SE74). No están tal cual: ají de gallina (solo SS335, de laboratorio; existe SS10 "Ají de pollo con arroz"), tallarines verdes solos (SS325 y SS327 los traen con pollo o res) y tacu tacu solo (SS307 a SS311, siempre con proteína).
- Las 1 103 filas de la web corresponden a los 567 códigos del PDF.
- Completitud de Open Food Facts: ver la sección 4.

Resuelto en la fase 4: el proyecto de 2022 que cambiaba los parámetros de los octógonos no se adoptó (sección 4, "Octógonos").

Sigue pendiente:

- Ubicación actual de la "Tabla de Composición de Alimentos Industrializados" de 2002, cuyo enlace oficial está roto.
- Términos de reutilización de datos de la web de las TPCA: la web no tiene términos de uso ni cláusula de reutilización. El PDF autoriza la reproducción citando la fuente.

## Fuentes

- [TPCA, 11.ª edición (PDF)](https://repositorio.ins.gob.pe/bitstreams/6cc030c5-daf4-4f19-9357-6910343796d9/download)
- [TPCA: lista de alimentos](https://tablasperuanas.ins.gob.pe/lista-alimentos)
- [TPCA: lista de alimentos preparados](https://tablasperuanas.ins.gob.pe/lista-alimentos-preparados)
- [App oficial TPCA para Android](https://play.google.com/store/apps/details?id=app.tpca.ins.gob.pe)
- [TPCA 2017, 10.ª edición (PDF)](https://lamejorreceta.ins.gob.pe/sites/default/files/2020-12/tablas-peruanas-QR_0.pdf)
- [TAFERA 2016 (PDF), repositorio del INS](https://repositorio.ins.gob.pe/handle/20.500.14196/989), la copia que usa el pipeline
- [TAFERA 2016 (PDF), lamejorreceta](https://lamejorreceta.ins.gob.pe/sites/default/files/2020-12/TAFERA%202016%20OK%20final.pdf), misma edición; el servidor corta la conexión desde el entorno de la nube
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
- [DS 017-2017-SA, texto con la tabla del Art. 4](https://www.fger.org/wp-content/uploads/2025/07/2_decreto_supre_017_de_alimentacion.pdf)
- [Guía INACAL GP 110:2022 (clasificación de bebidas y sólidos, 4.1)](https://alertas-v3.directoriolegislativo.org/wp-content/uploads/2022/12/Gu%C3%ADa-peruana-110.pdf)
- [RM 526-2022/MINSA, proyecto de parámetros por 100 kcal](https://busquedas.elperuano.pe/dispositivo/NL/2087682-1)
- [DS 017-2023-SA, modificación del Manual (adhesivos)](https://busquedas.elperuano.pe/normaslegales/decreto-supremo-que-modifica-el-manual-de-advertencias-publi-decreto-supremo-n-017-2023-sa-2191835-1/)
- [FatSecret Platform: ediciones de la API](https://platform.fatsecret.com/api-editions)
- [Edamam Food Database API](https://developer.edamam.com/food-database-api)
- [FAO/INFOODS: tablas de América Latina](https://www.fao.org/infoods/infoods/tables-and-databases/latin-america/en/)
