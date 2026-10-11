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
| Ajustes | Recordatorios, respaldo y restauración, comidas del día, "Acerca de" con las atribuciones |

## Fase 0 · Cimientos

**Objetivo**: un proyecto que compila, se instala en el teléfono y prueba la pieza técnica de mayor riesgo.

Alcance:

- Proyecto Expo con TypeScript, `expo-router`, ESLint, Prettier y Jest, creado dentro de la carpeta que ya contiene el kit, sin borrar sus archivos.
- Perfiles de EAS `development` (development build) y `preview` (APK).
- Development build instalada en el teléfono o en el emulador.
- Prueba técnica de búsqueda: una base SQLite precargada con 20 nombres de alimentos de ejemplo, sin valores nutricionales, incluida en los assets y con índice FTS5.
- Estructura de carpetas, configuración de Claude Code (`.claude/settings.json`), `docs/desarrollo.md` con los comandos y Git.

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
- La pantalla de búsqueda de la fase 0 lee el catálogo real.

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
- `user.db` con migraciones: `profile`, `goals` y `settings`.
- Onboarding y pantalla de perfil y objetivos, con los tres modos de macros.
- Avisos de seguridad y texto de descargo.

Criterios de aceptación:

- Los nueve casos de prueba del documento pasan dentro de la tolerancia.
- Cuando un límite de seguridad modifica el objetivo, la pantalla lo explica y muestra el ritmo real.
- Cambiar el objetivo guarda un registro nuevo en el historial sin borrar el anterior.

Esta fase no depende de la fase 1 y puede hacerse antes o en paralelo.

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

Criterios de aceptación:

- Registrar un alimento buscado toma como máximo cuatro toques desde la pantalla Hoy, sin contar la escritura.
- Los totales coinciden con la suma manual de un día de prueba de diez registros.
- Un alimento sin dato de un nutriente lo muestra como "sin dato", y el total del día para ese nutriente se muestra como parcial, nunca como si el dato fuera cero.
- Corregir un valor en el catálogo no altera los registros ya guardados.
- Las preparaciones del grupo S muestran su etiqueta "Estimado de menú" y su rango de energía.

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

## Fase 5 · Seguimiento

**Objetivo**: ver el progreso y no perder los datos.

Alcance:

- Registro de peso con la tendencia suavizada de la sección 9 de `03-motor-calculo.md` y su gráfico.
- Gráficos semanales de calorías y macros.
- Adherencia: porcentaje de días marcados como completos cuya energía quedó dentro del ±10 % del objetivo.
- Registro de agua.
- Recordatorios locales para registrar comidas y pesarse.
- Respaldo a un archivo JSON con número de versión del esquema, y restauración desde un archivo elegido con `expo-document-picker`.
- Exportación a CSV del diario, con una fila por registro.
- Sugerencia de recalcular el objetivo cuando el peso cambia más de un 2 % desde el último cálculo.

Criterios de aceptación:

- El ejemplo de tendencia del documento se reproduce.
- Un respaldo restaurado en una instalación limpia recupera todas las tablas.
- Los recordatorios llegan en Android 13 o superior después de conceder el permiso.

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
- Las primeras 10 recetas estándar de platos peruanos, con la receta visible y su fuente. La lista crece después hasta 30 o 50.
- Porciones personales guardadas, por ejemplo "mi plato de almuerzo".

Criterios de aceptación:

- Una receta calculada coincide con el cálculo manual de sus ingredientes.
- Cada receta estándar y cada factor tienen fuente, y el pipeline falla si falta.
- Un plato con receta estándar aparece antes que su estimado de menú en la búsqueda.
- Cada valor completado desde USDA aparece en `provenance`.

## Fases 7 a 10

Los criterios de aceptación de estas fases se definen al llegar a cada una.

### Fase 7 · Gasto adaptativo

El algoritmo de la sección 10 de `03-motor-calculo.md`, con una pantalla que explica el cálculo y propone el ajuste. Punto de partida para las pruebas: con datos sintéticos se reproduce el ejemplo de 2 630 kcal, y con menos datos de los requeridos la app no propone ningún cambio.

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

Las ideas nuevas que surjan durante el desarrollo se anotan aquí.

## Fuentes

- [Health Connect: tipos de datos](https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types)
- [Google Play: política de Health Connect](https://support.google.com/googleplay/android-developer/answer/12991134)
- [Precios de la API de Claude](https://platform.claude.com/docs/en/about-claude/pricing)
- [expo-notifications](https://docs.expo.dev/versions/latest/sdk/notifications/)
