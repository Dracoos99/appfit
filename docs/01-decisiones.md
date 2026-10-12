# 01 · Decisiones del proyecto

Registro de lo decidido antes de empezar, con el motivo de cada decisión y la alternativa descartada. Las versiones citadas se verificaron el 11 de octubre de 2026 contra el registro de npm y la documentación oficial; conviene confirmarlas al iniciar el proyecto.

## 1. Alcance y evolución

| Etapa | Usuarios | Fases | Qué implica |
|---|---|---|---|
| 1 | Solo tú | 0 a 6 | Todo local en el teléfono, sin cuentas ni servidor, APK instalado a mano |
| 2 | Tus cercanos | Desde la 5 | El mismo APK compartido. Respaldo y restauración de datos por archivo |
| 3 | Público | 7 a 10 | Cuentas, sincronización, catálogo compartido, política de privacidad y tienda |

**Decisión**: construir la etapa 1 sin backend, pero con el modelo de datos listo para sincronizar después. En concreto, cada tabla del usuario lleva un identificador UUID, `created_at`, `updated_at` y `deleted_at` (borrado lógico) desde el primer día. Agregarlo luego obliga a migrar todos los datos existentes; agregarlo ahora no cuesta nada.

## 2. Stack técnico

**Decisión: React Native con Expo SDK 57 y TypeScript.**

Motivos:

1. Ya conoces TypeScript, y el requisito más difícil de la primera versión (catálogo incluido en la app con búsqueda en español que ignore tildes) funciona de fábrica en `expo-sqlite`, que trae FTS5 activado.
2. El APK se compila en la nube con EAS Build desde Windows, y queda abierta la puerta a iOS sin tener una Mac.
3. El mismo lenguaje sirve después para el backend (funciones en TypeScript), y Expo publica un plugin oficial para Claude Code con habilidades y servidor MCP.

Alternativas y cuándo convendrían:

| Opción | Punto fuerte | Por qué no ahora |
|---|---|---|
| Kotlin + Jetpack Compose | Lo mejor para Health Connect, widgets y escáner | Solo Android para siempre y lenguaje nuevo. Elegirla si los widgets y Health Connect fueran el centro de la app desde el día uno |
| Flutter (Dart) | Interfaz totalmente personalizada y buen rendimiento | Lenguaje nuevo, iOS exige Mac y los widgets requieren código nativo |

### Piezas del stack

| Pieza | Elección | Nota |
|---|---|---|
| Base | `expo` 57 (React Native 0.86.3, React 19.2.3), fijado con `@sdk-57` | La Nueva Arquitectura es obligatoria desde el SDK 55. El SDK 58 está en beta: se migra entre dos fases, cuando sea estable y las librerías del plan lo soporten |
| Navegación | `expo-router` | Pantallas en `src/app/`, como en la plantilla del SDK 57, con el alias `@/` apuntando a `src/` |
| Base de datos | `expo-sqlite` | Trae FTS5 y SQLite 3.50.3. Abre una base precargada desde los assets con `SQLiteProvider` y `assetSource`. Ver la sección 8 de `02-datos-alimentos.md` |
| ORM | `drizzle-orm` 0.45.x + `drizzle-kit` 0.31.x | Para la base del usuario y sus migraciones. No usar la 1.0 RC ni `expo-sqlite@next` (que es del SDK 58), aunque la documentación de Drizzle los indique. Ninguna migración puede quedar vacía, porque un bloque vacío hace caer la app |
| Búsqueda | FTS5 con SQL directo | Drizzle no documenta tablas virtuales FTS5 |
| Estado de interfaz | `zustand` | Los datos se leen de SQLite con consultas reactivas. `useLiveQuery` de Drizzle exige abrir la base con `enableChangeListener` y solo observa la tabla principal de la consulta |
| Formularios | `react-hook-form` 7 + `zod` 4 + `@hookform/resolvers` 5 | Validación de perfil y de alimentos propios |
| Estilos | `StyleSheet` de React Native con tokens tipados | Decisión A2. Sin librerías de estilos. Ver `05-estilos.md` |
| Gráficos | SVG propio con `react-native-svg` (F5-1) | Como pide la guía (Chart: "SVG, sin librería"). Se descartó `victory-native`, que arrastra Skia |
| Diseño | Estilo de la guía "Instrumento Sereno", con tema claro y oscuro | Ver `05-estilos.md` |
| Íconos | Propios, como componentes TypeScript dibujados con `react-native-svg` | Viene en el SDK 57 (15.15.4) y no necesita otra herramienta. Instalado en la fase 2 (F2-3) |
| Escáner | `expo-camera` (`CameraView`) | Lee EAN-13, EAN-8, UPC-A y UPC-E con ML Kit, sin conexión |
| Recordatorios | `expo-notifications` y `@react-native-community/datetimepicker` para elegir la hora | Notificaciones locales diarias e inexactas (F5-2) |
| Respaldo | `expo-file-system`, `expo-sharing` y `expo-document-picker` | Respaldo en JSON, restauración y exportación a CSV. La API nueva de `expo-file-system` (`File`, `Directory`) incluye `File.pickFileAsync`, que podría reemplazar a `expo-document-picker` |
| Fechas | `Intl.DateTimeFormat` con `es-PE` y aritmética propia sobre la fecha local (F3-9) | `date-fns` 4 queda como opción si hace falta más; no está instalado |
| Textos | `i18next` + `react-i18next` | Español de Perú como único idioma al inicio. Hermes no trae `Intl.PluralRules`: se resolvió en la fase 0 con el polyfill `intl-pluralrules`, que `src/i18n/index.ts` importa antes que i18next. Los textos están en `src/i18n/es-PE.json` con las claves tipadas, así que `tsc` rechaza una clave que no exista. Los plurales llevan `_one`, `_many` y `_other`. Limitación conocida de `intl-pluralrules` 2.0.1: aplica la regla sobre el número ya formateado con separador de miles, así que en el teléfono los millones exactos usan `_other` ("1,000,000 resultados") y no `_many`, que sí usa Jest con las reglas de Node |
| Pruebas | `jest-expo` ~57 con `jest@^29.7.0` + React Native Testing Library 14 | Fijar Jest 29, porque `npx expo install jest` instala la 30. La biblioteca 14 es asíncrona y necesita `test-renderer@~1.2.0`. Maestro para pruebas de extremo a extremo más adelante |
| Calidad | ESLint 9 (`eslint-config-expo`) + Prettier | `npx expo lint` genera la configuración. Prettier se integra con `eslint-plugin-prettier` |
| Pipeline de datos | Python 3.12+ con `uv` y `duckdb` | Carpeta separada dentro del mismo repositorio. En la fase 1 no hizo falta `pandas`: la biblioteca estándar lee el HTML y escribe SQLite |

