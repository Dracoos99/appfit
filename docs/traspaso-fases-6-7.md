# Traspaso de las fases 6 y 7

Plan y avance de las fases 6 y 7, para continuar en otra sesión. **Se borra al cerrar la fase 7.**

## Decidido con el dueño (12 de octubre de 2026)

- **Fase 6 completa**, en sus tres partes. El dueño habilita en el entorno de la nube los dominios de las fuentes (`www.ins.gob.pe`, `repositorio.ins.gob.pe`, `fdc.nal.usda.gov`).
- **Recetas estándar**: Claude propone diez platos y el dueño aprueba la lista antes de buscar sus fuentes. Cada receta sale de una fuente publicada (por ejemplo los recetarios del CENAN), nunca de memoria, y el dueño la revisa antes de que entre al catálogo.
- **TAFERA**: antes de extraer todo, Claude muestra 20 filas de la tabla I y 20 de la tabla II junto a su página del PDF, y el dueño las contrasta.
- **USDA**: Claude propone el emparejamiento de `curated/usda_map.csv` y el dueño lo aprueba alimento por alimento.
- **Recetas propias**: si a un ingrediente le falta un nutriente, la receta lo muestra como "Sin dato". Nunca se subestima, y no hace falta guardar una marca de parcial.
- **Fase 7**: criterios de aceptación con los parámetros de `03-motor-calculo.md` §10 tal cual: ventana de 28 días (mínimo 21), al menos 80 % de días completos y 2 pesajes por semana, suavizado 0.7/0.3 y cambio semanal de 10 % como máximo. La app propone y la persona acepta o rechaza. El nuevo objetivo conserva el tipo y el ritmo, y respeta los límites de seguridad.
- **Platos aprobados** para las recetas estándar: ají de gallina, tallarines verdes, tacu tacu, lomo saltado, arroz con pollo, seco de res, causa limeña, papa a la huancaína, ceviche de pescado y lentejas guisadas.
- **pdfplumber** (MIT) aprobado como dependencia del pipeline para leer el PDF de TAFERA.
- **Push**: el dueño autorizó el push de la rama de trabajo. El proxy de la nube no deja subir etiquetas (403): se crean aquí y el dueño las sube desde su PC.

## Plan

### Fase 6, parte 1: recetas propias y porciones personales (sin red)

1. Migración `0004_recipes`: `recipes` (nombre, porciones, peso final cocido en g), `recipe_items` (receta, `origin` + `food_key` del ingrediente, cantidad en g o ml según su base, orden; sin copiar nombres ni valores, para no copiar datos de Open Food Facts fuera de lo permitido) y `saved_servings` (alimento, etiqueta y cantidad). Origen `recipe` en el diario.
2. Lógica con pruebas: valores por 100 g de la receta sobre el peso final cocido; "Sin dato" si falta en algún ingrediente o si un ingrediente ya no existe. Prueba contra el cálculo manual.
3. Pantallas: crear y editar receta, elegir ingredientes (catálogo, propios y Open Food Facts), receta en la búsqueda y en el detalle con "1 porción", y porciones personales en el detalle.

### Fase 6, parte 2: TAFERA y USDA (con red y revisión del dueño)

4. Descargar el PDF de TAFERA y SR Legacy con caché en `raw/`. Proponer la dependencia de Python para leer el PDF antes de agregarla.
5. Muestra de 20 filas de cada tabla para el dueño; después, extracción a `curated/servings.csv` y `curated/cooking_factors.csv`.
6. Propuesta de `usda_map.csv` para revisión; completado de azúcares, grasa saturada y fibra con `provenance`.
7. Uso de los factores de cocido en la app.

### Fase 6, parte 3: recetas estándar

8. Lista de diez platos para aprobar; fuentes; `curated/dishes.csv` y `dish_items.csv`; el plato con receta estándar aparece antes que su estimado de menú.

### Fase 7: gasto adaptativo

9. Criterios en `04-fases.md`; lógica pura con pruebas (ejemplo de 2 630 kcal, sin propuesta con datos insuficientes); pantalla que explica el cálculo y propone el ajuste.

## Avance

