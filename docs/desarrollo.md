# Desarrollo

Cómo instalar, ejecutar, probar y compilar AppFit en Windows. Los comandos se escriben en PowerShell desde `C:\dev\appfit`, salvo que se indique otra carpeta.

## Requisitos

| Herramienta | Versión | Para qué |
|---|---|---|
| Node.js | 22.13 o superior | Expo SDK 57 |
| Git for Windows | La actual | Repositorio y terminal Bash de Claude Code |
| Python | 3.12 o superior | Pipeline de datos |
| uv | 0.13 o superior | Entorno y dependencias del pipeline: `winget install --id=astral-sh.uv -e` |
| eas-cli | 24.12.1 o superior | Compilaciones en la nube: `npm install -g eas-cli` y `eas login` |
| Teléfono Android | Con "Instalar apps desconocidas" permitido para el navegador | Development build y APK |

El proyecto vive en `C:\dev\appfit`, fuera de OneDrive y sin espacios en la ruta (decisión F0-1 de `01-decisiones.md`).

## Instalación desde cero

```powershell
git clone <url-del-repositorio> C:\dev\appfit
cd C:\dev\appfit
npm install
uv sync --directory data-pipeline
```

`uv sync` crea `data-pipeline/.venv` con Python y pytest. `uv run` también lo hace la primera vez, así que este paso es opcional.

## Comandos del día a día

| Comando | Qué hace |
|---|---|
| `npm start` | Inicia Metro para la development build, con `APP_VARIANT=development` |
| `npm test` | Pruebas unitarias con Jest |
| `npm run test:watch` | Pruebas en modo observación |
| `npm run lint` | ESLint con las reglas de Prettier |
| `npm run format` | Aplica Prettier a todo el proyecto |
| `npx tsc --noEmit` | Verificación de tipos |
| `uv run --directory data-pipeline pytest` | Pruebas del pipeline, incluidas las de los archivos de `assets/db/` |
| `uv run --directory data-pipeline python -m pipeline.build_catalog` | Regenera `catalog.db`, `off.db` y `manifest.json` y los copia a `assets/db/` |

Antes de dar un cambio por terminado: `npm test`, `npm run lint`, `npx tsc --noEmit` y, si se tocó el pipeline, `uv run --directory data-pipeline pytest`.

Para comprobar que Metro empaqueta la app para Android sin compilar nada en la nube:

```powershell
npx cross-env APP_VARIANT=development npx expo export --platform android --no-bytecode
Remove-Item -Recurse -Force dist
```

`--no-bytecode` es necesario en este equipo (ver "Solución de problemas").

## Variantes de la app

`app.json` guarda la configuración común y `app.config.ts` cambia lo que depende de la variable `APP_VARIANT`:

| | Development build | APK de uso diario |
|---|---|---|
| `APP_VARIANT` | `development` | `preview` (o sin definir) |
| Nombre visible | AppFit Dev | AppFit |
| Identificador | `com.jeijei.appfit.dev` | `com.jeijei.appfit` |
| Esquema de enlaces | `appfit-dev` | `appfit` |
| Perfil de `eas.json` | `development` | `preview` |

Las dos conviven en el mismo teléfono sin reemplazarse. Para ver la configuración que resulta de cada una:

```powershell
npx cross-env APP_VARIANT=development npx expo config --type public
npx cross-env APP_VARIANT=preview npx expo config --type public
```

`APP_VARIANT=development expo start` no funciona en PowerShell, por eso los scripts de npm usan `cross-env`.

## Pipeline de datos

Vive en `data-pipeline/` y es un paquete de Python (`pipeline`) gestionado con uv. El detalle de fuentes, modelo y validaciones está en `02-datos-alimentos.md` §8 a §10.

```powershell
uv run --directory data-pipeline python -m pipeline.build_catalog              # desde la caché, ~2 s
uv run --directory data-pipeline python -m pipeline.build_catalog --refresh    # descarga todo de nuevo, ~6 min
```

