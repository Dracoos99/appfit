# Traspaso de las fases 4 y 5

Este archivo existe para continuar el trabajo en una sesión de Claude Code en la nube, que no ve la conversación ni la memoria local de la sesión anterior. Contiene el plan aprobado por el dueño, el avance y el contexto que no está en otros documentos. **Se borra al cerrar la fase 5.**

## Avance al 11 de octubre de 2026

- Fases 0 a 3 cerradas con etiqueta. La fase 3 se cerró sin las pruebas en el teléfono, por decisión del dueño.
- Fase 4: paso 1 hecho (pipeline de bebidas, `off.db` v2, `needsPreparation` en `FoodDetail`). Paso 3 empezado: `src/features/scanner/barcode.ts` y `rate-limit.ts`.
- Siguiente: paso 2 (instalar `expo-camera`) y el resto del paso 3.
- Las decisiones F4-1 a F4-4 y F5-1 a F5-3 ya están en `docs/01-decisiones.md`; la regla de bebidas y los octógonos verificados, en `docs/02-datos-alimentos.md` §4.

## Contexto que no está en el repo

- **Pruebas en el teléfono**: el dueño las hace al final, juntas, para las fases 3, 4 y 5. No te detengas a pedirlas entre fases. Al terminar la fase 5, deja en `docs/desarrollo.md` una sola lista con los pasos de las tres fases. La fase 3 ya tiene la suya ("Pruebas de la fase 3 en el teléfono").
- **Development build**: los paquetes nativos de las fases 4 y 5 exigen una nueva. No la lances: gasta una de las 15 compilaciones del mes. Recuérdasela al dueño al final.
- **Cierre de cada fase**: al terminar la fase 4, y luego la 5, se actualizan los documentos y se crea la etiqueta (`git tag -a fase-4 -m "Phase 4: …"`), anotando en `04-fases.md` que las pruebas en el teléfono quedaron pendientes por decisión del dueño, como en la fase 3.
- **Correo del dueño**: solo puede ir en el User-Agent de Open Food Facts (pipeline y app, decisión F4-2). No lo envíes a ningún otro servicio, ni en pruebas. En las pruebas automáticas usa un correo de ejemplo.
- **Push**: el dueño autorizó el push que preparó esta sesión. Para los siguientes, la regla de `CLAUDE.md` sigue vigente: pregunta antes.
- **Commits**: en inglés, pequeños, y terminan con la línea `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Entorno en la nube

- El proyecto se desarrolla en Windows; los comandos de `CLAUDE.md` y `desarrollo.md` están pensados para PowerShell. En la nube (Linux) usa sus equivalentes en Bash.
- **Node y npm**: el lockfile lo generó npm 11. La nube trae Node 22 con npm 10, cuyo `npm ci` lo rechaza (decisión F0-7). Antes de instalar: `npm install -g npm@11.6.2 && npm ci`.
- **Python**: `uv sync --directory data-pipeline`. El pipeline no necesita volver a descargar nada: `assets/db/` ya tiene el `off.db` regenerado y `raw/` no está en git. Si hiciera falta `--refresh`, el acceso a red debe incluir `huggingface.co`.
- **Rutas tipadas**: `.expo/types` no está en git. Si `tsc` rechaza una ruta nueva, regenera las declaraciones sin iniciar Metro:
  ```bash
  EXPO_ROUTER_APP_ROOT="$PWD/src/app" node -e "require(require.resolve('@expo/router-server/build/typed-routes', {paths:[require.resolve('@expo/cli/package.json',{paths:[require.resolve('expo/package.json')]})]})).regenerateDeclarations('.expo/types', {})"
  ```
- **`npx expo install`**: el proxy de la nube bloquea `expo.dev`. Usa `EXPO_OFFLINE=1 npx expo install <paquete>`, que toma la versión de `expo/bundledNativeModules.json`, la misma tabla del SDK.
- `expo export` en Linux no necesita `--no-bytecode`; la restricción es del equipo con Windows.
- No hay teléfono ni Metro: la verificación es `npm test`, `npm run lint`, `npx tsc --noEmit`, `uv run --directory data-pipeline pytest`, `npx expo export --platform android` y `npx expo-doctor`.

---

## Plan aprobado

## Contexto

La fase 3 se cerró (`fase-3`) con las pruebas en el teléfono pendientes. El dueño pidió hacer las fases 4 y 5 seguidas y dejar todas las pruebas en el teléfono (de las fases 3, 4 y 5) para el final. Las pruebas automáticas, el linter y los tipos se corren igual en cada paso, y la lógica se escribe con las pruebas primero.

- **Fase 4**: registrar productos envasados peruanos: escáner, búsqueda de un código, producto desde la etiqueta, enlace a un alimento genérico, octógonos y "Acerca de".
- **Fase 5**: ver el progreso y no perder los datos: peso con tendencia, gráficos semanales, adherencia, agua, recordatorios, respaldo y restauración, CSV y sugerencia de recalcular.

Referencias: criterios en `docs/04-fases.md`; pedidos en `PROMPTS.md`, fases 4 y 5.

**Decidido con el dueño (11 de octubre de 2026)**

- **Paquetes**, todos con `npx expo install`: `expo-camera`, `expo-notifications`, `expo-document-picker`, `expo-sharing`, `expo-file-system` (ya viene con `expo`; solo se declara) y `@react-native-community/datetimepicker`.
  - Hace falta una sola development build nueva, al final. No se lanza sin pedirlo.
- **Gráficos**: SVG propio con `react-native-svg`, como pide la guía (Chart). Sin `victory-native`.
- **Bebidas de Open Food Facts**: se identifican por sus categorías. Si no se sabe si los valores son por 100 g o por 100 ml, el octógono no se calcula y se dice por qué.
- **User-Agent de la app**: `AppFit/<versión> (jose.montoya.delpozo@gmail.com)`, en una sola constante.
- **Recordatorios**: inexactos, sin permisos extra. Pueden llegar hasta una hora tarde, nunca antes, y sobreviven al reinicio.

**Comprobado en la investigación**

- **Octógonos**: los umbrales de `02` §4 siguen vigentes (DS 017-2017-SA, Art. 4, desde el 17 de septiembre de 2021), con el criterio "mayor o igual a".
  - El proyecto de 2022 de pasar a valores por 100 kcal (RM 526-2022/MINSA) no se aprobó.
  - Lo que se compara es el azúcar total.
  - La guía INACAL GP 110:2022 clasifica como bebida todo producto cuyo contenido neto se declara en volumen. Un producto que hay que preparar se evalúa ya preparado.
- **API de Open Food Facts**:
  - Se fija `/api/v3`: la v3.5 cambia `nutriments` por un formato aún en desarrollo.
  - Los valores `_100g` significan "por 100 ml" en los líquidos.
  - Un producto que no existe devuelve 404 con `product_not_found`. Pasar el límite devuelve 503.
  - Límite: 15 lecturas por minuto, y se permite llamar desde el teléfono de cada persona.
- **Expo SDK 57**:
  - `fetch` global es `expo/fetch` y respeta un `User-Agent` propio.
  - El plugin de `expo-camera` agrega `RECORD_AUDIO` salvo que se ponga `recordAudioAndroid: false`.
  - En Android 13 el canal de notificaciones se crea antes de pedir el permiso.
  - `expo-sharing` solo acepta `file://`.
  - `new File(uri).text()` lee el archivo elegido con `copyToCacheDirectory: true`.

