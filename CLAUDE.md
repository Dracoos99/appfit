# App de calorías y macros para Perú

App Android para calcular objetivos de calorías y macronutrientes y registrar comidas, con un catálogo de alimentos, productos y platos peruanos. Es un proyecto personal de aprendizaje: el dueño conoce TypeScript y Python y está aprendiendo React Native. Por eso, cuando propongas una decisión que no sea evidente, explícala.

Responde en español. Código, nombres de tablas y commits en inglés. Textos de la interfaz en español de Perú, siempre en los archivos de traducción. Números con el formato de Perú (`es-PE`): "79.5 kg", "1,234.5 kcal".

## Documentos del proyecto

Lee el que corresponda a la tarea antes de planificar. No los cargues todos en cada sesión.

- `docs/01-decisiones.md`: stack, arquitectura y decisiones del arranque.
- `docs/02-datos-alimentos.md`: fuentes, licencias, modelo de datos y pipeline.
- `docs/03-motor-calculo.md`: fórmulas, límites de seguridad y casos de prueba.
- `docs/04-fases.md`: alcance y criterios de aceptación de cada fase.
- `docs/05-estilos.md`: sistema de diseño de la interfaz y su adaptación a Android. Léelo en toda tarea de interfaz.

Si una tarea contradice estos documentos, detente y pregunta antes de seguir. Si una decisión cambia, actualiza el documento en el mismo commit.

## Stack

- Expo SDK 57 fijo (React Native 0.86, React 19.2), TypeScript estricto, `expo-router` con las pantallas en `src/app/`.
- `expo-sqlite` con FTS5. Drizzle ORM 0.45.x para `user.db`. SQL directo para las consultas FTS.
- Estilos con `StyleSheet` de React Native y tokens tipados que salen de `docs/estilos/tokens.json`. Sin librerías de estilos.
- Zustand para estado de interfaz, `react-hook-form` con `zod` para formularios.
- Jest 29 con `jest-expo` y React Native Testing Library 14, cuya API es asíncrona (`await render()`).
- Pipeline de datos en Python con `uv` dentro de `data-pipeline/`.

Instala los paquetes de Expo con `npx expo install <paquete>` para obtener la versión compatible con el SDK. No instales versiones `@next`, `@rc` ni `@beta`, aunque lo indique la documentación de una librería. Antes de usar una API de Expo que no hayas usado en este repositorio, consulta su documentación actual, porque cambia entre versiones. La del SDK 57 está en https://docs.expo.dev/versions/v57.0.0/.

TypeScript 6 no carga los paquetes `@types` globales por defecto: `tsconfig.json` los lista en `types` (hoy solo `jest`).

## Comandos

Detalle, compilaciones y solución de problemas en `docs/desarrollo.md`.

```
npm test                 # pruebas unitarias (Jest)
npm run lint             # ESLint con Prettier
npx tsc --noEmit         # tipos
npm run format           # aplica Prettier
npm run theme            # regenera src/theme/tokens.generated.ts desde docs/estilos/tokens.json
npx drizzle-kit generate --name <cambio>   # migración de user.db tras editar src/db/schema.ts
npm start                # Metro para la development build (APP_VARIANT=development)
uv run --directory data-pipeline pytest
uv run --directory data-pipeline python -m pipeline.build_catalog       # catalog.db, off.db y manifest.json → assets/db/
uv run --directory data-pipeline python -m pipeline.build_catalog --refresh       # descarga todo de nuevo (~6 min)
uv run --directory data-pipeline python -m pipeline.build_catalog --skip-golden   # solo mientras golden_tpca.csv esté incompleto
uv run --directory data-pipeline python -m pipeline.extract_tafera   # tablas I y II de TAFERA 2016 → curated/tafera_table*.csv
uv run --directory data-pipeline python -m pipeline.tafera_curate    # TAFERA → curated/servings.csv y cooking_factors.csv (con tafera_map.csv aprobado)
uv run --directory data-pipeline python -m pipeline.dish_measures    # recetas estándar: medidas caseras → curated/dishes.csv y dish_items.csv
npx cross-env APP_VARIANT=development npx expo export --platform android --no-bytecode   # comprueba el empaquetado; borra dist/ después
eas build -p android --profile development   # development build: gasta 1 de las 15 compilaciones del mes
eas build -p android --profile preview       # APK: gasta 1 de las 15 compilaciones del mes
```