- **Descargas**: las 24 páginas de la web de las TPCA (3 s de pausa entre una y otra) y el extracto peruano de Open Food Facts, que DuckDB saca del Parquet de Hugging Face (~5 min, ~375 MB transferidos). Quedan en `data-pipeline/raw/`, fuera de git; sin `--refresh` no se vuelve a pedir nada.
- **Salida**: `catalog.db`, `off.db`, `manifest.json` y `quality-report.md` en `data-pipeline/out/`. Solo si las siete validaciones pasan, los tres primeros se copian a `assets/db/`, que se versiona en git para que la app compile sin ejecutar el pipeline.
- **Determinismo**: los archivos no llevan fechas de generación y su versión es un hash del contenido. Regenerar con los mismos datos no produce cambios en git, y la app solo vuelve a copiar una base cuando su versión cambia.
- **Revisar el reporte** después de cada generación: coberturas, incoherencias energéticas, duplicados, platos de alta variabilidad, productos excluidos y la lista de los 567 platos del grupo S.

### La muestra de control (`data-pipeline/tests/golden_tpca.csv`)

Es la única verificación independiente del pipeline, por eso se llena a mano y nunca la genera Claude Code.

1. Abre el PDF de las TPCA, 11.ª edición (enlace en `02-datos-alimentos.md`, "Fuentes"). La tabla principal está en las páginas 16 a 104.
2. Elige 30 alimentos de grupos distintos. Conviene incluir alguno con "•" (sin dato).
3. Copia una fila por alimento con estas columnas: `source_id, name, energy_kcal, protein_g, fat_g, carbs_total_g, carbs_avail_g, fiber_g, sodium_mg`. El código va sin espacio (`A3`, no `A 3`), los números con punto decimal tal como están impresos, y el "•" se deja vacío. Ejemplo: `A3,Arroz blanco corriente,358,7.8,0.7,77.6,,,19`.
4. Ejecuta `build_catalog` sin `--skip-golden`. Si un valor no coincide, el error dice el código, la columna y los dos valores.

Mientras el archivo tenga menos de 30 filas, `build_catalog` falla sin copiar nada, salvo con `--skip-golden`. La prueba de pytest que compara la muestra con el `catalog.db` versionado se salta, con aviso, mientras el archivo esté vacío.

## Datos del usuario (`user.db`)

`user.db` es la base de lectura y escritura del teléfono: perfil, objetivos, pesos, ajustes y, desde la fase 3, el diario, los alimentos propios, los favoritos y la marca de día completo. La fase 4 agregó `off_cache` (respuestas de la API de Open Food Facts) y las columnas de etiqueta de los productos propios, y la fase 5, `water_log`. Se maneja con Drizzle (`src/db/schema.ts`) y sus migraciones viven en `src/db/migrations/`, generadas por drizzle-kit y aplicadas al arrancar la app.

Para cambiar el esquema:

1. Edita `src/db/schema.ts`. Toda tabla lleva `id` UUID, `created_at`, `updated_at` y `deleted_at`, y los borrados son lógicos.
2. Ejecuta `npx drizzle-kit generate --name <cambio>`. Revisa el `.sql` generado: una migración vacía hace caer la app.
3. Las pruebas de los repositorios (`src/db/user-repository.test.ts` y `src/db/diary-repository.test.ts`) aplican las mismas migraciones a una base en memoria con `better-sqlite3`.

Las pruebas que leen `catalog.db` u `off.db` usan una copia temporal del archivo de `assets/db/` (`copyOfBundledDb` en `src/db/testing/async-sqlite.ts`), así que pueden modificarla sin tocar el original.

## Tema y tokens

Los colores, tamaños y sombras salen de `docs/estilos/tokens.json`. Si cambia, ejecuta `npm run theme` para regenerar `src/theme/tokens.generated.ts`; `npm test` falla mientras estén desincronizados. Ese archivo no se edita a mano.