---

## Fase 4

### Pipeline: bebidas por categoría (`off.db` `schema_version` 2)

- **Extracto**: `fetch_off.py` agrega `categories_tags`. Hay que volver a descargarlo con `--refresh` (~6 min).
- **Regla de `basis`** en `normalize_off.py`: `100ml` si `nutrition_data_per='100ml'`, si `product_quantity_unit='ml'` o si una categoría es de bebidas (`en:beverages`).
- **Productos para preparar**: si una categoría indica polvo o concentrado, el producto conserva su `basis` y lleva `needs_preparation=1`. Los nombres exactos de esas categorías se verifican en el Parquet antes de fijarlos. En ese caso no hay octógonos (GP 110 4.1.4).
- **`off.db`**: nueva columna `needs_preparation INTEGER NOT NULL DEFAULT 0`.
- **Reporte**: cuántos productos cambiaron de base.
- **Pruebas en pytest primero**: los casos de base y de preparación, y la prueba sobre el `off.db` versionado.

### `user.db`, migración `0002_products`

- **`off_cache`**:
  - Columnas: `barcode` (único), `status` (`found` | `not_found`), `name`, `brand`, `basis`, `needs_preparation`, las 9 columnas nutricionales y `fetched_at` (UTC).
  - Un `not_found` se vuelve a consultar a los 7 días; un `found` se conserva.
  - Es la copia de Open Food Facts que permite la regla del dominio.
