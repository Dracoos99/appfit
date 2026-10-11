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
| `uv run --directory data-pipeline pytest` | Pruebas del pipeline, incluida la del índice FTS5 |
| `uv run --directory data-pipeline python -m pipeline.build_search_demo` | Regenera `assets/db/search-demo.db` |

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

Vive en `data-pipeline/` y es un paquete de Python (`pipeline`) gestionado con uv. Escribe en `data-pipeline/out/`, valida lo generado y solo entonces copia los archivos a `assets/db/`, que se versiona en git para que la app compile sin ejecutar el pipeline.

En la fase 0 solo existe `build_search_demo`, que genera la base de la prueba técnica: 20 nombres de alimentos con su grupo, sin valores nutricionales, y un índice FTS5 con `unicode61 remove_diacritics 2`. La prueba `test_committed_asset_is_up_to_date` falla si se cambia la lista y no se regenera el archivo. En la fase 1 se reemplaza por `build_catalog`.

## Compilaciones con EAS

El plan gratuito da **15 compilaciones de Android al mes**, en una cola que en horas pico puede pasar de 90 minutos. Claude Code no lanza compilaciones sin avisar.

| Perfil | Comando | Resultado |
|---|---|---|
| `development` | `eas build -p android --profile development` | Development build (AppFit Dev). Carga el JavaScript desde Metro en tu PC |
| `preview` | `eas build -p android --profile preview` | APK (AppFit) con el JavaScript empaquetado. Funciona sin la PC |

Cuándo hay que compilar de nuevo la development build:

- Al agregar o quitar un paquete con código nativo (por ejemplo `expo-camera`).
- Al cambiar configuración nativa: identificador, nombre, esquema, ícono, splash, plugins o permisos en `app.json` o `app.config.ts`.

No hace falta compilar al cambiar TypeScript, textos, estilos ni `assets/db/search-demo.db`: Metro los sirve.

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

**`npm install` falla con `ERESOLVE` y `react-dom`.**
`react-dom` debe seguir en `package.json` con la misma versión que `react` (decisión F0-6). Si se borró, reinstálalo con `npx expo install react-dom`.

**Modo avión y "Metro desconectado".**
Con la development build, el JavaScript llega desde Metro. Si se corta la red, la app ya cargada sigue funcionando y la búsqueda responde, porque la base está en el teléfono. El aviso de que Metro se desconectó es normal. No recargues la app sin conexión: la development build necesita Metro para volver a cargar. El APK `preview` no tiene esa limitación.