## Compilaciones con EAS

El plan gratuito da **15 compilaciones de Android al mes**, en una cola que en horas pico puede pasar de 90 minutos. Claude Code no lanza compilaciones sin avisar.

| Perfil | Comando | Resultado |
|---|---|---|
| `development` | `eas build -p android --profile development` | Development build (AppFit Dev). Carga el JavaScript desde Metro en tu PC |
| `preview` | `eas build -p android --profile preview` | APK (AppFit) con el JavaScript empaquetado. Funciona sin la PC |

Cuándo hay que compilar de nuevo la development build:

- Al agregar o quitar un paquete con código nativo (por ejemplo `expo-camera`).
- Ejemplo: en la fase 2 se agregaron `react-native-svg` y `expo-crypto`, y la development build se volvió a compilar (11 de octubre de 2026). Una build anterior a eso falla al abrir.
- La fase 4 agregó `expo-camera` y la fase 5 agrega sus propios paquetes nativos: después de la fase 5 hace falta **una** development build nueva para las dos. Una build anterior puede fallar al abrir, porque le faltan esos módulos nativos.
- Al cambiar configuración nativa: identificador, nombre, esquema, ícono, splash, plugins o permisos en `app.json` o `app.config.ts`.

No hace falta compilar al cambiar TypeScript, textos, estilos ni los archivos de `assets/db/` (`catalog.db`, `off.db`, `manifest.json`): Metro los sirve, y la app vuelve a copiar una base cuando cambia su versión.

La primera compilación pregunta si EAS genera el keystore de Android: responde que sí. Después, descárgalo con `eas credentials -p android` (opción del keystore) y guárdalo fuera del repositorio. Un APK firmado con otra clave no se instala encima del anterior.

El proyecto de EAS es `@dracoos98/appfit`, enlazado con `eas init`, que escribió el `projectId` en `app.json`.

`eas.json` fija en el perfil `base` la misma versión de Node que el equipo (24.11.1, con npm 11.6.2), porque EAS instala las dependencias con `npm ci` y el lockfile debe validarse con el mismo npm que lo generó (decisión F0-7). Si actualizas Node en el equipo, cambia también esa versión. Para comprobar que el lockfile pasa con el npm de EAS sin gastar una compilación, copia `package.json` y `package-lock.json` a una carpeta vacía y ejecuta ahí `npm ci --dry-run --ignore-scripts`.

## Instalar la development build en el teléfono

1. Lanza `eas build -p android --profile development` y espera a que termine.
2. En el teléfono, abre el enlace de la compilación (o escanea el QR que muestra la terminal o la página de expo.dev) y descarga el APK.
3. Si Android lo pide, permite "Instalar apps desconocidas" para el navegador que usaste.
4. Instala "AppFit Dev".

## Conectar la development build con Metro

1. El teléfono y la PC deben estar en la misma red Wi-Fi.
2. En la PC: `npm start`. La primera vez, Windows pregunta si permite que Node.js use la red: marca **Redes privadas**.
3. Abre AppFit Dev. El lanzador muestra el servidor de tu PC; tócalo. Si no aparece, usa "Scan QR code" y escanea el QR de la terminal, o escribe a mano la dirección `http://<IP-de-tu-PC>:8081`.
4. La primera carga tarda porque Metro empaqueta todo. Después, cada cambio guardado se ve al instante.

En la terminal de Metro, `r` recarga la app y `m` abre el menú de desarrollo. En el teléfono, el menú se abre agitándolo.

## Solución de problemas

**El teléfono no encuentra el servidor de Metro.**
Comprueba que ambos estén en la misma Wi-Fi y que la red de Windows sea "Privada". Revisa que el Firewall de Windows permita Node.js en redes privadas (Configuración → Privacidad y seguridad → Seguridad de Windows → Firewall y protección de red → Permitir una aplicación a través del firewall). Algunas redes de oficina o de hotel aíslan los dispositivos entre sí: en ese caso usa el túnel.

