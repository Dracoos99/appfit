# 04 · Funcionalidades y plan por fases

Cada fase termina en algo que se puede probar en el teléfono o ejecutar en la terminal. Una fase se da por cerrada cuando cumple sus criterios de aceptación, las pruebas pasan y el trabajo queda en un commit con la etiqueta `fase-N`.

## Mapa de versiones

| Hito | Fases | Etapa de `01-decisiones.md` | Resultado |
|---|---|---|---|
| Primera versión usable | 0 a 3 | 1 | Objetivos calculados y registro de comidas con alimentos peruanos |
| Versión 1.0 | 4 a 6 | 1 y 2 | Escáner, seguimiento, respaldo y recetas. Desde la fase 5 se puede compartir el APK |
| Versión 2 | 7 a 8 | 3 | Gasto adaptativo, cuentas y sincronización |
| Versión 3 | 9 a 10 | 3 | IA, Health Connect, widgets y publicación |

## Pantallas de la versión 1.0

| Pantalla | Contenido |
|---|---|
| Onboarding | Datos personales, nivel de actividad, objetivo y ritmo, con el resultado explicado |
| Hoy | Calorías consumidas y restantes, macros, comidas del día y acceso rápido para registrar |
| Buscar alimento | Búsqueda, recientes, frecuentes, favoritos, escáner e ingreso rápido |
| Detalle de alimento | Porción o gramos, valores nutricionales, fuente y etiqueta de confianza |
| Progreso | Peso con tendencia, calorías y macros por semana, adherencia |
| Recetas | Recetas propias y recetas estándar |
| Perfil y objetivos | Datos, objetivo actual, macros y su historial |
| Ajustes | Recordatorios, respaldo y restauración, comidas del día, apariencia (automática, clara u oscura), "Acerca de" con las atribuciones |

## Fase 0 · Cimientos

**Objetivo**: un proyecto que compila, se instala en el teléfono y prueba la pieza técnica de mayor riesgo.

Alcance:

- Proyecto Expo con TypeScript, `expo-router`, ESLint, Prettier y Jest, creado dentro de la carpeta que ya contiene el kit, sin borrar sus archivos.
- Perfiles de EAS `development` (development build) y `preview` (APK).
- Development build instalada en el teléfono o en el emulador.
- Prueba técnica de búsqueda: una base SQLite precargada con 20 nombres de alimentos de ejemplo, sin valores nutricionales, incluida en los assets y con índice FTS5.
- Configuración de Claude Code (`.claude/settings.json`), `.gitattributes`, `.gitignore` y `docs/desarrollo.md` con los comandos. La estructura de carpetas y el repositorio Git ya existen desde el arranque.
- Dos variantes en `app.config.ts`: la development build con el identificador `com.jeijei.appfit.dev` y el APK con `com.jeijei.appfit`, nombre visible "AppFit" y slug `appfit`.
- Textos de la pantalla de prueba en `src/i18n/`. Al instalar i18next se decide cómo resolver la falta de `Intl.PluralRules` en Hermes (ver `01-decisiones.md`).

Cómo crear el proyecto en esta carpeta, según lo verificado en el arranque:

- `create-expo-app` se niega a crear el proyecto en una carpeta que ya tiene archivos, y además no acepta nombres de carpeta con espacios. El proyecto se generó en una carpeta hermana con `npx create-expo-app@latest fit-tmp --template default@sdk-57 --no-install --no-agents-md` y se fusionó a mano con esta. Hay que fijar `@sdk-57`, porque en cuanto salga el SDK 58 la herramienta lo elegiría por defecto.
- No se copia `scripts/reset-project.js`: mueve o borra `src/` y eliminaría la estructura del proyecto.
- La plantilla trae pantallas y componentes de ejemplo (`src/app/explore.tsx`, `src/components/`, `src/constants/theme.ts`, `src/hooks/`) y dependencias que la app no usa. Se quitaron del `package.json` `@expo/ui`, `expo-glass-effect`, `expo-symbols`, `expo-device`, `expo-image`, `expo-web-browser` y `react-native-web`. Las tres primeras son dependencias del propio `expo-router`, así que siguen en la compilación nativa: quitarlas solo evita usarlas por error. `react-dom` se conserva (ver F0-6 en `01-decisiones.md`).
- `create-expo-app` ya no genera `CLAUDE.md`, y con `--no-agents-md` tampoco genera `AGENTS.md` (que duplicaría `CLAUDE.md`) ni `.claude/settings.json`. Ese archivo se escribió a mano con la configuración de la sección "Configuración sugerida" de `PROMPTS.md` y el plugin de Expo.
- Jest se fija en `^29.7.0` y React Native Testing Library 14 con `test-renderer@~1.2.0`.