Regla práctica: instala los paquetes de Expo con `npx expo install <paquete>`, que elige la versión compatible con el SDK. Instalar la última versión de npm de Reanimated, Skia o gesture-handler rompe la compatibilidad. Los números de versión de esta tabla se verificaron el 11 de octubre de 2026 contra `bundledNativeModules.json` de `expo@57.0.27` y el registro de npm.

### Fuera del alcance inicial

| Pieza | Elección prevista | Fase |
|---|---|---|
| Backend | Supabase (Postgres, autenticación, Edge Functions) | 8 |
| Sincronización | Supabase con sincronización propia sobre `updated_at` | 8 |
| IA | Modelo pequeño con visión detrás de una Edge Function | 9 |
| Health Connect | `react-native-health-connect` 4.x | 10 |
| Widgets | `react-native-android-widget`, o `expo-widgets` cuando soporte Android de forma estable | 10 |

Por qué Supabase y no Firebase para este caso: el catálogo de alimentos es relacional y necesita búsqueda de texto, que Postgres resuelve con `tsvector`. En Firebase la búsqueda de texto en Firestore exige la edición Enterprise, y las Cloud Functions requieren el plan de pago Blaze. El plan gratuito de Supabase incluye 500 MB de base y 500 000 invocaciones de funciones, aunque pausa los proyectos tras una semana sin actividad.

## 3. Arquitectura de datos en el dispositivo

**Decisión: tres archivos SQLite separados.**

| Archivo | Contenido | Escritura |
|---|---|---|
| `catalog.db` | Alimentos genéricos y platos (INS, USDA y catálogo propio), porciones, alias e índice de búsqueda. Lo genera el pipeline y viaja dentro del APK | Solo lectura |
| `off.db` | Productos envasados de Open Food Facts, con su propio índice de búsqueda | Solo lectura |
| `user.db` | Perfil, objetivos, diario, peso, alimentos y recetas propios, ajustes | Lectura y escritura con migraciones |

Motivos: actualizar el catálogo se reduce a reemplazar un archivo sin tocar los datos del usuario (la app compara la versión del archivo instalado con la del incluido en el APK), y los datos de Open Food Facts quedan aislados de los demás, como pide su licencia. El detalle está en `02-datos-alimentos.md`.

Consecuencia importante: cada registro del diario guarda una **copia de los valores nutricionales** del momento en que se registró. Si después se corrige el catálogo, el historial no cambia.

## 4. Compilación y distribución

- **Development build desde el primer día**, no Expo Go. Varias librerías previstas (Health Connect, widgets) no funcionan en Expo Go, y Expo lo desaconseja para proyectos reales.
- **APK con EAS Build en la nube** (decisión A3): perfil `preview` con `"android": { "buildType": "apk" }` y el comando `eas build -p android --profile preview`. El plan gratuito da 15 compilaciones de Android al mes, de a una por vez, en una cola de baja prioridad que en horas pico puede pasar de 90 minutos. Los cambios que solo tocan JavaScript no necesitan compilar de nuevo.
- **Alternativa local, si la cuota o la cola se vuelven un problema**: `npx expo run:android --variant release` con Android Studio, JDK 17 y el SDK de Android 36. `eas build --local` no tiene soporte oficial en Windows. La guía de Reanimated advierte que la compilación puede fallar en una ruta con espacios: desde la fase 0 el proyecto está en `C:\dev\appfit`, sin espacios y fuera de OneDrive (ver "Decisiones de la fase 0").
- **Firma**: respalda el keystore (`eas credentials`). Un APK firmado con otra clave no se instala encima del anterior y obliga a desinstalar, con pérdida de datos.
- **Dos variantes en el mismo teléfono**: la development build usa el identificador `com.jeijei.appfit.dev` y el APK de uso diario `com.jeijei.appfit`. Así conviven sin reemplazarse, y los datos reales del APK no se pierden mientras se desarrolla. Es importante porque el respaldo llega recién en la fase 5.
- **Módulos nativos y cuota**: un módulo nativo es una librería con código Android propio (`expo-sqlite`, `expo-camera`, la de SVG, Skia). Agregar uno obliga a compilar de nuevo la development build; cambiar solo JavaScript no. Conviene agrupar los módulos nativos de cada fase para compilar pocas veces.

## 5. Idioma y convenciones

- Interfaz en español de Perú, con los textos en archivos de traducción.
- Números con el formato de Perú (`es-PE`): punto decimal y coma para los miles, como en "79.5 kg" y "1,234.5 kcal". Los campos numéricos aceptan coma o punto como separador decimal, porque el teclado de Android muestra uno u otro según el idioma del teléfono.
- Código, nombres de tablas y commits en inglés. Documentación del proyecto en español.
- Unidades internas: gramos, mililitros, kilocalorías, kilogramos y centímetros. Valores nutricionales siempre por 100 g o 100 ml, más una tabla de porciones.
- Fechas: el día de un registro (diario, peso, agua, día completo) se guarda como fecha local en texto, `2026-10-11`. Las marcas de tiempo (`created_at`, `updated_at`, `deleted_at`) se guardan en UTC con formato ISO 8601. Así, un registro hecho a las 11 p. m. en Lima no pasa al día siguiente.
- Fines de línea: un `.gitattributes` fija LF en los archivos de texto y marca los `.db` como binarios. Sin él, Git en Windows convierte los archivos a CRLF y Prettier marca error en cada línea.

## 6. Salud, seguridad y privacidad