**Conexión por túnel.** `npm start -- --tunnel` agrega `--tunnel` al script, de modo que conserva `APP_VARIANT=development`. La primera vez pide instalar `@expo/ngrok`. Es más lento que la red local, pero funciona aunque la red bloquee la conexión directa.

**`expo export` falla con "Failed to generate Hermes bytecode" y "spawn UNKNOWN".**
Una directiva de Control de aplicaciones de Windows bloquea `node_modules\hermes-compiler\hermesc\win64-bin\hermesc.exe`. Usa `--no-bytecode`, que comprueba el empaquetado igual. No afecta a `npm start` ni a las compilaciones de EAS, que corren en Linux.

**`uv` no se reconoce en la terminal de VS Code.**
VS Code conserva el `PATH` de cuando se abrió. Ciérralo por completo y vuelve a abrirlo después de instalar uv.

**La compilación de EAS falla en "Install dependencies" con `npm ci` y "Missing: … from lock file".**
El npm de EAS no coincide con el que generó `package-lock.json`. Revisa que `"node"` en `eas.json` sea la versión de `node --version` en tu equipo. Los logs completos se ven en la página de la compilación en expo.dev.

**`build_catalog --refresh` falla al descargar Open Food Facts con HTTP 429.**
Hugging Face limita las solicitudes a su URL `/resolve/` (3 000 cada 5 minutos). El pipeline la resuelve una sola vez; si aun así aparece, espera 5 minutos y vuelve a intentar. El extracto anterior sigue en `raw/off/` mientras no termine uno nuevo.

**`npm install` falla con `ERESOLVE` y `react-dom`.**
`react-dom` debe seguir en `package.json` con la misma versión que `react` (decisión F0-6). Si se borró, reinstálalo con `npx expo install react-dom`.

**`tsc` dice que una ruta nueva (`'/today'`, `'/food'`) no es asignable.**
Las rutas tipadas salen de `.expo/types/router.d.ts`, que Expo genera al iniciar Metro. Después de crear un archivo en `src/app/`, ejecuta `npm start` una vez (puedes cerrarlo apenas arranque) y vuelve a correr `npx tsc --noEmit`.

**`npx expo install` falla con "HTTP Proxy Network Error: Forbidden".**
Pasa en entornos sin acceso a `expo.dev`, como las sesiones de Claude Code en la nube. `EXPO_OFFLINE=1 npx expo install <paquete>` (en PowerShell, `$env:EXPO_OFFLINE=1` antes) toma la versión de `node_modules/expo/bundledNativeModules.json`, la misma tabla del SDK, y no consulta la red.

**Regenerar el catálogo desde una sesión de Claude Code en la nube.**
El entorno necesita estos dominios: `tablasperuanas.ins.gob.pe` (responde con el `User-Agent` del pipeline), `huggingface.co` y el host al que redirige la descarga del Parquet, `fdc.nal.usda.gov` (SR Legacy), `repositorio.ins.gob.pe` (TAFERA; `lamejorreceta.ins.gob.pe` corta la conexión) y `www.gob.pe` con `cdn.www.gob.pe` (recetarios del CENAN). Un cambio de dominios se aplica a las sesiones nuevas. El proxy no deja pasar HTTP plano: si DuckDB no puede instalar `httpfs`, baja la extensión por HTTPS y descomprímela en `~/.duckdb/extensions/<versión>/linux_amd64/`. Tampoco deja subir etiquetas: se crean en la nube y se suben desde la PC.

**Modo avión y "Metro desconectado".**
Con la development build, el JavaScript llega desde Metro. Si se corta la red, la app ya cargada sigue funcionando y la búsqueda responde, porque la base está en el teléfono. El aviso de que Metro se desconectó es normal. No recargues la app sin conexión: la development build necesita Metro para volver a cargar. El APK `preview` no tiene esa limitación.

## Pruebas en el teléfono de las fases 3, 4 y 5