Criterios de aceptación:

- La development build se instala y abre en un teléfono Android real.
- En el teléfono, buscar "aji" devuelve "ají" y buscar "platano" devuelve "plátano".
- `npm test`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.

## Fase 1 · Datos

**Objetivo**: `catalog.db` y `off.db` generados por un pipeline reproducible y verificado, y la app usándolos.

Alcance, según `02-datos-alimentos.md`:

- Descarga y normalización de las TPCA (alimentos y preparaciones), con consolidación de estratos.
- Subconjunto peruano de Open Food Facts.
- Archivos curados iniciales: `aliases.csv` con los alias del documento y la plantilla vacía de `servings.csv`.
- Reporte de calidad.
- La pantalla de búsqueda de la fase 0 lee el catálogo real. Se eliminan `assets/db/search-demo.db`, `data-pipeline/src/pipeline/build_search_demo.py` y su prueba, y el `forceOverwrite` permanente de `src/app/_layout.tsx`.
- La copia de `catalog.db` y `off.db` desde los assets, con la comparación de versiones y la solo lectura que describe la sección 8 de `02-datos-alimentos.md`.

Notas de la implementación: la fuente es la web de las TPCA, con el PDF como referencia (F1-1 a F1-7 en `01-decisiones.md`). No hace falta una compilación de EAS, porque no hay módulos nativos nuevos. Mientras `tests/golden_tpca.csv` esté vacío, el pipeline solo copia a `assets/db/` con `--skip-golden`; la fase no se cierra sin la muestra.

**Estado**: cerrada el 11 de octubre de 2026, etiqueta `fase-1`. La muestra de control tiene los 1 125 alimentos, sacados del PDF, y coincide en todos con lo leído de la web (decisión F1-8). La búsqueda en el teléfono la confirmó el dueño, con y sin conexión.

Criterios de aceptación:

- Los conteos coinciden con la fuente: 1 125 alimentos y 1 103 filas de preparaciones antes de consolidar.
- La muestra de control de 30 alimentos, copiada a mano desde el PDF, se reproduce con exactitud.
- El reporte lista los nulos por nutriente, los alimentos con incoherencia energética mayor al 15 % y el número de preparaciones tras consolidar.
- Queda respondida la pregunta pendiente sobre qué platos trae el grupo S.
- Un comando único regenera todo desde cero y copia los archivos a `assets/db/`.
- En el teléfono, una búsqueda sobre el catálogo real responde sin retraso perceptible. El tiempo de cada consulta se registra en el log de desarrollo y queda por debajo de 100 ms.

## Fase 2 · Perfil y objetivos

**Objetivo**: el motor de cálculo y las pantallas que lo usan.

Alcance, según las secciones 1 a 8 de `03-motor-calculo.md`:

- Módulo de cálculo puro con pruebas.
- `user.db` con migraciones: `profile`, `goals` (con la copia de los datos usados en cada cálculo), `weight_log` y `settings`. El peso del onboarding es el primer registro de `weight_log`.
- Onboarding y pantalla de perfil y objetivos, con los tres modos de macros. El formulario rechaza menores de 18 años y acepta coma o punto como separador decimal.
- Avisos de seguridad y texto de descargo.
- Las primeras pantallas con el estilo de `05-estilos.md`, en tema claro y oscuro. La preferencia de apariencia (automática, clara u oscura) se guarda en `settings`.
- Los íconos propios que necesiten estas pantallas.