- **`custom_foods`**:
  - Columnas nuevas: `serving_amount` (porción de la etiqueta en g o ml, opcional), `linked_origin` y `linked_food_key` (alimento genérico enlazado, solo del catálogo).
  - Índice por `barcode`.

### Lógica pura, con las pruebas primero

En `src/features/scanner/`:

- **`barcode.ts`**:
  - Limpia el código y valida el dígito de control GTIN.
  - Genera las variantes para buscar: EAN-13 con `0` inicial ↔ UPC-A, y UPC-E expandido a UPC-A.
- **`rate-limit.ts`**: ventana deslizante de 15 consultas en 60 s, con el reloj inyectado.
- **`off-normalize.ts`**: replica en TypeScript las reglas de `normalize_off.py`:
  - nombre en español, si no el del idioma principal;
  - kcal solo desde `energy-kcal`;
  - sodio en mg desde `sodium`, nunca desde la sal;
  - carbohidratos a `carbs_total_g`;
  - valores imposibles (incluido el tope de 950 kcal);
  - base y preparación por categoría.
  - Casos de prueba espejo de los de pytest.
- **`off-api.ts`**:
  - `GET https://world.openfoodfacts.org/api/v3/product/{code}.json?fields=…`, con el `User-Agent` y `AbortController` (8 s).
  - Resultados: `found`, `not_found`, `offline`, `rate_limited` (503 o límite local) o `server`.
  - Pruebas con `fetch` simulado.
- **`lookup.ts`**: el orden de la fase.
  1. Propios (`custom_foods.barcode`).
  2. Catálogo (`foods.barcode`).
  3. `off.db`.
  4. `off_cache`.
  5. La API, solo si no hay un `not_found` reciente.
  - Fuentes inyectadas. Pruebas: el orden, que se detiene en el primero, que un fallo de red no bloquea y que una respuesta de la API se guarda en la caché.

En `src/features/foods/`:

- **`octagon-rules.ts`**: el único archivo con los umbrales, con su fuente y la fecha de verificación.
- **`octagons.ts`**:
  - Por nutriente devuelve `high`, `ok` o `unknown` (dato faltante). Si el producto hay que prepararlo, `not_applicable`.
  - Pruebas justo por debajo, en el umbral y por encima, para sólidos y para bebidas.
- **`custom-food-form.ts`**, ampliado:
  - valores por 100 g, por 100 ml o por porción (con su tamaño), convertidos a 100 con la función `perServingTo100`;
  - código de barras opcional, validado y sin repetir en otro producto propio;
  - modo "el envase no trae información", que exige un alimento enlazado.
  - Pruebas de la conversión y de cada error.

### Pantallas

- **Escanear (`/scan?date&meal`)**:
  - `CameraView` con EAN-13, EAN-8, UPC-A y UPC-E. Se monta solo con la pantalla enfocada (`useIsFocused`).
  - Una sola lectura gracias a un `useRef` de guarda.
  - Si se niega el permiso: explicación y botón "Abrir ajustes".
  - Opción "Escribir el código" para un código dañado.
  - Resultado:
    - encontrado → detalle;
    - no encontrado → "Crear producto desde la etiqueta" con el código ya escrito;
    - sin conexión → lo dice y ofrece crearlo, sin bloquear.
  - Entrada desde Buscar, con el atajo "Escanear código".
- **Producto desde la etiqueta** (la pantalla de alimento propio, ampliada):
  - campos de código, "Valores por" (100 g | 100 ml | porción) y tamaño de la porción;
  - interruptor "El envase no trae la tabla nutricional", que lleva a `/link-food`: un buscador solo del catálogo, que devuelve la elección con un store de Zustand.