El dueño decidió hacerlas juntas, al terminar la fase 5. Antes:

- Compila la development build nueva, que trae los paquetes nativos de las fases 4 y 5: `eas build -p android --profile development` (gasta 1 de las 15 compilaciones del mes). Instálala con los pasos de "Instalar la development build en el teléfono".
- Inicia Metro con `npm start` y abre AppFit Dev.

Los valores salen del catálogo real. Ten a mano diez productos envasados de la despensa.

### Fase 3 · Diario

1. **Arranque.** Abre AppFit Dev. Debe abrir en **Hoy**, con la barra oscura flotante abajo (Hoy, Progreso y Perfil). Toca **Perfil** y vuelve a **Hoy**.
2. **Cuatro toques.** En Almuerzo toca **Agregar** (1), escribe `lomo saltado`, toca **Lomo saltado con arroz** (2), toca el atajo **150 g** (3) y **Agregar a Almuerzo** (4). Vuelves a Hoy con la barra "Se agregó… · Deshacer".
3. **Grupo S.** Abre de nuevo Lomo saltado con arroz desde la búsqueda: etiqueta **Estimado de menú** y "Entre 147 y 189 kcal por 100 g según el local donde se midió". Busca `caldo de mote`: además, "Varía mucho entre locales".
4. **Día de prueba sumado a mano.** Borra lo del paso 2 (tócalo en Hoy → **Quitar del diario**) y registra:
   - Desayuno: **Avena, hojuela cocida**, 250 g (escríbelo en Cantidad) → 135 kcal.
   - Almuerzo: **Lomo saltado con arroz**, 350 g → 564 kcal.
   - Snacks: busca `inca kola` y elige **Inca Kola** (Continental Food & Beverage, bloque "Productos envasados"), 500 ml → 197 kcal. En la lista y en el detalle se ve la atribución de Open Food Facts con "Ver la licencia".
   - Cena: **Agregar** → **Ingreso rápido** → 300 kcal, sin macros.

   Hoy debe mostrar **1,196** kcal consumidas, y proteína 21 g, grasa 26 g y carbohidratos 157 g, los tres con la nota **Parcial** (el ingreso rápido no trae macros), más la explicación debajo.
5. **Sin dato.** Abre **Arroz blanco corriente**: Fibra dice "Sin dato", no 0.
6. **Editar y deshacer.** Toca el lomo saltado en Hoy, cambia a 200 g y la comida a Cena, **Guardar cambios**: se mueve y el total baja. Ábrelo otra vez, **Quitar del diario** y toca **Deshacer** antes de 6 segundos: vuelve.
7. **Navegar y copiar.** Toca la flecha **‹** para ir a ayer (vacío): aparece **Ir a hoy**. Vuelve a hoy, ve a mañana con **›** y toca **Copiar el día anterior**: se copian los cuatro registros; **Deshacer** los quita. En mañana, en Cena, **Copiar de otro día** → elige **Hoy**: se copian el lomo saltado y el ingreso rápido.
8. **Favoritos y alimento propio.** En el detalle de un alimento toca la estrella; al abrir Buscar sin escribir aparece en **Favoritos**, y lo que registraste aparece en **Recientes**. Toca **Crear alimento propio**, ponle nombre y 250 en Proteína: dice que no puede pasar de 100 g. Corrígelo, guarda y agrégalo desde el detalle que se abre.
9. **Día completo.** Activa **Día completo** al final de Hoy, cambia de día y vuelve: sigue activado.
10. **Temas.** Repite una pantalla en tema oscuro (Perfil → ícono de Ajustes → Apariencia; desde la fase 4 la apariencia está en Ajustes) y revisa que la barra y los textos se lean bien.

### Fase 4 · Código de barras y productos