Criterios de aceptación:

- Los nueve casos de prueba del documento pasan dentro de la tolerancia.
- Cuando un límite de seguridad modifica el objetivo, la pantalla lo explica y muestra el ritmo real.
- Cambiar el objetivo guarda un registro nuevo en el historial sin borrar el anterior.
- En el teléfono, las cifras se ven con el formato de Perú, por ejemplo "1,234.5". Se comprueba a mano, porque Jest usa el ICU de Node y no el de Android.

Esta fase no depende de la fase 1 y puede hacerse antes o en paralelo.

Notas de la implementación (11 de octubre de 2026): decisiones F2-1 a F2-8 en `01-decisiones.md`. Se agregaron dos módulos nativos, `react-native-svg` y `expo-crypto`, así que hace falta una nueva development build antes de probar en el teléfono.

**Estado**: cerrada el 11 de octubre de 2026, etiqueta `fase-2`. Con una nueva development build, el dueño confirmó en el teléfono los casos A, D, F e I, el formato de los números y los temas claro, oscuro y automático.

## Fase 3 · Diario

**Objetivo**: que registrar las comidas de un día sea rápido.

Alcance:

- Pantalla Hoy con totales y navegación entre días.
- Búsqueda en el catálogo según la sección 9 de `02-datos-alimentos.md`.
- Detalle de alimento con porciones y gramos.
- Favoritos, alimentos propios e ingreso rápido de calorías y macros.
- Copiar una comida o un día completo.
- Marca de "día completo".
- Editar y eliminar registros.
- Tablas nuevas en `user.db`: `diary_entries`, `day_status`, `custom_foods` y `favorites`.

Decisiones que se toman al planificar esta fase:

- Cómo se registran los alimentos y productos por 100 ml, si el diario y las porciones solo guardan gramos.
- Cómo se guarda un ingreso rápido, que no tiene alimento ni gramos, en una tabla que copia los valores por 100 g.

Criterios de aceptación:

- Registrar un alimento buscado toma como máximo cuatro toques desde la pantalla Hoy, sin contar la escritura.
- Los totales coinciden con la suma manual de un día de prueba de diez registros.
- Un alimento sin dato de un nutriente lo muestra como "sin dato", y el total del día para ese nutriente se muestra como parcial, nunca como si el dato fuera cero.
- Corregir un valor en el catálogo no altera los registros ya guardados.
- Las preparaciones del grupo S muestran su etiqueta "Estimado de menú" y su rango de energía.

Notas de la implementación (11 de octubre de 2026): decisiones F3-1 a F3-14 en `01-decisiones.md`. Las dos preguntas de la fase se respondieron con la columna `basis` (F3-1). Se adelantó la búsqueda por nombre en `off.db`, con la atribución de la ODbL (F3-3). No hay módulos nativos nuevos: la development build de la fase 2 sirve. Las porciones del detalle aparecen cuando `food_servings` tenga filas; hoy está vacía (F3-14).

Cómo se cubren los criterios:

- Cuatro toques: Hoy → "Agregar" en la comida → resultado → "Agregar a Almuerzo" son tres; cambiar la cantidad con un atajo suma el cuarto. Se comprueba en el teléfono.
- Totales de diez registros: prueba de `src/features/diary/nutrition.test.ts`, con un registro en ml, un ingreso rápido y nutrientes en `NULL`. En el teléfono se suma a mano un día de prueba.
- "Sin dato" y parcial: pruebas de `day-summary.test.tsx` y `food-parts.test.tsx`.
- Corregir el catálogo: `src/features/diary/catalog-correction.test.ts` cambia la fila de una copia real de `catalog.db` y el registro guardado no cambia.
- Grupo S: `food-parts.test.tsx` y `food-row.test.tsx` comprueban la etiqueta y el rango.