- La app da estimaciones, no consejo médico. Se muestra un aviso en el onboarding y en la pantalla de objetivos.
- La app es solo para adultos: el perfil exige 18 años o más.
- Límites de seguridad en el cálculo: mínimo de calorías, tope de déficit, bloqueo del déficit con bajo peso y solo mantenimiento para menores de 18 años, que se mantiene en el motor como protección. El detalle está en `03-motor-calculo.md`.
- Mientras todo sea local, los datos no salen del teléfono. Al llegar a la etapa con cuentas, los datos de peso y alimentación son datos de salud y por tanto sensibles bajo la Ley 29733 de Protección de Datos Personales. Antes de esa fase hay que revisar el reglamento vigente, redactar la política de privacidad y pedir consentimiento explícito.
- La clave de cualquier API de IA nunca va dentro del APK: se guarda en una función del servidor.

## 7. Referentes

| App | Lo que conviene mirar |
|---|---|
| Fitia | App de origen peruano con base propia de productos de supermercado. El plan gratuito limita la base de datos y las comidas por día |
| TPCA (INS) | App oficial de las tablas peruanas. Sirve para contrastar valores |
| MacroFactor | Algoritmo de gasto adaptativo, la referencia para la fase 7 |
| Cronometer | Escáner de código de barras gratuito y detalle de micronutrientes |
| MyFitnessPal, Lose It!, Yazio, FatSecret | Flujo de registro rápido. Varias cobran por el escáner y el registro por foto |

## Decisiones del arranque

Resueltas el 11 de octubre de 2026, en la revisión del plan previa a la fase 0.

| # | Decisión | Resultado | Motivo o consecuencia |
|---|---|---|---|
| A1 | Nombre e identificador | Nombre visible "AppFit", slug `appfit`, identificador `com.jeijei.appfit`. La development build usa `com.jeijei.appfit.dev` | El identificador no se puede cambiar sin reinstalar. El nombre visible sí |
| A2 | Kit de interfaz | `StyleSheet` de React Native con tokens tipados, sin librerías de estilos | NativeWind 4.2.7 tiene un error abierto con React Native 0.86 en el estado presionado, y su versión 5 sigue en RC. `StyleSheet` es la API propia de React Native y lo que recomienda la guía de estilos. React Native Paper impone Material Design |
| A3 | Compilar en la nube o en local | EAS Build en la nube | Sin instalar Android Studio. La vía local queda como alternativa (sección 4) |
| A4 | Teléfono de pruebas | Un Android físico con depuración USB | Falta anotar el modelo y la versión de Android, que importan para los recordatorios y el formato de números |
| A5 | Escribir al INS/CENAN | Sí, antes de compartir el APK con otras personas | Requisito de la lista "Antes de compartir el APK" de la fase 5 |
| A6 | Comidas del día | Desayuno, almuerzo, cena y snacks, editables | Solo afecta a la pantalla del diario |
| A7 | SDK | Expo SDK 57, fijado con `@sdk-57` | El 58 está en beta. Se migra entre fases cuando sea estable |
| A8 | Ubicación de las pantallas | `src/app/`, con todo el código bajo `src/` | Igual que la plantilla del SDK 57 y las skills de Expo |
| A9 | Edad mínima | 18 años | La ecuación de Mifflin-St Jeor se desarrolló con personas de 19 a 78 años |
| A10 | Formato de números | El de Perú (`es-PE`) | Ver sección 5 |
| A11 | Tema | Claro y oscuro, con la opción "Automática" por defecto | Ver `05-estilos.md` |
| A12 | Íconos | Propios, con la gramática de la guía de estilos | Ver `05-estilos.md` |

Las fechas locales en texto, el `.gitattributes`, las dos variantes de identificador, el `weight_log` desde la fase 2 y los prefijos de `curated/` también se acordaron en el arranque y están en sus secciones.

## Decisiones de la fase 0

Tomadas el 11 de octubre de 2026, al planificar y ejecutar la fase 0.

| # | Decisión | Resultado | Motivo o consecuencia |
|---|---|---|---|
| F0-1 | Ubicación del proyecto | `C:\dev\appfit`, fuera de OneDrive | OneDrive intenta sincronizar `node_modules`, con cientos de miles de archivos, y puede bloquearlos durante la instalación. La ruta no tiene espacios, lo que también evita el problema de Reanimated de la sección 4 |
| F0-2 | Plurales sin `Intl.PluralRules` | Polyfill `intl-pluralrules` | Ver la fila "Textos" de la sección 2, con su limitación en los millones exactos |
| F0-3 | `APP_VARIANT` en local | `cross-env` como dependencia de desarrollo | `APP_VARIANT=development expo start` no funciona en PowerShell ni en cmd. `npm start` fija la variante con `cross-env`, así que Metro usa el esquema `appfit-dev` de la development build |
| F0-4 | Probar el índice FTS5 fuera del teléfono | Python con pytest en `data-pipeline/` | El índice lo genera el pipeline, y el Python del equipo trae SQLite 3.50.4 con FTS5. Evita una dependencia nativa de SQLite para Node. La prueba de Python y la de `toFtsQuery` en Jest comparten las mismas cadenas de consulta |
| F0-5 | Base de la prueba técnica | `assets/db/search-demo.db`, no `catalog.db` | `SQLiteProvider` solo copia la base si no existe en el teléfono. Con otro nombre, el `catalog.db` real de la fase 1 no choca con una copia vieja. Mientras exista, se abre con `forceOverwrite`. Se eliminó en la fase 1 |
| F0-6 | `react-dom` en `package.json` | Se conserva, fijado en la versión de React | `expo-router` depende de `@radix-ui` y `vaul` (para web), que lo exigen como dependencia par. Sin fijarlo, npm instala la última versión, que pide otra versión de React, y `npm install` falla. No entra en el APK |
| F0-7 | Versión de Node en EAS | `eas.json` fija `"node": "24.11.1"` en un perfil `base` que heredan `development` y `preview` | Es la misma versión del equipo local, con npm 11.6.2. La imagen de EAS del SDK 57 trae Node 22 con npm 10.9.8, cuyo `npm ci` rechaza el `package-lock.json` que genera npm 11: exige `@emnapi/core` y `@emnapi/runtime`, dependencias par de un paquete opcional que npm 11 no anota. Así falló la primera compilación. Si se actualiza Node en el equipo, se actualiza también en `eas.json` |

