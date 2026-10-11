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
| Base | `expo` 57 (React Native 0.86, React 19.2) | La Nueva Arquitectura es obligatoria desde SDK 55 |
| Navegación | `expo-router` | Viene en la plantilla por defecto |
| Base de datos | `expo-sqlite` | FTS5 activado por defecto; permite abrir una base precargada desde los assets |
| ORM | `drizzle-orm` 0.45.x + `drizzle-kit` | Para la base del usuario y sus migraciones. La versión 1.0 sigue en RC |
| Búsqueda | FTS5 con SQL directo | Drizzle no documenta tablas virtuales FTS5 |
| Estado de interfaz | `zustand` | Los datos se leen de SQLite con consultas reactivas |
| Formularios | `react-hook-form` + `zod` | Validación de perfil y de alimentos propios |
| Estilos | `nativewind` 4.2.x (Tailwind 3) | Ver decisión abierta A2 |
| Gráficos | `victory-native` (Skia) | Alternativa más simple: `react-native-gifted-charts` |
| Escáner | `expo-camera` (`CameraView`) | Lee EAN-13, EAN-8 y UPC |
| Recordatorios | `expo-notifications` | Notificaciones locales programadas |
| Respaldo | `expo-file-system`, `expo-sharing` y `expo-document-picker` | Respaldo en JSON, restauración y exportación a CSV |
| Fechas | `date-fns` | |
| Textos | `i18next` + `react-i18next` | Español de Perú como único idioma al inicio |
| Pruebas | `jest-expo` + React Native Testing Library | Maestro para pruebas de extremo a extremo más adelante |
| Calidad | ESLint (`eslint-config-expo`) + Prettier | `npx expo lint` genera la configuración |
| Pipeline de datos | Python 3.12+ con `uv`, `pandas`, `duckdb` | Carpeta separada dentro del mismo repositorio |

Regla práctica: instala los paquetes de Expo con `npx expo install <paquete>`, que elige la versión compatible con el SDK. Instalar la última versión de npm de Reanimated, Skia o gesture-handler rompe la compatibilidad.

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
- **APK con EAS Build**: perfil `preview` con `"android": { "buildType": "apk" }` y el comando `eas build -p android --profile preview`. El plan gratuito da 15 compilaciones de Android al mes con cola de baja prioridad. Los cambios que solo tocan JavaScript no necesitan compilar de nuevo.
- **Alternativa local**: `npx expo prebuild` y luego Gradle (`:app:assembleRelease`) con Android Studio y JDK 17. Tu computadora usa Windows, y `eas build --local` no tiene soporte oficial en ese sistema, así que la vía local es Gradle directo.
- **Firma**: respalda el keystore (`eas credentials`). Un APK firmado con otra clave no se instala encima del anterior y obliga a desinstalar, con pérdida de datos.

## 5. Idioma y convenciones

- Interfaz en español de Perú, con los textos en archivos de traducción.
- Código, nombres de tablas y commits en inglés. Documentación del proyecto en español.
- Unidades internas: gramos, mililitros, kilocalorías, kilogramos y centímetros. Valores nutricionales siempre por 100 g o 100 ml, más una tabla de porciones.

## 6. Salud, seguridad y privacidad

- La app da estimaciones, no consejo médico. Se muestra un aviso en el onboarding y en la pantalla de objetivos.
- Límites de seguridad en el cálculo: mínimo de calorías, tope de déficit, bloqueo del déficit con bajo peso y solo mantenimiento para menores de 18 años. El detalle está en `03-motor-calculo.md`.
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

## Decisiones abiertas

Resuélvelas antes del primer prompt. Cada una tiene un valor por defecto que se usará si no decides otra cosa.

| # | Decisión | Por defecto | Qué cambia |
|---|---|---|---|
| A1 | Nombre de la app e identificador del paquete | `app-calorias`, `com.jose.appcalorias` | El identificador no se puede cambiar sin reinstalar |
| A2 | Kit de interfaz | NativeWind (diseño propio con Tailwind) | React Native Paper da componentes Material ya hechos y avanza más rápido, con un aspecto menos propio |
| A3 | Compilar en la nube o en local | EAS Build en la nube | La vía local exige instalar Android Studio y JDK 17, pero no tiene cuota mensual |
| A4 | Teléfono de pruebas | Un Android físico con depuración USB | Sin teléfono hay que usar el emulador de Android Studio |
| A5 | Escribir al INS/CENAN para confirmar la reutilización de datos | Sí, antes de compartir el APK con otras personas | Ver `02-datos-alimentos.md`, sección de licencias |
| A6 | Comidas del día | Desayuno, almuerzo, cena y snacks, editables | Solo afecta a la pantalla del diario |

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
- [Precios de Supabase](https://supabase.com/pricing)
- [Búsqueda de texto en Firestore](https://firebase.google.com/docs/firestore/solutions/search)
- [react-native-health-connect](https://matinzd.github.io/react-native-health-connect/docs/get-started)
- [Fitia Premium](https://fitia.app/premium)