**Estado**: cerrada el 11 de octubre de 2026, etiqueta `fase-3`, por decisión del dueño sin las pruebas en el teléfono. Se harán junto con las de las fases 4 y 5, con los pasos de `desarrollo.md`. Las pruebas automáticas, el linter, los tipos, `expo export` y `expo-doctor` pasaron.

## Fase 4 · Código de barras y productos

**Objetivo**: registrar productos envasados peruanos.

Alcance:

- Escáner con `expo-camera`.
- Búsqueda de un código en este orden: productos propios (`custom_foods`), productos del catálogo (`foods.barcode`), `off.db`, caché local (`off_cache`) y, solo con conexión, la API de Open Food Facts respetando sus límites.
- Formulario "crear producto desde la etiqueta", por 100 g o por porción, con campos opcionales.
- Opción de enlazar el producto a un alimento genérico cuando el envase no trae información.
- Octógonos calculados cuando hay datos, según `02-datos-alimentos.md`.
- Atribuciones de todas las fuentes en "Acerca de".

Criterios de aceptación:

- Con diez productos de la despensa, cada uno se encuentra o se puede crear desde su etiqueta.
- Sin conexión, el escáner sigue funcionando con los datos locales.
- Un producto creado se encuentra después por código y por nombre.
- Las pruebas de octógonos pasan para valores justo por debajo, en el umbral y por encima.

Notas de la implementación (12 de octubre de 2026): decisiones F4-1 a F4-11 en `01-decisiones.md`. `off.db` pasó a `schema_version` 2 con la regla de bebidas y `needs_preparation`. La migración `0002_products` agregó `off_cache` y las columnas de etiqueta de `custom_foods`. Hace falta una development build nueva por `expo-camera`; se compilará una sola, al terminar la fase 5.

Cómo se cubren los criterios:

- Diez productos de la despensa: cada código se busca en propios, catálogo, `off.db`, `off_cache` y la API (`src/features/scanner/lookup.test.ts` y `lookup-sources.test.ts`), y sin resultado la pantalla ofrece "Crear producto desde la etiqueta" con el código ya escrito. Se comprueba en el teléfono.
- Sin conexión: `lookup-sources.test.ts` encuentra un producto de `off.db` con la API caída, y un código desconocido devuelve "sin conexión" sin bloquear.
- Un producto creado se encuentra por código (`findCustomFoodByBarcode`, en `diary-repository.test.ts` y `lookup-sources.test.ts`) y por nombre (bloque "Tus alimentos" de la búsqueda).
- Octógonos: `src/features/foods/octagons.test.ts` prueba justo por debajo, en el umbral y por encima, para sólidos y bebidas, y `octagon-panel.test.tsx` lo que se muestra.

**Estado**: cerrada el 12 de octubre de 2026, etiqueta `fase-4`, por decisión del dueño sin las pruebas en el teléfono. Se harán junto con las de las fases 3 y 5, con los pasos de `desarrollo.md`. Las pruebas automáticas, el linter, los tipos y `expo export` pasaron. `expo-doctor` pasó 19 de 21 comprobaciones; las otras dos necesitan conexión a `exp.host` y a React Native Directory, que el entorno en la nube no tenía.

## Fase 5 · Seguimiento

**Objetivo**: ver el progreso y no perder los datos.

Alcance:

- Pantalla de registro de peso con la tendencia suavizada de la sección 9 de `03-motor-calculo.md` y su gráfico. La tabla `weight_log` existe desde la fase 2.
- Gráficos semanales de calorías y macros.
- Adherencia: porcentaje de días marcados como completos cuya energía quedó dentro del ±10 % del objetivo.
- Registro de agua.
- Recordatorios locales para registrar comidas y pesarse. Sin alarma exacta pueden llegar hasta una hora tarde, y la alarma exacta exige que la persona active "Alarmas y recordatorios" en los ajustes de Android. Se elige al planificar la fase.
- Respaldo a un archivo JSON con número de versión del esquema, y restauración desde un archivo elegido con `expo-document-picker`.
- Exportación a CSV del diario, con una fila por registro.
- Sugerencia de recalcular el objetivo cuando el peso cambia más de un 2 % desde el último cálculo.