## Decisiones de la fase 1

Tomadas el 11 de octubre de 2026, al planificar y ejecutar la fase 1. El detalle técnico está en `02-datos-alimentos.md`.

| # | Decisión | Resultado | Motivo o consecuencia |
|---|---|---|---|
| F1-1 | Fuente de las TPCA | La web, no el PDF | La web ya viene estructurada: cada fila del grupo S trae su código y su estrato, y los nombres llegan completos. El PDF coincide en las filas comparadas, pero leerlo es más frágil. Queda como referencia de la muestra de control y de la leyenda de las marcas |
| F1-2 | Platos de laboratorio del grupo S | `quality='table'`, sin rango | Son 52 platos de análisis químico, no estimados de menú; la etiqueta "Estimado de menú" sería falsa |
| F1-3 | Carbohidratos de Open Food Facts | A `carbs_total_g` | Las etiquetas peruanas declaran "Carbohidratos totales". En productos con etiqueta europea el valor es el disponible; queda anotado en `meta` de `off.db` |
| F1-4 | Valores imposibles en Open Food Facts | Se excluye el producto y se lista en el reporte | En las TPCA son un error de lectura y detienen el pipeline; en Open Food Facts son errores de carga. Tope de energía: 950 kcal por 100 g |
| F1-5 | Versión de las bases incluidas | Hash del contenido, `manifest.json` y un proveedor propio | Los mismos datos dan el mismo archivo y la misma versión, así la app solo vuelve a copiar cuando algo cambió. `SQLiteProvider` solo da una base por contexto |
| F1-6 | Resultados de búsqueda | Nombre, grupo y kcal por 100 g, o "sin dato" | Permite comprobar en el teléfono algunos valores contra el PDF. `off.db` no se muestra hasta la fase 4, que agrega la atribución de la ODbL. Cambió en la fase 3: los productos se muestran con su atribución (F3-3) |
| F1-7 | Contacto en las descargas | `AppFit-pipeline/0.1 (jose.montoya.delpozo@gmail.com)` | El formato que pide Open Food Facts; quien administre la web del INS puede escribir si algo le molesta |
| F1-8 | Muestra de control | Los 1 125 alimentos de la tabla principal, sacados del PDF por el dueño, en lugar de 30 copiados a mano | Sigue siendo independiente del pipeline, que lee la web: su formato es el del PDF (kcal enteras, macros con un decimal, asteriscos de las notas, un espacio extra en D1). Coincide en todos los valores, así que la web y el PDF dan los mismos datos en todo el catálogo |

## Decisiones de la fase 2

Tomadas el 11 de octubre de 2026, al ejecutar la fase 2 sin detenerse, por pedido del dueño. Se pueden revisar al hacer las pruebas en el teléfono.

| # | Decisión | Resultado | Motivo o consecuencia |
|---|---|---|---|
| F2-1 | Pruebas de `user.db` | `better-sqlite3` como dependencia de desarrollo, con las mismas migraciones en una base en memoria | No estaba en el stack. Drizzle 0.45 no tiene driver para el SQLite integrado de Node, y `better-sqlite3` es síncrono como el driver de expo-sqlite, así que las pruebas ejercen el mismo código de repositorio, transacciones incluidas. No entra en el APK |
| F2-2 | Fuente Source Sans 3 | Paquete `@expo-google-fonts/source-sans-3`, importando solo los pesos 400, 500, 600 y 700 por su ruta | Se carga al arrancar con `expo-font`, que ya está en la development build. Importar la raíz del paquete incluiría los 16 archivos |
| F2-3 | Librería de íconos | `react-native-svg`, con íconos propios dibujados con la gramática de la guía (24 × 24, trazo de 2, extremos redondeados) | Era la opción prevista. Es un módulo nativo: hace falta una nueva development build |
| F2-4 | UUID de `user.db` | `randomUUID` de `expo-crypto` | Hermes no trae `crypto.randomUUID`. Es un módulo nativo; entra en la misma compilación que `react-native-svg` |
| F2-5 | Conversión de `tokens.json` | `npm run theme` genera `src/theme/tokens.generated.ts`; una prueba falla si quedó desactualizado | Detalle en `05-estilos.md`. Las sombras usan `boxShadow` con los mismos valores de la guía; falta comprobarlas en el teléfono |
| F2-6 | Apariencia | Clave `appearance` en `settings` y `Appearance.setColorScheme` de React Native | Al forzar el tema también lo siguen el teclado y los controles nativos. El estado vive en un store de Zustand |
| F2-7 | Historial de objetivos | Cambiar el objetivo, los macros o los datos personales guarda una fila nueva en `goals`, con la copia de los datos usados | Nunca se modifica una fila anterior. La fila más reciente es el objetivo actual |
| F2-8 | Navegación | Un `Stack`: `/` lleva al onboarding o a `/profile`; la búsqueda del catálogo pasa a `/search` | La navegación definitiva llega con la pantalla Hoy (fase 3). Reemplazada por las pestañas (F3-4) |

## Decisiones de la fase 3

Tomadas el 11 de octubre de 2026. Las cuatro primeras las aprobó el dueño al planificar la fase; el resto se tomó al implementarla.