- Fase 6, parte 1: hecha (migración `0004_recipes`, cálculo, pantallas de receta e ingredientes, porciones personales).
- Fase 7: implementada (motor, migración `0005_adaptive`, propuesta, `/adaptive` y sección en Progreso). Sin etiqueta hasta cerrar la fase 6.
- Maquinaria del pipeline para las partes 2 y 3: hecha y probada con datos de prueba (cargas de `cooking_factors.csv`, `usda_map.csv`, `dishes.csv` y `dish_items.csv`; `standard_recipes.py`; `usda.py` y `fetch_usda.py`; esquema 2 de `catalog.db` con `food_cooking_factors`; receta antes que su estimado). La app ya lee recetas estándar, factores y completados de USDA. Las plantillas de `curated/` están vacías.
- `catalog.db` regenerado el 12 de octubre (versión cf709694c8bb, esquema 2): 1 125 alimentos, 567 platos del grupo S, 8 recetas estándar (4 platos con dos tazas), 959 porciones y 163 factores; la muestra de control coincide en sus 1 125 filas. `off.db` se regeneró con los datos del día (2 818 productos). En la nube, DuckDB necesitó su extensión `httpfs` bajada por HTTPS a `~/.duckdb/extensions/v1.5.6/linux_amd64/`, porque el proxy no deja pasar HTTP plano.
- Siguiente, con red: descargar TAFERA y SR Legacy, mostrar al dueño la muestra de 20 filas de cada tabla de TAFERA, proponer `usda_map.csv`, buscar las fuentes de los diez platos aprobados y regenerar el catálogo.
- Fuentes ubicadas con la búsqueda web (12 de octubre de 2026), sin descargarlas todavía:
  - TAFERA 2016, PDF oficial del INS: https://lamejorreceta.ins.gob.pe/sites/default/files/2020-12/TAFERA%202016%20OK%20final.pdf (comprobar que la portada diga 2016; en `repositorio.ins.gob.pe` hay una copia que parece de una edición anterior).
  - Recetarios del CENAN: colección "Recetarios Saludables por Regiones" en https://www.gob.pe/institucion/ins/colecciones/19559-recetarios-saludables-por-regiones, con los PDF en `cdn.www.gob.pe`. Falta ver cuál trae cada uno de los diez platos.
  - SR Legacy: `fetch_usda.py` usa la dirección de abril de 2018; confirmarla en https://fdc.nal.usda.gov/download-datasets.