- **Detalle**:
  - octógonos para Open Food Facts (base y caché) y para los productos propios con valores. Se dibujan con SVG y tokens, con la nota "Calculado por AppFit con los datos de la etiqueta" y "Sin datos para calcular: …";
  - la porción de la etiqueta como atajo y como cantidad inicial;
  - en un producto enlazado: "Valores de «…» (Tabla del INS)".
- **Búsqueda por nombre**: también los productos de `off_cache` en el bloque de Open Food Facts, con su atribución. `loadFood('off')` busca en `off.db` y luego en `off_cache`.
- **Ajustes (`/settings`)**, desde Perfil:
  - Apariencia, que se muda desde Perfil (la lista de pantallas de la v1.0 la ubica aquí);
  - "Acerca de" (`/about`), que muestra:
    - la versión;
    - el aviso de estimaciones;
    - las atribuciones leídas de las tablas `meta` de `catalog.db` (cita completa de las TPCA con sus autores e ISBN) y de `off.db` (ODbL), con enlaces.
- **Íconos nuevos**: escanear y ajustes.

---

## Fase 5

### `user.db`, migración `0003_tracking`

- **`water_log`**: `date` y `amount_ml`, una fila por toma, para que "Deshacer" sea un borrado lógico.
- **`settings.reminders`** (JSON): por comida y para el peso, `{ on, time: 'HH:MM' }`. Todos apagados por defecto.
- Pesos: se agregan quitar y recuperar en `user-repository`.

### Lógica pura, con las pruebas primero

En `src/features/progress/`:

- **`weight-trend.ts`**: la sección 9 de `03`.
  - Si hay varios pesos en un día, cuenta el último. Los días sin pesaje mantienen la tendencia.
  - Prueba con el ejemplo del documento (80.000 … 79.928, ±0.001) y con huecos.
- **`weekly.ts`**:
  - Totales por día de una semana de lunes a domingo, con `sumValues` (marca de parcial) y `goalForDay`.
  - Promedios de los macros.
- **`adherence.ts`**:
  - Días completos de los últimos 7 y 30 días con la energía dentro del ±10 % de su objetivo.
  - Un día completo sin kcal cuenta como fuera del rango.
  - Sin días completos devuelve `null` ("Sin días completos").
- **`recalc.ts`**:
  - Sugiere recalcular si la tendencia se aleja más de un 2 % del peso con que se calculó el objetivo (`inputWeightKg`).
  - Se usa la tendencia y no el peso de un día, que varía por el agua.
  - Pruebas en el borde.
- **`diary-csv.ts`**:
  - Una fila por registro con fecha, comida, nombre, marca, origen, cantidad, unidad y los valores del registro.
  - `NULL` → celda vacía, nunca 0. Punto decimal, comillas RFC 4180, BOM UTF-8 para Excel y sin los registros borrados.
- **`backup.ts`**:
  - Exporta `{ format: 'appfit-backup', schemaVersion, exportedAt, tables }` con todas las filas, incluidas las borradas lógicamente. `schemaVersion` es el número de migraciones.
  - Valida con zod, con esquemas generados de las columnas de Drizzle.
  - Restaura en una transacción: vacía cada tabla y la vuelve a llenar.
  - Rechaza un respaldo de otra versión del esquema.
  - **Prueba de ida y vuelta**: llenar todas las tablas, exportar, borrar, restaurar y comparar.
- **`reminders.ts`**:
  - Convierte los ajustes en la lista de notificaciones diarias (pura, con pruebas).
  - La aplicación de esa lista cancela todo y vuelve a programar: crea el canal `reminders`, pide el permiso al encender el primero y usa el disparador `DAILY`.

### Pantallas y componentes

- **Gráficos** en `src/components/charts/`, con SVG y las reglas 46 a 51 de la guía:
  - `LineChart` para el peso: puntos crudos detrás, línea de tendencia, dato reciente grande a la derecha, 3 líneas de cuadrícula como máximo, 3 etiquetas de tiempo y eje ajustado a los datos.
  - `BarChart` para las kcal por día, con la línea del objetivo y los días parciales marcados.
  - Pruebas de las escalas y etiquetas con datos de una semana y de un año.
- **Pestaña Progreso** (Hoy · Progreso · Perfil):
  - **Peso**: último peso y tendencia; gráfico con el rango Mes | 3 meses | Año; "Registrar peso" (`/weight`, fecha con el selector nativo y kg); últimos pesajes con "Quitar" y "Deshacer".
  - **Sugerencia de recalcular**, con un `Callout` que lleva a `/goal`.
  - **Semana**: ‹ semana ›, barras de kcal y los macros promedio frente al objetivo.
  - **Adherencia**: 7 y 30 días.