| # | Decisión | Resultado | Motivo o consecuencia |
|---|---|---|---|
| F3-1 | Registros por 100 ml e ingreso rápido | Columna `basis` en cada registro: `100g` (cantidad en gramos), `100ml` (cantidad en mililitros) o `entry` (valores del registro entero, sin cantidad). Total = valor × cantidad / 100, o el valor tal cual con `entry` | Responde las dos preguntas que la fase dejaba abiertas sin inventar una densidad para pasar de ml a g. Detalle en `02-datos-alimentos.md` §8 |
| F3-2 | Ingreso rápido | Origen `quick`, sin clave de alimento. Las calorías son obligatorias; proteína, grasa y carbohidratos son opcionales y vacíos quedan en `NULL`. Sin descripción se llama "Ingreso rápido" | Un macro que no se conoce no se suma como cero: el total del día lo muestra como parcial |
| F3-3 | Open Food Facts en la búsqueda | Al final de los resultados, con la atribución de la ODbL y un enlace a la licencia en la lista y en el detalle. El registro guarda su copia en `user.db`, que es una de las dos copias permitidas | Se adelanta a la fase 4 la parte de búsqueda por nombre. El escáner, la caché y la API siguen en la fase 4 |
| F3-4 | Navegación | Pestañas Hoy y Perfil con `Tabs` de `expo-router/js-tabs` y una barra propia, la píldora oscura sólida de la guía (`color-chrome`). Buscar, Detalle, Editar registro, Ingreso rápido, Alimento propio y Copiar se abren encima, en el `Stack`. `/` lleva a Hoy o al onboarding | En el SDK 57, `Tabs` exportado desde `expo-router` está marcado como obsoleto. La versión con vidrio queda sin probar en Android |
| F3-5 | Carbohidratos del diario | `carbs_total_g` | Open Food Facts solo trae los totales y en las TPCA faltan los disponibles en el 46 % de los alimentos. Con los disponibles, casi todos los días serían parciales |
| F3-6 | Comidas del día | Cuatro identificadores fijos (`breakfast`, `lunch`, `dinner`, `snacks`) con sus nombres en `es-PE.json` | La decisión A6 las quiere editables: eso se hará en Ajustes (anotado en "Ideas sin fase asignada" de `04-fases.md`). Con identificadores fijos, editar un nombre no toca el historial |
| F3-7 | Búsqueda en `user.db` | Coincidencia en TypeScript (`matchesQuery`) para propios y recientes, con la misma regla que el índice FTS5 | Son pocas filas y viven en otra base; un índice FTS5 en `user.db` complicaría las migraciones y la sincronización futura |
| F3-8 | Objetivo de cada día | El objetivo más reciente cuya fecha de inicio es igual o anterior al día; un día anterior al primer objetivo usa ese primero | Al mirar un día pasado se compara con el objetivo que regía entonces, no con el actual |
| F3-9 | Fechas del diario | `addDays` sobre la fecha local en texto con `Date.UTC`, y nombres de día con `Intl.DateTimeFormat` | Cruza meses, años y bisiestos sin pasar por la zona horaria. No hizo falta `date-fns` |
| F3-10 | Etiquetas de confianza | `Tag` neutra con "Tabla del INS", "Estimado de menú", "Open Food Facts" o "Alimento propio". "Parcial" va como etiqueta de contorno junto a la cifra y como nota bajo cada macro | La guía reserva los colores de estado para estados; el origen de un dato es un hecho. Pasarse del objetivo se dice en tono sereno, sin rojo |
| F3-11 | Alimentos propios | Todos los nutrientes son opcionales, incluida la energía. Por 100 g, ningún nutriente puede pasar de 100 g; por 100 ml no hay ese límite | El límite atrapa errores de tipeo sin inventar nada. Un líquido denso puede pesar más de 100 g en 100 ml, así que ahí no se aplica |
| F3-12 | Deshacer | Agregar, quitar y copiar se hacen al instante y ofrecen "Deshacer" durante 6 segundos, con una barra montada una sola vez en el layout raíz (store de Zustand) | Regla de la guía: lo que se puede deshacer no pide confirmación. El borrado lógico lo hace sencillo |
| F3-13 | Copiar | "Copiar de otro día" copia una comida a la misma comida del día elegido, desde los últimos 14 días que la tengan. Con el día vacío, Hoy ofrece copiar el día anterior completo | Es el uso común: repetir el desayuno o el almuerzo de un día parecido |
| F3-14 | Porciones en el detalle | La cantidad empieza en la última usada de ese alimento, si no en su porción por defecto, si no en 100. Atajos de 50, 100, 150 y 200, y las porciones del alimento cuando existan | `food_servings` está vacía hasta que `curated/servings.csv` tenga filas o se extraiga TAFERA (fase 6) |

## Decisiones de las fases 4 y 5 (al planificarlas)

Tomadas con el dueño el 11 de octubre de 2026. El dueño pidió hacer las dos fases seguidas y dejar las pruebas en el teléfono de las fases 3, 4 y 5 para el final.

| # | Decisión | Resultado | Motivo o consecuencia |
|---|---|---|---|
| F4-1 | Bebidas de Open Food Facts | Se identifican por la unidad declarada y, sin unidad, por la categoría `en:beverages`. Los productos para preparar llevan `needs_preparation` y no tienen octógonos. Detalle en `02-datos-alimentos.md` §4 | La regla anterior dejaba unas 50 bebidas como sólidos, con los umbrales de los sólidos. Para los líquidos, los valores de Open Food Facts ya son por 100 ml: no se supone ninguna densidad |
| F4-2 | User-Agent de la app | `AppFit/<versión> (jose.montoya.delpozo@gmail.com)`, en una sola constante | Formato que exige Open Food Facts. El dueño aceptó que el correo quede dentro del APK |
| F4-3 | API de Open Food Facts | `/api/v3/product/{código}.json` con `fields`, 8 s de espera, límite propio de 15 consultas por minuto y caché en `off_cache`, que guarda también los "no encontrado" durante 7 días | La v3.5 cambia `nutriments` por un formato en desarrollo. Pasarse del límite da 503 y puede bloquear la IP. Sin conexión, el escáner sigue con los datos locales |
| F4-4 | Escáner | `expo-camera` con `recordAudioAndroid: false` | El plugin agrega el permiso de micrófono por defecto, y la app no graba audio |
| F5-1 | Gráficos | SVG propio con `react-native-svg` | Ya está instalado y es lo que pide la guía. Solo hacen falta una línea (peso) y barras (kcal) |
| F5-2 | Recordatorios | Inexactos, sin el permiso `SCHEDULE_EXACT_ALARM` | Android puede dispararlos hasta una hora después de la hora elegida, nunca antes. La alarma exacta exige que la persona la active a mano en los ajustes del sistema, y la app no podría comprobarlo sin código nativo propio. `expo-notifications` los reprograma después de un reinicio |
| F5-3 | Hora de los recordatorios | Selector nativo `@react-native-community/datetimepicker` | Es el reloj de Android de siempre. Entra en la misma development build que los demás paquetes nativos |