- Dominios que necesita el entorno: `lamejorreceta.ins.gob.pe`, `www.gob.pe`, `cdn.www.gob.pe`, `fdc.nal.usda.gov`, y para regenerar `catalog.db`, `tablasperuanas.ins.gob.pe` y `huggingface.co` (más el host al que redirige la descarga del Parquet). El dueño los habilitó, pero la sesión donde se hizo el cambio seguía recibiendo 403 del proxy: el cambio se aplica a las sesiones nuevas. Comprobar al empezar con `curl -sS -o /dev/null -w '%{http_code}' https://fdc.nal.usda.gov`.
- La búsqueda web no sirve para extraer cifras (devuelve resúmenes de otro modelo): los valores salen solo de los archivos descargados.
- F6-11 decidido (12 de octubre de 2026): los ingredientes sin factor suman su peso en crudo, y el peso se propone como estimado y editable. Hechas la lógica (`estimateCookedGrams` y `recipeCookedEstimate`, con pruebas) y la pantalla aprobada por el dueño: "Estimar peso cocido" en la receta, con la forma de cocción por ingrediente. Los factores de TAFERA ya están en `cooking_factors.csv`; se verán en la app cuando se regenere `catalog.db`.
- Sesión del 12 de octubre (2): los seis dominios seguían dando 403 del proxy al empezar. Las partes 2 y 3 siguen esperando la red.
- Red habilitada (12 de octubre, misma sesión): responden `www.gob.pe`, `cdn.www.gob.pe`, `huggingface.co` (redirige a `us.aws.cdn.hf.co`), `tablasperuanas.ins.gob.pe` (con el `User-Agent` del pipeline) y el zip de SR Legacy en `fdc.nal.usda.gov` (la página da 502 a veces). `lamejorreceta.ins.gob.pe` corta la conexión tras el saludo TLS: TAFERA sale del repositorio del INS.
- TAFERA: muestra de 20 + 20 filas aprobada por el dueño, junto con tres decisiones: las porciones usan el peso neto; las filas con `*` (datos de 1985) entran con esa nota en `source`; y el emparejamiento con las TPCA va en `curated/tafera_map.csv`, que el dueño aprueba. Extracción completa en `curated/tafera_table1.csv` (1 027 filas) y `curated/tafera_table2.csv` (228). Propuestos `tafera_map.csv` (446 decisiones: 385 con alimento de las TPCA, 61 fuera; 29 marcadas «Revisar»), `tafera_variants.csv` y `tafera_rows.csv`, con `source` «pendiente de aprobación del dueño». Una prueba en seco da 951 porciones en 198 alimentos y 163 factores en 110. Aprobados por el dueño tal como estaban (12 de octubre): `tafera_curate` escribió 951 porciones en `servings.csv` y 163 factores en `cooking_factors.csv`.
- Recetarios del CENAN revisados (12 de octubre): los 24 «Almuerzos familiares saludables» (2023-2024) de la colección de gob.pe, en `raw/cenan/pdf/`, y la serie «La mejor receta» (2013-2020) del repositorio del INS. Son menús para 4 (ensalada, plato, fruta y refresco) con medidas caseras («1 y 3/4 tazas de arroz», «1 cebolla mediana»), sin gramos ni peso cocido; la metodología dice que cada alimento va «en peso bruto o medida casera» y no define la taza. Platos encontrados: lomo saltado (Huancavelica 2024 pp. 25-26, Loreto 2024 pp. 35-36), arroz con pollo (Tacna 2024 pp. 39-40; con verduras en Huánuco, tarapotino en San Martín, a la ucayalina en Ucayali), seco de res con frijol (Tumbes 2024 pp. 45-46, Áncash 2023 pp. 57-58), tallarín verde con hígado (Tumbes, Cajamarca, Apurímac, Arequipa), quinua guisada con tacu tacu (Junín pp. 39-40), arroz con mariscos y cebiche de pescado (Tumbes pp. 57-58) y lenteja con pollo, pejerrey u otros (varios). No están: ají de gallina (solo ají de pollo, Áncash), causa limeña (solo de sangrecita o de garbanzo) ni papa a la huancaína. Pendiente de decidir con el dueño: cómo pasar las medidas caseras a gramos y qué hacer con los platos que faltan.
- USDA: `fdc.nal.usda.gov` cerró el túnel en todos los intentos de la tarde (página y zip). Reintentar.
- Recetas estándar, decidido con el dueño (12 de octubre): convertir con TAFERA (taza de loza al ras, cucharadas llenas), usar el plato principal de la receta más cercana del CENAN, descartar la receta si alguna línea con cantidad no se convierte, y sodio sin dato si la sal no tiene cantidad. Entran cuatro: lomo saltado (Huancavelica), seco de res con frijol panamito (Áncash), quinua guisada con tacu tacu (Junín) y lenteja con pollo mechado (Lambayeque). Fuera: arroz con pollo (presas con hueso sin tipo), tallarín verde (albahaca o espinaca molida), cebiche (mariscos sin medida), y ají de gallina, causa limeña y papa a la huancaína (no están). Propuesta en `dish_recipes.csv` y `dish_measures.csv`, pendiente de aprobación. Hallazgo: con taza de acero (arroz y quinua) la energía de los menús completos coincide con la que publica el CENAN (lomo 855 frente a 808 kcal; tacu tacu 800 frente a 793), y con loza no (940 y 890).
- Recetas estándar aprobadas por el dueño (12 de octubre), con las marcas tal como estaban. Pidió las dos tazas: cada receta es dos recetas del catálogo, acero (preseleccionada, la que sale en la búsqueda) y loza, y el detalle ofrece «Taza de la receta» (F6-12).
- Seis recetas más del CENAN, aprobadas por el dueño (12 de octubre) para llegar a diez. De los 594 platos principales de los 24 recetarios, 44 se convierten completos; se revisaron 14 contra el PDF y se descartaron 4 porque la preparación usa un ingrediente que la lista no trae (res a la jardinera sin papa, tallarín con carne de res sin ají colorado, hígado de pollo a la olla sin cebolla y pota a la italiana sin ají amarillo). Entran chanfainita (Arequipa 2024, p. 26; enlazada con SS62), arroz a la jardinera con pejerrey (Áncash 2023, p. 40), picante de pota (Junín 2024, p. 62), saltado de jurel (Lambayeque 2024, p. 20), tallarín con corazón de pollo y camote (Ica 2024, p. 22; sin arroz, una sola variante) y saltado de hígado de pollo con frijol guisado (Piura 2024, p. 48). Suplentes que también se convierten: pescado saltado con frijol (Cajamarca, p. 62), arveja seca con pollo guisado (Lambayeque, p. 40), lenteja con chicharrón de pota (La Libertad, p. 30) y guiso de haba con carne (Ayacucho, p. 48; la receta no dice si el haba es partida).
- USDA (12 de octubre, tarde): `fdc.nal.usda.gov` respondió y SR Legacy (abril de 2018) está en `raw/usda/`. La descarga real llama a los azúcares «Sugars, Total» (id 2000), no «Sugars, total including NLEA»: corregido en `usda.py` y su prueba. Se revisaron los 1 125 alimentos de las TPCA (a ninguno le traen azúcares ni grasa saturada; a 516 les falta la fibra): seis subagentes propusieron el `fdc_id` por grupos y Claude revisó cada propuesta con los macros de las dos tablas. Propuestos 289 alimentos en `curated/usda_map.csv` (sat_fat_g en 276, sugars_g en 208, fiber_g en 56), pendientes de aprobación del dueño; el motivo de cada sí y cada no está en `curated/usda_review.csv`. Prueba en seco: los 289 se aplican sin error.
- `catalog.db` regenerado otra vez el 12 de octubre (versión 841d5a09355e): 1 125 alimentos, 567 platos del grupo S, 19 recetas estándar (10 platos), 970 porciones y 163 factores; la muestra de control coincide en sus 1 125 filas.