Criterios de aceptación:

- El ejemplo de tendencia del documento se reproduce.
- Un respaldo restaurado en una instalación limpia recupera todas las tablas.
- Los recordatorios llegan en Android 13 o superior después de conceder el permiso.

Notas de la implementación (12 de octubre de 2026): decisiones F5-1 a F5-13 en `01-decisiones.md`. Recordatorios inexactos (F5-2). La migración `0003_tracking` agregó `water_log`; `settings.reminders` no necesitó migración. Paquetes nativos nuevos: `expo-notifications`, `@react-native-community/datetimepicker`, `expo-document-picker` y `expo-sharing`; con `expo-camera` de la fase 4, hace falta una development build nueva.

Cómo se cubren los criterios:

- El ejemplo de tendencia se reproduce en `src/features/progress/weight-trend.test.ts` (80.000 … 79.928, ±0.001).
- Respaldo restaurado: `src/db/backup.test.ts` llena todas las tablas, exporta, restaura sobre otra base con datos distintos y compara; falla si alguna tabla queda vacía. En el teléfono se prueba con una instalación limpia.
- Recordatorios en Android 13 o superior: se comprueba en el teléfono. `reminders.test.ts` y `reminders-native.test.ts` prueban el canal antes del permiso, la reprogramación y el disparador diario.
- Gráficos con una semana y un año: `chart-scale.test.ts` y `charts.test.tsx`. Adherencia según su definición: `adherence.test.ts`.

**Estado**: cerrada el 12 de octubre de 2026, etiqueta `fase-5`, por decisión del dueño sin las pruebas en el teléfono. Se harán junto con las de las fases 3 y 4, con la lista única de `desarrollo.md`, después de compilar la development build nueva. Las pruebas automáticas, el linter, los tipos y `expo export` pasaron. `expo-doctor` pasó 19 de 21 comprobaciones; las otras dos necesitan conexión a `exp.host` y a React Native Directory, que el entorno en la nube no tenía.

### Antes de compartir el APK con otras personas

- El respaldo y la restauración funcionan.
- El aviso de que la app da estimaciones y no consejo médico está visible.
- Las atribuciones están en "Acerca de".
- Se escribió al INS/CENAN para confirmar la reutilización de los datos.
- El subconjunto derivado de Open Food Facts está publicado, por ejemplo en un repositorio público con el script que lo genera.

## Fase 6 · Recetas, porciones y completado de datos

**Objetivo**: valores confiables para lo que más se come.

Alcance:

- Recetas propias con ingredientes, gramos en crudo, peso final cocido y número de porciones. Los valores por 100 g se calculan sobre el peso final cocido.
- Extracción de TAFERA: porciones en medidas caseras (tabla I) y factores de cocido a crudo (tabla II) hacia `curated/`.
- Uso de los factores: registrar un alimento pesado ya cocido y estimar el peso final de una receta cuando no se conoce.
- Completado de azúcares, grasa saturada y fibra desde USDA con `usda_map.csv`.
- Las primeras 10 recetas estándar de platos peruanos, con la receta visible y su fuente. La lista crece después hasta 30 o 50. Candidatos naturales: los que el grupo S no trae tal cual (ají de gallina, tallarines verdes y tacu tacu solos, ver 02 §11).
- Porciones personales guardadas, por ejemplo "mi plato de almuerzo".

Criterios de aceptación:

- Una receta calculada coincide con el cálculo manual de sus ingredientes.
- Cada receta estándar y cada factor tienen fuente, y el pipeline falla si falta.
- Un plato con receta estándar aparece antes que su estimado de menú en la búsqueda.
- Cada valor completado desde USDA aparece en `provenance`.