- **Hoy**: panel de agua "750 de 2,000 ml", con +250 ml y +500 ml y "Deshacer".
- **Ajustes**, ampliado:
  - **Recordatorios**: interruptor y hora con el selector nativo para cada comida y para el peso, y la nota de que pueden llegar hasta una hora tarde.
  - **Meta de agua**.
  - **Datos**: "Guardar respaldo" (archivo en la caché → `shareAsync`), "Restaurar respaldo" y "Exportar diario (CSV)".
  - **Restaurar** (`expo-document-picker` → validar → `/restore`):
    - la pantalla de confirmación muestra los conteos por tabla y la fecha del respaldo, con un botón `danger`;
    - antes de reemplazar se guarda una copia automática de los datos actuales;
    - después se vuelven a aplicar la apariencia y los recordatorios.
- **Componentes**:
  - variante `danger` en `Button`, con los tokens `color-danger-*`;
  - íconos de progreso y agua;
  - `setNotificationHandler` en el layout raíz.

---

## Pasos (un commit por paso)

**Fase 4**
1. ✅ Pipeline de bebidas y preparación, con pytest primero, `--refresh`, `off.db` v2 y el uso en la app (`c3adabb`).
2. ✅ `expo-camera` y el plugin (`recordAudioAndroid: false`).
3. Lógica: código, límite, normalización, API, búsqueda del código, octógonos y formulario. ✅ Hechos `barcode.ts` y `rate-limit.ts` con sus pruebas (`c5fab66`); falta el resto.
4. Migración `0002` y repositorios, con pruebas.
5. Escáner, búsqueda en la caché y carga de los enlazados.
6. Formulario de etiqueta, enlace, octógonos y porción en el detalle.
7. Ajustes y Acerca de.
8. Documentos y etiqueta `fase-4`, con las pruebas en el teléfono anotadas como pendientes por decisión del dueño.

**Fase 5**

9. Paquetes de la fase 5.
10. Lógica: tendencia, semana, adherencia, sugerencia, CSV, respaldo y recordatorios.
11. Migración `0003` (agua) y quitar pesos.
12. Gráficos.
13. Pestaña Progreso y `/weight`.
14. Agua en Hoy.
15. Ajustes: recordatorios, meta de agua, respaldo, restauración y CSV.
16. Documentos y etiqueta `fase-5`.

**Documentos que se actualizan en sus commits**

- `01`: filas del stack (Gráficos y Respaldo) y decisiones F4-n y F5-n.
- `02`:
  - §4: regla de `basis` y `needs_preparation`; octógonos verificados con sus fuentes; GP 110.
  - §8: `off_cache`, columnas nuevas de `custom_foods`, `water_log` y `settings.reminders`.
  - §11: el pendiente de los octógonos queda resuelto.
- `04`: notas y estado de las fases 4 y 5. Ideas: ícono propio de notificación; copiar a otra comida; vidrio.
- `05`: gráficos con SVG, botón `danger` y componentes nuevos.
- `desarrollo.md`: nueva development build, `--refresh` del pipeline y los pasos en el teléfono de las fases 4 y 5.

## Verificación

- En cada paso: `npm test`, `npm run lint` y `npx tsc --noEmit`. En el paso 1 también `uv run --directory data-pipeline pytest` y las siete validaciones del pipeline.
- Al final de cada fase: `expo export --no-bytecode` para Android y `expo-doctor`.
- **Pruebas que piden los pedidos**:
  - octógonos debajo, en el umbral y encima, para sólidos y bebidas;
  - conversión de valores por porción a 100;
  - ida y vuelta del respaldo;
  - tendencia con el ejemplo del documento;
  - adherencia según su definición;
  - gráficos con una semana y un año.
- **Al final**: una sola lista de pruebas en el teléfono para las fases 3, 4 y 5 en `desarrollo.md`. Incluye diez productos de la despensa con y sin conexión, recordatorios en Android 13 o superior, y respaldo y restauración. Antes hay que hacer la nueva development build, que se pide al dueño.