## Decisiones de la fase 4 (al implementarla)

Tomadas el 12 de octubre de 2026, al implementar la fase.

| # | Decisión | Resultado | Motivo o consecuencia |
|---|---|---|---|
| F4-5 | Formas de un código | Cada fuente local se consulta con todas las formas del código (`barcodeCandidates`): UPC-A con y sin el `0` inicial, UPC-E expandido y un GTIN-14 sin su `0`. A la API se le pregunta por la forma que guarda Open Food Facts (8 o 13 dígitos; un UPC-E, expandido) | Open Food Facts guarda un UPC-A como EAN-13 con un cero delante, y un producto propio guarda los dígitos tal como se escribieron o leyeron, salvo un GTIN-14 que empieza con 0, que se guarda con sus 13 dígitos. Un UPC-E se valida con el dígito de control de su forma UPC-A, porque la regla del EAN-8 rechaza la mayoría |
| F4-6 | Respuestas de la API que no son un producto | Un producto con un valor imposible (las mismas reglas que el pipeline) cuenta como no encontrado y se guarda como `not_found`. Sin conexión, con el límite o con un error del servidor no se guarda nada, y la pantalla ofrece crear el producto desde la etiqueta | Un error de un colaborador de Open Food Facts no entra a la app, y un fallo de red nunca bloquea el registro |
| F4-7 | Producto sin tabla nutricional | Se enlaza solo a un alimento del catálogo (`linked_origin` = `catalog`). Sus columnas nutricionales quedan en `NULL` y, al cargarlo, toma los valores y la base del alimento enlazado; el registro del diario copia esos valores, como cualquier otro. Si el alimento enlazado sale del catálogo, el producto queda sin valores y lo dice | Los valores tienen una fuente identificable y no se copian a `user.db` fuera del registro. La elección vuelve de `/link-food` al formulario con un store de Zustand, porque los parámetros de `expo-router` solo van hacia adelante |
| F4-8 | Valores por porción | Se convierten a 100 g o 100 ml con `perServingTo100`, sin redondear. El límite de 100 g por 100 g se aplica después de convertir. La porción se guarda en `serving_amount` y es un atajo y la cantidad inicial, después de la última cantidad usada y de la porción por defecto del catálogo | Se cumple la regla de guardar por 100 sin perder la porción de la etiqueta |
| F4-9 | Octógonos en el detalle | Solo para Open Food Facts y para los productos propios con valores propios. Se dibujan con SVG en `color-chrome` con borde y texto en `color-on-dark`, con la leyenda oficial en mayúsculas, la nota "Calculado por AppFit con los datos de la etiqueta" y la lista de los datos que faltan | La leyenda en mayúsculas es una excepción a la regla de la guía, porque reproduce un símbolo legal. Un dato faltante se dice; nunca se lee como "sin advertencia" |
| F4-10 | Búsqueda por nombre en `off_cache` | En TypeScript con `matchesQuery`, como F3-7, después de los resultados de `off.db` y sin repetir códigos | Son pocas filas y viven en `user.db` |
| F4-11 | Ajustes | `/settings` se abre desde un botón con ícono en Perfil. Apariencia se mudó allí, y "Acerca de" (`/about`) lee las atribuciones de las tablas `meta` de `catalog.db` y `off.db` | La lista de pantallas de la versión 1.0 ubica la apariencia y las atribuciones en Ajustes. El texto mostrado siempre coincide con los datos instalados |

## Decisiones de la fase 5 (al implementarla)

Tomadas el 12 de octubre de 2026, al implementar la fase.

| # | Decisión | Resultado | Motivo o consecuencia |
|---|---|---|---|
| F5-4 | Tendencia de peso | Una tendencia por día de calendario, calculada sobre todo el historial y recortada al rango del gráfico (mes, 3 meses o año). Con varios pesajes en un día cuenta el último | El rango no cambia la tendencia: el punto de hoy vale lo mismo en el gráfico de un mes que en el de un año |
| F5-5 | Semana | De lunes a domingo. Cada día se compara con su objetivo (`goalForDay`); los promedios de energía y macros son por día con registros, frente al promedio de los objetivos de esos días. La línea del gráfico es el objetivo del domingo | Un día sin registros no baja el promedio. Un promedio con algún día parcial se marca como parcial |
| F5-6 | Adherencia | La ventana de 7 o 30 días termina hoy, incluido. Un día completo sin registros, sin kcal o con kcal parciales cuenta fuera del rango. Sin días completos se muestra "Sin días completos", no 0 % | Un total parcial no permite afirmar que el día quedó dentro del ±10 % |
| F5-7 | Sugerencia de recalcular | Tendencia actual frente a `input_weight_kg` del objetivo vigente; aparece con un cambio estrictamente mayor que 2 % y lleva a `/goal` | La tendencia no reacciona al agua de un día. El objetivo guarda el peso con que se calculó desde la fase 2 |
| F5-8 | CSV del diario | Una fila por registro no borrado con fecha, comida, nombre, marca, origen, cantidad, unidad y los nueve nutrientes del registro para su cantidad. Encabezados, comidas y orígenes salen de `es-PE.json`. Hasta 4 decimales con punto, celdas vacías para `NULL`, comillas RFC 4180, líneas CRLF y BOM UTF-8 | Excel abre los acentos y no confunde el punto decimal. Un dato faltante nunca aparece como 0 |
| F5-9 | Respaldo | JSON con `format`, `schemaVersion` (número de migraciones), `exportedAt` y todas las filas de todas las tablas con los nombres de columna de SQLite, incluidas las borradas. La validación usa esquemas zod armados desde las columnas de Drizzle, sin `drizzle-zod`. Se restaura solo la misma versión del esquema, en una transacción. Antes se guarda una copia de los datos actuales en la carpeta de documentos de la app, que se puede compartir desde Ajustes | Una tabla o columna nueva queda cubierta sin tocar `backup.ts`, y la prueba de ida y vuelta falla si una tabla queda vacía. No hizo falta otra dependencia. `backup.ts` vive en `src/db/`; `diary-csv.ts` y `reminders.ts`, en `src/features/settings/` |
| F5-10 | Recordatorios | Desayuno 8:00, almuerzo 13:00, snacks 16:30, cena 19:30 y peso 7:30, todos apagados. El permiso se pide al encender uno, después de crear el canal `reminders`. Cada cambio cancela todo y vuelve a programar con el disparador `DAILY`; tras una restauración se aplican los del respaldo | En Android 13 el diálogo del permiso solo aparece si existe un canal. Programar todo de nuevo deja el teléfono igual a lo guardado |
| F5-11 | Agua | Una fila por toma, atajos de +250 ml y +500 ml en Hoy, y la meta entre 500 y 6 000 ml en Ajustes | "Deshacer" es el borrado lógico de esa toma |
| F5-13 | Quitar pesajes | Se puede quitar cualquier pesaje con "Deshacer", menos el único que quede | El perfil, el objetivo y los macros necesitan un peso actual; sin ninguno, sus pantallas no tendrían con qué calcular |
| F5-12 | Navegación | Pestañas Hoy · Progreso · Perfil. `/weight` y `/restore` se abren encima. La confirmación de la restauración es una página con un botón `dangerSolid`, nunca un diálogo | Regla de la guía: lo que no se puede deshacer se confirma en la página |