Notas de la implementación (12 de octubre de 2026): recetas propias y porciones personales (F6-1 a F6-7); TAFERA extraída del PDF del repositorio del INS, con 951 porciones y 163 factores aprobados por el dueño; estimación del peso cocido (F6-11); recetas estándar del CENAN convertidas con TAFERA, con dos tazas (F6-12). De los diez platos de la lista inicial entran cuatro (lomo saltado, seco de res con frijol panamito, quinua guisada con tacu tacu y lenteja con pollo mechado): el arroz con pollo, el tallarín verde y el cebiche tienen ingredientes que TAFERA no permite convertir, y el ají de gallina, la causa limeña y la papa a la huancaína no están en los recetarios del CENAN. Para llegar a diez, el dueño aprobó seis platos del CENAN que sí se convierten: chanfainita (Arequipa), arroz a la jardinera con pejerrey (Áncash), picante de pota (Junín), saltado de jurel (Lambayeque), tallarín con corazón de pollo (Ica) y saltado de hígado de pollo con frijol guisado (Piura). Son 19 recetas en el catálogo: nueve platos con dos tazas y el tallarín, que no lleva arroz. USDA SR Legacy completa 289 alimentos de las TPCA (grasa saturada en 276, azúcares en 208 y fibra en 56), con el emparejamiento que el dueño aprobó alimento por alimento en `curated/usda_map.csv`; la decisión sobre cada uno de los 1 125 está en `usda_review.csv`. Un valor de USDA nunca supera su total en las TPCA (F6-10).

Cómo se cubren los criterios: `recipe-calc.test.ts` y `test_standard_recipes.py` comparan con el cálculo manual; `test_curated.py`, `test_tafera_curate.py` y `test_dish_measures.py` fallan sin fuente; `catalog-repository.test.ts` y `test_catalog_db.py` ponen la receta antes de su estimado; `test_usda.py` y `test_assets.py` comprueban que cada valor de USDA queda en `provenance.completed` con su `fdc_id`, solo en los alimentos del mapa.

**Estado**: cerrada el 12 de octubre de 2026, etiqueta `fase-6` (creada en la nube; el dueño la sube desde su PC), sin las pruebas en el teléfono, como las fases 3 a 5. Se harán con los pasos de las fases 6 y 7 en `desarrollo.md` (todos menos el 8 y el 9). Las pruebas automáticas, el linter y los tipos pasaron; `catalog.db` 4588c2188c0a coincide con la muestra de control en sus 1 125 filas.

## Fases 7 a 10

Los criterios de aceptación de estas fases se definen al llegar a cada una.

### Fase 7 · Gasto adaptativo

El algoritmo de la sección 10 de `03-motor-calculo.md`, con una pantalla que explica el cálculo y propone el ajuste.

Criterios de aceptación (acordados con el dueño el 12 de octubre de 2026, con los parámetros de 03 §10 tal cual):

- Con datos sintéticos se reproduce el ejemplo de 2 630 kcal.
- Con menos datos de los requeridos la app no propone ningún cambio y dice qué falta: menos de 21 días transcurridos, menos del 80 % de días completos o menos de 2 pesajes por semana.
- El gasto nuevo es `0.7 × anterior + 0.3 × observado`, y su cambio no supera el 10 % del anterior.
- La app propone el objetivo nuevo con el cálculo explicado; nunca lo cambia sin que la persona lo acepte. Rechazarlo no vuelve a proponerlo durante una semana.
- El objetivo nuevo conserva el tipo, el ritmo y el modo de macros, y pasa por los mismos límites de seguridad de 03 §6.

Notas de la implementación (12 de octubre de 2026): decisiones F7-1 a F7-5 en `01-decisiones.md`. Migración `0005_adaptive` (`goals.tdee_source`). Progreso tiene la sección "Ajuste con tus datos", que lleva a `/adaptive`: el cálculo paso a paso, lo que falta cuando no hay datos suficientes y la propuesta con "Aceptar el nuevo objetivo" o "Mantener mi objetivo".