`expo export` necesita `--no-bytecode` en este equipo: una directiva de Control de aplicaciones de Windows bloquea `hermesc.exe`. No afecta a `npm start` ni a EAS.

`eas.json` fija `"node"` en la versión local (24.11.1, npm 11). EAS valida el lockfile con `npm ci`, y el npm 10 de su imagen lo rechaza. Si cambia la versión de Node local, actualízala ahí.

## Estructura

```
src/                 # alias @/ → src/
  app/               # pantallas (expo-router)
  calc/              # motor de cálculo: funciones puras, sin React ni SQLite
  db/                # esquema Drizzle, migraciones, acceso a catalog.db, off.db y user.db
  features/          # diary, foods, profile, progress, recipes, scanner
  components/        # componentes compartidos
  theme/             # tokens tipados de los dos temas y useTheme()
  i18n/              # textos
assets/db/           # catalog.db y off.db, copiados aquí por el pipeline y versionados en git
data-pipeline/       # Python: descarga, normalización y validación
docs/
```

## Reglas del dominio

Estas reglas existen porque un error aquí produce números incorrectos sin que nada falle a la vista.

- **Nunca inventes ni estimes valores nutricionales.** Cada cifra del catálogo viene de una fila de una fuente identificable. No rellenes huecos con conocimiento general ni con valores "típicos". La única forma de completar un dato es la que describe `docs/02-datos-alimentos.md`, y deja su origen anotado en `provenance`.
- Los valores nutricionales se guardan por 100 g o 100 ml. Las porciones van en su propia tabla con su peso en gramos.
- `NULL` significa "sin dato" y no se suma como cero. Un alimento muestra ese nutriente como "sin dato", y un total que incluye algún faltante se muestra como parcial.
- Las calorías de un alimento son las que declara su fuente. No se recalculan a partir de los macros.
- Cada registro del diario guarda una copia de los valores nutricionales usados, para que el historial no cambie si se corrige el catálogo.
- `catalog.db` y `off.db` son de solo lectura en la app. Solo el pipeline los modifica.
- Los datos de Open Food Facts no se mezclan con las tablas de `catalog.db`, por la cláusula de compartir igual de su licencia. Las únicas copias permitidas en `user.db` son la del registro del diario y la caché `off_cache`.
- La identidad estable de un alimento es `source` + `source_id`. No guardes el `id` numérico del catálogo en `user.db`, porque cambia al regenerarlo.
- Todas las tablas de `user.db` llevan `id` UUID, `created_at`, `updated_at` y `deleted_at`, porque más adelante se sincronizarán. Los borrados son lógicos.
- Unidades internas: g, ml, kcal, kg y cm. Se calcula con decimales y se redondea solo al mostrar.
- El día de un registro (diario, peso, agua) es una fecha local en texto (`2026-10-11`). `created_at`, `updated_at` y `deleted_at` van en UTC. Nunca deduzcas el día a partir de una marca de tiempo en UTC.
- El motor de cálculo respeta los límites de seguridad de `docs/03-motor-calculo.md`. No los relajes sin que se pida de forma explícita.
- La app funciona sin conexión. No agregues llamadas de red ni analítica fuera de lo que indique la fase en curso.

## Forma de trabajo

- Una fase por sesión. Empieza en modo plan, lee el documento de la fase y propón el plan antes de editar.
- Cada cambio de lógica viene con sus pruebas. El motor de cálculo y el pipeline se desarrollan con las pruebas primero.
- Antes de dar algo por terminado, ejecuta las pruebas, el linter y la verificación de tipos, y muestra el resultado. Si algo no se pudo verificar, dilo.
- Para cambios de interfaz, indica cómo comprobarlos en el teléfono, paso a paso.
- Haz commits pequeños con mensajes descriptivos. Al cerrar una fase se crea la etiqueta `fase-N`.
- No hagas push ni compilaciones de EAS sin que se pida, porque el plan gratuito tiene 15 compilaciones al mes.
- Haz solo lo que pide la fase. Anota las ideas de mejora en la sección "Ideas sin fase asignada" de `docs/04-fases.md` en lugar de implementarlas.
- No agregues dependencias sin proponerlas antes y explicar por qué.
- Se desarrolla en una computadora con Windows. Usa comandos y rutas que funcionen ahí.