11. **Permiso.** Hoy → **Agregar** en Snacks → **Escanear código**. Android pide el permiso de la cámara, sin micrófono. Niégalo: la pantalla explica para qué es y ofrece **Permitir la cámara**. Niégalo otra vez (o elige "No volver a preguntar"): aparece **Abrir ajustes**, que lleva a los permisos de AppFit Dev. Concédelo allí y vuelve.
12. **Escanear.** Apunta a un código de barras: se lee una sola vez y abre el detalle. Vuelve a Buscar y repite con los diez productos. Cada uno se encuentra o lleva a "Crear producto desde la etiqueta" con el código ya escrito. Anota cuáles vinieron de Open Food Facts por internet: la segunda vez abren al instante, desde la caché.
13. **Escribir el código.** En Escanear, toca **Escribir el código** y prueba:
   - `7750236173896` (Inca Kola 500 ml, menos calorías): Advertencias dice "No supera ningún límite de la ley de octógonos".
   - `04998606` (Inca Kola, EAN-8): octógono **ALTO EN AZÚCAR** (11 g por 100 ml) y "Sin datos para calcular: grasas saturadas".
   - `0041789002984` (ramen Maruchan): sin octógonos, porque es un producto para preparar.
   - `7750182002364` (último dígito mal): "Revisa el código".
14. **Sin conexión.** Activa el modo avión (Metro sigue abierto si ya cargó; no recargues). Escanea un producto de `off.db` o de la caché: se abre igual. Escanea uno nuevo: dice "Sin conexión" y ofrece crearlo. Desactiva el modo avión.
15. **Producto desde la etiqueta, por porción.** Con un código que no se encontró, toca **Crear producto desde la etiqueta**. Elige **Valores por → Porción**, **Gramos**, tamaño `30`, y copia la tabla por porción de la etiqueta. Guarda: el detalle muestra los valores por 100 g (el triple de los de 30 g, más o menos), el atajo **Porción de la etiqueta · 30 g** y la cantidad empieza en 30 g. Si la etiqueta trae sodio, azúcar y grasas saturadas, revisa los octógonos.
16. **Encontrarlo de nuevo.** Vuelve a escanear ese mismo producto: abre tu producto ("Alimento propio"). Busca su nombre en Buscar: aparece en **Tus alimentos**. Crea otro producto con el mismo código: dice "Ya tienes otro producto con este código".
17. **Sin tabla nutricional.** Crea un producto, activa **El envase no trae la tabla nutricional**, toca **Elegir alimento parecido**, busca `pan` y elige uno. Guarda: el detalle dice "Valores de «…» (Tabla del INS): el envase no trae tabla nutricional." y no muestra octógonos.
18. **Ajustes y Acerca de.** Perfil → ícono de **Ajustes** (arriba a la derecha): Apariencia funciona como antes. **Acerca de AppFit** muestra la versión, el aviso de estimaciones, la cita completa de las TPCA con autores e ISBN, la atribución de Open Food Facts con la fecha de los datos y los enlaces, que abren el navegador.
19. **Temas.** Revisa el escáner, el formulario y los octógonos en tema oscuro.

### Fase 5 · Seguimiento