Cómo se cubren los criterios: `src/calc/adaptive.test.ts` reproduce las 2 630 kcal a través de la ventana, prueba el suavizado, el tope y cada falta de datos; `goal.test.ts`, los límites de seguridad sobre el gasto observado; `adaptive-proposal.test.ts`, la propuesta, la espera de una semana y que no se proponga nada sin datos; `adaptive-parts.test.tsx`, lo que se muestra.

**Estado**: cerrada el 12 de octubre de 2026, etiqueta `fase-7` (creada en la nube; el dueño la sube desde su PC), por decisión del dueño sin las pruebas en el teléfono. Se harán con los pasos 8 y 9 de las fases 6 y 7 en `desarrollo.md`. Las pruebas automáticas, el linter y los tipos pasaron.

### Fase 8 · Cuentas y sincronización

Supabase con autenticación, sincronización de `user.db`, catálogo compartido con productos aportados por los usuarios y un proceso de revisión, política de privacidad y consentimiento. Antes de empezar hay que revisar las obligaciones de la Ley 29733 y definir cómo se moderan los aportes.

### Fase 9 · IA

Registro por texto libre y por foto, y lectura de la tabla nutricional de una etiqueta. Todo pasa por una función del servidor que guarda la clave y limita el uso por usuario.

Reglas de producto: la IA propone y el usuario confirma. Cada registro creado así queda marcado como estimado por IA, y las cantidades siempre se pueden editar.

Costo orientativo: una foto reducida a unos 1 000 píxeles ronda los 1 500 tokens de entrada y 400 de salida. Con los precios publicados el 11 de octubre de 2026 para los modelos pequeños de Claude, eso da 0.00035 dólares por foto con Haiku 5.5 (0.10 y 0.50 dólares por millón de tokens de entrada y salida) y 0.0035 dólares con Haiku 4.5 (1 y 5 dólares). Los precios cambian y hay que revisarlos al llegar a esta fase.

### Fase 10 · Integraciones y publicación

Health Connect (peso, nutrición, hidratación y calorías activas), widget de calorías restantes, publicación en Google Play y evaluación de iOS. Health Connect exige declarar en Play Console cada tipo de dato con su justificación, además de una política de privacidad, y la revisión tarda varios días.

## Ideas sin fase asignada

Ayuno intermitente, plan de comidas con lista de compras, importar recetas desde una URL, fotos de progreso y medidas corporales, micronutrientes, rachas, modo familiar y precios de productos por supermercado.

Agrupar o plegar las porciones de un alimento cuando son muchas: con TAFERA, «Pollo, carne pulpa» trae 37 (una por pieza y tamaño) y el detalle las muestra todas como botones.

- Editar las comidas del día (decisión A6) desde la pantalla Ajustes, que aún no tiene fase. En la fase 3 son cuatro fijas (F3-6).
- Copiar una comida a otra comida distinta (el almuerzo de ayer como cena de hoy). En la fase 3 se copia a la misma comida (F3-13).
- Probar la `TabBar` con vidrio en Android; en la fase 3 se usa la versión sólida (F3-4).
- Editar y borrar los alimentos y productos propios. En la fase 4 solo se crean; un código mal escrito no se puede corregir.
- Ícono propio para las notificaciones de Android. En la fase 5 usan el de la app.
- Restaurar un respaldo desde el onboarding. En la fase 5, en una instalación limpia hay que completar el onboarding para llegar a Ajustes; la restauración reemplaza esos datos.
- Tocar un punto o una barra de los gráficos para ver su valor (la guía lo pide en la web).

Las ideas nuevas que surjan durante el desarrollo se anotan aquí.

## Fuentes

- [Health Connect: tipos de datos](https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types)
- [Google Play: política de Health Connect](https://support.google.com/googleplay/android-developer/answer/12991134)
- [Precios de la API de Claude](https://platform.claude.com/docs/en/about-claude/pricing)
- [expo-notifications](https://docs.expo.dev/versions/latest/sdk/notifications/)