## Decisiones de las fases 6 y 7

Tomadas el 12 de octubre de 2026. F6-1 y F7-1 las aprobó el dueño al planificar; el resto se tomó al implementar.

| # | Decisión | Resultado | Motivo o consecuencia |
|---|---|---|---|
| F6-1 | Nutriente faltante en una receta propia | Si a algún ingrediente le falta un nutriente, la receta lo muestra como "Sin dato" | Nunca se subestima, y no hace falta guardar una marca de parcial en la receta ni en el diario |
| F6-2 | Recetas propias en `user.db` | `recipes` (nombre, porciones, peso final cocido) y `recipe_items` (referencia `origin` + `food_key` y cantidad en crudo en g o ml, sin copiar nombres ni valores). Los valores por 100 g se calculan al leer la receta, sobre el peso final cocido; el registro del diario guarda su copia, como siempre | No se copian datos de Open Food Facts fuera del diario y de `off_cache`. Una corrección del catálogo actualiza las recetas, pero no los registros ya guardados |
| F6-3 | Ingredientes | Del catálogo, de los alimentos propios y de Open Food Facts. Una receta no es ingrediente de otra. Un ingrediente que ya no existe deja la receta sin valores y lo dice | Evita ciclos y cálculos en cadena |
| F6-4 | Peso final cocido | Obligatorio en la parte 1. Con los factores de cocido de TAFERA (parte 2) se podrá estimar cuando no se conozca | No se estima nada sin una fuente |
| F6-5 | Recetas en la app | En la búsqueda van con los alimentos propios, en el bloque "Tus alimentos", y sin texto tienen su sección "Tus recetas". El detalle muestra los ingredientes, "1 porción" (peso cocido entre porciones) como atajo y "Editar receta" | Registrar una receta cuesta lo mismo que un alimento |
| F6-6 | Porciones personales | `saved_servings` para cualquier alimento, producto o receta: nombre y cantidad, guardados desde el detalle y quitados con "Deshacer" | Es la "porción personal" de la fase 6 ("mi plato de almuerzo") |
| F6-7 | Fuente en `dish_items.csv` | Lleva su columna `source`, como todos los archivos de `curated/` | La tabla de §10 no la mostraba, pero la regla dice que todos la llevan y el pipeline falla sin ella |
| F6-8 | Recetas estándar en `catalog.db` | `source` = `curated`, `source_id` = `dish-…`, `quality` = `recipe`. Valores por 100 g sobre el peso final cocido, sumando ingredientes de las TPCA por 100 g (una receta no lleva ingredientes por 100 ml, ni platos del grupo S); un valor que falta en un ingrediente falta en la receta, y un nutriente que la fuente deja sin cantidad (`missing_nutrients`: «sal yodada con moderación» deja el sodio sin dato, decidido con el dueño) también. Una porción "1 porción" con el peso cocido entre las porciones. `provenance` guarda la fuente, las porciones y el peso cocido, y la app muestra los ingredientes y la fuente | Mismo cálculo que las recetas propias (F6-1). La energía es la suma de las kcal declaradas de los ingredientes, no se recalcula con los macros. Si un ingrediente trae un valor completado con USDA, la receta lo anota en `provenance.completed` con los ingredientes de donde vino |
| F6-9 | Receta antes que su estimado | En la búsqueda, una receta estándar pasa justo antes de su estimado de menú (`related_source_id`) si el índice la ordenó después. La regla está en `catalog_db.py` y en `catalog-repository.ts`, con pruebas en los dos | Cumple el criterio de la fase sin alterar el resto del orden por relevancia |
| F6-10 | Completado con USDA | Solo para alimentos de las TPCA, no para platos del grupo S. Los nutrientes se eligen por su nombre en `nutrient.csv` de SR Legacy. El pipeline falla si el mapa pide un nutriente que las TPCA ya traen, si el `fdc_id` no existe o no tiene ese nutriente, si el alimento es por 100 ml, si una fila sigue pendiente de aprobación, o si el valor de USDA supera aquello de lo que forma parte en las TPCA (azúcares sobre los carbohidratos disponibles, o los totales si faltan; grasa saturada sobre la grasa; fibra sobre los carbohidratos totales). Cada valor queda en `provenance.completed` con su `fdc_id`, y el detalle lo dice. SR Legacy se descarga solo si `usda_map.csv` tiene filas | Nunca reemplaza un valor de las TPCA (§5); un cambio de numeración entre versiones no puede elegir otro nutriente; un valor que supera su total en las TPCA muestra que USDA describe otro alimento |
| F6-11 | Factores de cocción | `catalog.db` pasa al esquema 2 con `food_cooking_factors` (alimento, método, factor de cocido a crudo y fuente). La app los lee solo si la tabla existe, y en el detalle ofrece "Lo pesé ya cocido": el registro guarda el equivalente en crudo y lo dice. Mientras está activo, las porciones (que son cantidades en crudo) no se ofrecen como atajo. Para proponer el peso final de una receta, cada ingrediente con factor cuenta como crudo ÷ factor, y uno sin factor (aceite, sal, agua) cuenta su peso en crudo sin cambio. El peso se propone como estimado, dice qué ingredientes se tomaron sin cambio y la persona lo puede corregir. No se propone si hay un ingrediente en ml (F3-1). En la receta, "Estimar peso cocido" muestra la forma de cocción de cada ingrediente con factores ("Sin factor" por defecto, sin guardarla en `user.db`) y llena el peso con el estimado, que conserva sus decimales y se muestra redondeado. Escribir el peso deja de estimar. Lógica en `estimateCookedGrams` y `recipeCookedEstimate` (`recipe-calc.ts`). El método se elige con `CookingMethodPicker`: control segmentado con hasta tres métodos cortos, lista con radio si son más o largos («Sancochado (cabello de ángel)») | Un `catalog.db` anterior sigue funcionando. Decidido con el dueño: el peso solo cambia los valores por 100 g, no los de una porción, y el agua que se evapora queda a la vista para corregirla |
| F6-12 | Recetas estándar del CENAN | Medidas caseras a gramos con TAFERA (tabla I); peso cocido con la tabla II (F6-11); solo entran las recetas cuyas líneas con cantidad se convierten todas; la sal sin cantidad deja el sodio sin dato (`missing_nutrients`). Dos variantes en cada receta con arroz o quinua, taza de acero (preseleccionada) y taza de loza, como recetas completas: la búsqueda muestra la preseleccionada y el detalle permite cambiar. Una receta sin arroz ni quinua tiene una sola | Decidido con el dueño. El CENAN no dice qué taza usa y la de acero reproduce la energía que publica; cada variante con sus propios valores evita mezclar la composición de una con los gramos de la otra |
| F7-1 | Parámetros del gasto adaptativo | Los de `03-motor-calculo.md` §10 tal cual | Aprobado por el dueño |
| F7-2 | Ventana | Termina ayer, porque hoy todavía se está registrando. Abarca 28 días transcurridos, o menos si la tendencia empieza después; los días transcurridos separan la primera y la última tendencia de la ventana | Con menos de 21 no se calcula |
| F7-3 | Días y pesajes suficientes | Un día cuenta si está marcado completo y su energía no es parcial ni falta. Hacen falta el 80 % de los días de la ventana y, en promedio, 2 días con pesaje por semana: `ceil(2 × transcurridos / 7)`. Con menos de 21 días transcurridos, los mínimos se cuentan sobre 21. La pantalla dice qué falta y cuánto, con los mismos mínimos que usa el cálculo | Un día a medias arruina la estimación (03 §10). El promedio evita depender de cómo caen las semanas del calendario |
| F7-4 | Gasto anterior y objetivo nuevo | El gasto anterior es el del objetivo vigente. El objetivo nuevo conserva tipo, ritmo y modo de macros, usa el último pesaje y pasa por los límites de seguridad de 03 §6 sobre el gasto observado. `goals.tdee_source` (migración `0005_adaptive`) guarda si el gasto salió de la fórmula o de los datos, y Perfil lo explica. Mientras el objetivo vigente use un gasto adaptativo, cambiar los macros, el objetivo o los datos personales lo conserva (`keptTdee`); solo otra propuesta lo cambia | El motor sigue siendo el único que calcula objetivos |
| F7-5 | Cuándo se propone | Como máximo una vez por semana: 7 días después del inicio del objetivo vigente o del último rechazo (`settings.adaptive_rejected_on`). No se propone si el objetivo redondeado no cambia. Aceptar y rechazar se pueden deshacer | 03 §10: "Un cambio semanal no supera el 10 %"; la app nunca cambia el objetivo sin avisar |