20. **Pestaña Progreso.** La barra de abajo muestra Hoy, Progreso y Perfil. En **Progreso**, el gráfico de peso muestra la tendencia (línea) y tus pesajes (puntos), con la tendencia grande a la derecha del título, la unidad `kg` sobre el eje, como mucho tres líneas de cuadrícula y tres fechas abajo. Cambia **Mes · 3 meses · Año**.
21. **Registrar peso.** Toca **Registrar peso**, **Cambiar fecha**, elige ayer en el calendario de Android y escribe `79,5`. **Guardar peso** vuelve a Progreso con "Se guardó 79.5 kg · Deshacer". El día de mañana no se puede elegir.
22. **Quitar y deshacer.** En **Últimos pesajes**, toca **Quitar** en el que acabas de agregar y luego **Deshacer**: vuelve.
23. **Sugerencia de recalcular.** Registra `60` kg (o un 10 % menos que tu peso del objetivo) en tres días pasados distintos. Aparece "Tu peso cambió: …" con **Recalcular objetivo**, que abre la pantalla del objetivo. Quita esos pesajes después.
24. **Semana y adherencia.** Con registros en varios días de esta semana, la sección **Semana** muestra una barra por día y la línea punteada del objetivo con su etiqueta; un día con un alimento sin kcal se ve con contorno. Los promedios dicen "Objetivo …" y "Parcial" cuando corresponde. Usa **‹** para ir a la semana anterior. Marca dos días como completos en Hoy: **Adherencia** muestra el porcentaje y "2 de 2 días completos" (o los que estén dentro del ±10 %).
25. **Agua.** En Hoy, el panel **Agua** dice "0 de 2,000 ml". Toca **+250 ml** y **+500 ml**: "750 de 2,000 ml". **Deshacer** quita la última toma. En Perfil → Ajustes → **Meta de agua** guarda `2500` y vuelve a Hoy: dice "de 2,500 ml".
26. **Recordatorios (Android 13 o superior).** En Ajustes, enciende **Almuerzo**: Android pide permiso para las notificaciones; concédelo. Toca **Cambiar hora** y pon una hora dos o tres minutos más tarde. Cierra la app y espera: el recordatorio puede tardar hasta una hora, nunca llega antes. Reinicia el teléfono y comprueba que al día siguiente vuelve a llegar. Si niegas el permiso, el interruptor queda apagado y aparece **Abrir ajustes del teléfono**.
27. **Respaldo.** En Ajustes → **Guardar respaldo**, compártelo a tu correo o a Drive. **Exportar diario (CSV)** y ábrelo en Excel o en Hojas de cálculo: los acentos se leen bien, los datos que faltan son celdas vacías y los decimales usan punto.
28. **Restaurar en una instalación limpia.** Desinstala AppFit Dev, vuelve a instalar la development build y completa el onboarding con cualquier dato. En Ajustes → **Restaurar respaldo**, elige el archivo del paso anterior: la página muestra la fecha del respaldo y cuántos registros trae de cada cosa. **Reemplazar mis datos con este respaldo** termina en "Listo: se restauró el respaldo". Revisa Hoy, Progreso, tus alimentos propios, favoritos, la apariencia y los recordatorios: todo vuelve. En Ajustes aparece **Compartir la copia anterior a la última restauración**.
29. **Archivo equivocado.** **Restaurar respaldo** con una foto o un PDF dice "Ese archivo no es un respaldo de AppFit" y no cambia nada.
30. **Temas.** Revisa Progreso, los gráficos, el panel de agua, Ajustes y la página de restaurar en tema oscuro.

## Pruebas en el teléfono de las fases 6 y 7

Con la development build de las fases 4 y 5 (las fases 6 y 7 no agregan paquetes nativos) y `npm start`. La app copia el `catalog.db` nuevo (versión 4588c2188c0a) al abrirse, porque cambió su versión en `manifest.json`. Los pasos 10 a 16 cubren la parte de datos de la fase 6.

