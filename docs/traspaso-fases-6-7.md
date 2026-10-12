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
- Siguiente: maquinaria del pipeline para la parte 2 y 3 (cargas y validaciones de `curated/`, cálculo de recetas estándar, completado con USDA, orden en la búsqueda), probada con datos de prueba. Después, la extracción real cuando haya red.
- Red: hasta ahora el entorno sigue rechazando `www.ins.gob.pe`, `repositorio.ins.gob.pe` y `fdc.nal.usda.gov` (403 del proxy). Comprobar con `curl -sS -o /dev/null -w '%{http_code}' https://fdc.nal.usda.gov` antes de la parte 2.