## Fuentes

- [Expo SDK: versiones y requisitos](https://docs.expo.dev/versions/latest/)
- [Expo SDK 55: Nueva Arquitectura obligatoria](https://expo.dev/changelog/sdk-55)
- [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/)
- [Drizzle con expo-sqlite](https://orm.drizzle.team/docs/connect-expo-sqlite)
- [SQLite FTS5](https://www.sqlite.org/fts5.html)
- [expo-camera](https://docs.expo.dev/versions/latest/sdk/camera/)
- [Compilar un APK con EAS](https://docs.expo.dev/build-reference/apk/)
- [Compilaciones locales con EAS](https://docs.expo.dev/build-reference/local-builds/)
- [Precios de Expo EAS](https://expo.dev/pricing)
- [Plugin y habilidades de Expo para Claude Code](https://docs.expo.dev/skills/)
- [NativeWind: instalación](https://www.nativewind.dev/docs/getting-started/installation)
- [Expo Router: carpeta src](https://docs.expo.dev/router/reference/src-directory/)
- [Expo: Nueva Arquitectura](https://docs.expo.dev/guides/new-architecture/)
- [Expo SDK 58 beta](https://expo.dev/changelog/sdk-58-beta)
- [expo-sqlite en el SDK 57](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/)
- [expo-notifications en el SDK 57](https://docs.expo.dev/versions/v57.0.0/sdk/notifications/)
- [Expo: pruebas unitarias](https://docs.expo.dev/develop/unit-testing/)
- [Expo: ESLint y Prettier](https://docs.expo.dev/guides/using-eslint/)
- [React Native Testing Library: migración a la v14](https://oss.callstack.com/react-native-testing-library/docs/start/migration-v14)
- [Hermes: APIs de Intl](https://github.com/facebook/hermes/blob/main/doc/IntlAPIs.md)
- [Reanimated: compilar en Windows](https://docs.swmansion.com/react-native-reanimated/docs/guides/building-on-windows)
- [Precios de Supabase](https://supabase.com/pricing)
- [Búsqueda de texto en Firestore](https://firebase.google.com/docs/firestore/solutions/search)
- [react-native-health-connect](https://matinzd.github.io/react-native-health-connect/docs/get-started)
- [Fitia Premium](https://fitia.app/premium)