1. **Receta propia.** Buscar → **Crear receta**. Nombre `Arroz con pollo de prueba`, 4 porciones, peso final cocido `1800`. **Agregar ingrediente** → busca `arroz` → elige uno y escribe `400` g; agrega otro ingrediente y escribe su cantidad. "Valores calculados" muestra las kcal por 100 g y por porción de 450 g. **Guardar receta** abre su detalle con la etiqueta **Receta propia**, los ingredientes y el atajo **1 porción · 450 g**.
2. **Comprobar el cálculo.** Con las kcal por 100 g de cada ingrediente (ábrelos desde Buscar), suma `kcal × gramos / 100` de todos y divide entre 18 (1,800 g / 100): debe dar lo mismo que la receta.
3. **Registrar y editar.** Agrega la receta al almuerzo con **1 porción**. Vuelve a abrirla, **Editar receta**, cambia el peso cocido a `2000` y guarda: los valores bajan, y el registro del almuerzo no cambia.
4. **Sin dato.** Agrega a una receta un ingrediente sin fibra (por ejemplo un producto propio sin ese campo): la fibra de la receta dice "Sin dato".
5. **Buscar la receta.** Sin escribir nada, Buscar muestra **Tus recetas**; al escribir su nombre aparece en **Tus alimentos**.
6. **Porción personal.** En el detalle de un alimento escribe `380` y toca **Guardar 380 g como porción**, ponle `Mi plato` y guarda: aparece como atajo y en **Tus porciones**. **Quitar** y **Deshacer** funcionan.
7. **Eliminar receta.** **Editar receta** → **Eliminar receta** vuelve a Hoy con "Deshacer".
8. **Gasto adaptativo sin datos.** En Progreso, la sección **Ajuste con tus datos** dice qué falta; **Ver el cálculo** muestra cuántos días con tendencia, días completos y pesajes hay y cuántos hacen falta.
9. **Propuesta.** Después de 3 o 4 semanas de uso real, con casi todos los días marcados como completos y 2 pesajes por semana, Progreso dice "Hay un ajuste propuesto". **Ver la propuesta** explica cada paso; **Aceptar el nuevo objetivo** lo guarda (Perfil explica el GET "estimado con lo que registraste") y **Deshacer** lo revierte. **Mantener mi objetivo** no vuelve a proponer nada durante una semana.
10. **Porciones de TAFERA.** Busca `arroz blanco corriente`: el detalle ofrece **Taza de acero al ras · 203.8 g**, **Taza loza al ras · 281.8 g** y las demás medidas. En `trucha` aparece **Unidad (trucha pequeña), filete**.
11. **Lo pesé ya cocido.** En `arroz blanco corriente` enciende **Lo pesé ya cocido**: aparecen Sancochado, Graneado, Panetela y Tostado como lista con radio (son cuatro). Elige **Graneado** con `200` g: dice que equivale a 86 g en crudo (200 × 0.43) y cita TAFERA, p. 76.
12. **Estimar el peso de una receta propia.** En **Crear receta**, agrega `arroz blanco corriente` con `300` g y aceite con `20` g. Toca **Estimar peso cocido**, elige **Graneado** en el arroz: el peso final dice 718 g (300 / 0.43 + 20) y nombra el aceite entre los que cuentan crudos.
13. **Receta estándar.** Busca `lomo saltado`: **Lomo saltado con arroz y papa frita** aparece justo antes de **Lomo saltado con arroz** (estimado de menú), y la variante con taza de loza no aparece. En su detalle: la fuente (CENAN Huancavelica 2024, p. 26), los ingredientes en gramos, **1 porción · 374.4 g** y el sodio como "Sin dato".
14. **Taza de la receta.** En ese detalle, **Taza de la receta** marca **Taza de acero**. Toca **Taza de loza**: se abre la variante, **1 porción · 431.1 g**, con más kcal por porción. Agrégala al almuerzo: el registro dice "(taza de loza)".
15. **Las otras recetas.** Busca `chanfainita`: **Chanfainita con arroz** sin etiqueta (la receta, CENAN Arequipa 2024, p. 26, **1 porción · 385.4 g**) aparece antes de **Chanfainita con arroz** con la etiqueta **Estimado de menú**. Busca `tallarin con corazon`: **Tallarín con corazón de pollo y camote** no muestra **Taza de la receta**, porque no lleva arroz, y dice **1 porción · 667.6 g**.
16. **Completado con USDA.** Busca `lentejas grandes`: **Azúcares** y **Grasa saturada** tienen valor, y la ficha dice "Completado con USDA FoodData Central (SR Legacy, dominio público): azúcares, grasa saturada." En `papa blanca` siguen como "Sin dato" (no tiene equivalente aprobado). En **Lenteja con pollo mechado y arroz** la nota nombra la fibra y la grasa saturada, y los azúcares dicen "Sin dato" porque el tomate no los tiene.
