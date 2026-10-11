# Prompts para Claude Code

Guía de uso con Claude Code en VS Code: qué preparar, cómo trabajar y un prompt por fase listo para copiar. Los prompts suponen que `CLAUDE.md` y la carpeta `docs/` están en la raíz del proyecto.

## Antes del primer prompt

Tu computadora usa Windows, así que los pasos están pensados para ese sistema.

| # | Qué | Detalle |
|---|---|---|
| 1 | Acceso a Claude Code | Requiere un plan de pago de Claude (Pro, Max, Team o Enterprise) o una cuenta de Claude Console. El plan gratuito no lo incluye |
| 2 | VS Code 1.94 o superior | Instala la extensión "Claude Code" desde la vista de extensiones |
| 3 | Git for Windows | Obligatorio para este flujo: cada fase termina en un commit, y la herramienta Bash de Claude Code lo usa |
| 4 | Node.js 22.13 o superior | Requisito de Expo SDK 57 |
| 5 | Python 3.12 o superior y `uv` | Para el pipeline de datos |
| 6 | Cuenta de Expo y `eas-cli` | `npm install -g eas-cli` y luego `eas login` |
| 7 | Teléfono Android | Con las opciones de desarrollador y la depuración USB activadas |
| 8 | Android Studio y JDK 17 | Opcional al inicio. Necesario para el emulador y para compilar en local |
| 9 | Plugin de Expo para Claude Code | Agrega habilidades de Expo y su servidor MCP. La extensión de VS Code no admite `/plugin`, así que se instala desde PowerShell con la versión de terminal (`npm install -g @anthropic-ai/claude-code`): `claude plugin marketplace add anthropics/claude-plugins-official` y luego `claude plugin install expo@claude-plugins-official`. Se carga en la siguiente sesión |

Después:

1. Crea la carpeta del proyecto, copia el kit y ejecuta `git init`.
2. Resuelve las decisiones abiertas de `docs/01-decisiones.md` y anota tus respuestas en ese mismo archivo.
3. Abre la carpeta en VS Code e inicia Claude Code.

## Cómo trabajar

Estas pautas vienen de la documentación oficial de Claude Code y son las que más influyen en el resultado.

- **Una fase por sesión.** El rendimiento baja cuando el contexto se llena. Al cerrar una fase, haz commit y empieza una conversación nueva (o usa `/clear`).
- **Plan antes que código.** Escribe `/plan` antes del prompt para entrar en modo plan. Claude explora y propone sin tocar archivos. Lee el plan, corrígelo y recién entonces apruébalo.
- **Dale una forma de comprobar su trabajo.** Pruebas, un comando que debe terminar bien o un resultado esperado. Es lo que más mejora la calidad. Todos los prompts de abajo lo incluyen.
- **Corrige pronto.** `Esc` detiene a Claude sin perder el contexto. El botón de retroceso de cada mensaje (o `/rewind`) devuelve el código a un punto anterior.
- **Si falla dos veces con lo mismo, no insistas.** Empieza una conversación nueva y reescribe el prompt con lo que aprendiste.
- **Git es tu red de seguridad.** Los puntos de control solo cubren las ediciones hechas con las herramientas de archivos de Claude, no lo que cambien los comandos de terminal.
- **Tú verificas lo que importa.** Prueba cada fase en el teléfono y revisa a mano la muestra de control de los datos. Claude no puede ver tu pantalla ni saber si un valor nutricional es correcto.
- **Mantén `CLAUDE.md` corto.** La recomendación oficial es menos de 200 líneas. Si Claude repite un error, agrega una línea que lo evite. Si una línea ya no hace falta, bórrala.

### Configuración sugerida

En la fase 0 Claude creará `.claude/settings.json`. Esta es la forma que debe tener: permite sin preguntar los comandos de verificación y bloquea la lectura de secretos.

En tu equipo, Claude Code tiene dos terminales: Bash (Git Bash) y PowerShell, que es la principal. Las reglas `Bash(...)` no cubren PowerShell, así que cada comando lleva una regla para cada una. Según la [documentación de permisos](https://code.claude.com/docs/en/permissions), las reglas `Read(...)` de `deny` bloquean las herramientas de lectura de archivos, pero no está documentado que bloqueen un `cat .env` desde la terminal.

```json
{
  "permissions": {
    "allow": [
      "Bash(npm test *)",
      "Bash(npm run lint)",
      "Bash(npx tsc --noEmit)",
      "Bash(uv run --directory data-pipeline pytest *)",
      "PowerShell(npm test *)",
      "PowerShell(npm run lint)",
      "PowerShell(npx tsc --noEmit)",
      "PowerShell(uv run --directory data-pipeline pytest *)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(./credentials.json)"
    ]
  }
}
```

## Prompt de arranque · Revisión del plan

Úsalo una sola vez antes de la fase 0, en modo normal y no en modo plan, porque al final edita los documentos.

```
Lee CLAUDE.md y los cinco documentos de docs/. No escribas código ni crees
el proyecto todavía.

Quiero que revises el plan como lo haría un desarrollador sénior que va a
ejecutarlo:

1. Señala contradicciones entre documentos, decisiones que falten y riesgos
   técnicos que no estén contemplados.
2. Verifica contra la documentación actual de Expo que las versiones y las
   API citadas en docs/01-decisiones.md sigan vigentes. Si algo cambió, dime
   qué y cómo afecta.
3. Hazme las preguntas que necesites para resolver las "Decisiones abiertas"
   y cualquier ambigüedad, de una en una.
4. Al terminar, actualiza los documentos con lo acordado y resume los cambios.

Estoy aprendiendo React Native, así que explica brevemente cualquier concepto
de Expo o de Android que sea necesario para decidir.
```

## Fase 0 · Cimientos

```
Vamos a hacer la Fase 0 de docs/04-fases.md. Lee esa sección y
docs/01-decisiones.md antes de planificar.

Objetivo: un proyecto Expo que compile, se instale en mi teléfono Android y
demuestre que la búsqueda de alimentos funciona sin conexión.

Esta carpeta ya contiene CLAUDE.md, README.md, PROMPTS.md, docs/, la
estructura de carpetas y el repositorio Git. Crea el proyecto aquí sin borrar
ni sobrescribir esos archivos, siguiendo la sección "Cómo crear el proyecto en
esta carpeta" de la fase 0.

Alcance:
- Proyecto Expo SDK 57 con TypeScript estricto, expo-router, ESLint, Prettier
  y Jest con jest-expo, en la estructura de carpetas de CLAUDE.md
  (pantallas en src/app/).
- expo-dev-client y dos perfiles en eas.json: "development" para la
  development build y "preview" para generar un APK.
- Prueba técnica de búsqueda: una base SQLite con 20 nombres de alimentos de
  ejemplo, solo nombre y grupo, sin valores nutricionales. Va incluida en los
  assets y se abre con expo-sqlite. Índice FTS5 con el tokenizador
  "unicode61 remove_diacritics 2" y búsqueda por prefijo. Una pantalla simple
  con un campo de texto y la lista de resultados.
- La función que convierte el texto del usuario en una consulta FTS es pura y
  tiene pruebas en Jest. Para probar el índice mismo fuera del teléfono,
  propón una opción (por ejemplo una prueba en Python o una dependencia de
  desarrollo de SQLite para Node) y espera mi aprobación.
- .claude/settings.json con los permisos de la sección "Configuración
  sugerida" de PROMPTS.md, .gitattributes, .gitignore y docs/desarrollo.md
  con los comandos.
- Las dos variantes de identificador de docs/01-decisiones.md.

Fuera de alcance: datos reales, diseño visual, navegación definitiva y
cualquier otra pantalla.

Cómo comprobarlo:
- npm test, npm run lint y npx tsc --noEmit terminan sin errores.
- Me das los pasos exactos para instalar la development build en mi teléfono
  y comprobar ahí que "aji" encuentra "ají" y "platano" encuentra "plátano".

Empieza con un plan. Explícame qué es una development build y en qué se
diferencia de Expo Go antes de pedirme que compile. No lances compilaciones
de EAS sin avisarme, porque tengo 15 al mes. Al terminar, actualiza la
sección "Comandos" de CLAUDE.md con los comandos reales.
```

## Fase 1 · Datos

Antes de esta fase, prepara tú la muestra de control: abre el PDF oficial de las TPCA y copia a mano 30 alimentos de grupos distintos a `data-pipeline/tests/golden_tpca.csv`. El prompt le pide a Claude la plantilla si aún no existe.

```
Vamos a hacer la Fase 1 de docs/04-fases.md. Lee esa sección y
docs/02-datos-alimentos.md completo antes de planificar.

Objetivo: un pipeline reproducible en data-pipeline/ (Python con uv) que
genere catalog.db y off.db según el modelo de datos del documento, los copie
a assets/db/, y la pantalla de búsqueda leyendo el catálogo real.

Empieza por investigar, sin escribir el pipeline todavía:
1. Revisa cómo paginan las tablas de tablasperuanas.ins.gob.pe (alimentos y
   alimentos preparados), su robots.txt y si el PDF de la 11.ª edición es
   una fuente más fiable que el HTML. Recomiéndame una de las dos vías.
2. Responde la pregunta pendiente del documento: qué platos trae el grupo S.
   Dame la lista de códigos y nombres, y dime cuáles de estos faltan: lomo
   saltado, ají de gallina, arroz con pollo, seco de res, tallarines verdes,
   arroz chaufa, pollo a la brasa, causa, papa a la huancaína, tacu tacu.
3. Mide en el Parquet de Open Food Facts cuántos productos de Perú tienen
   calorías y los tres macronutrientes completos.
Preséntame los hallazgos y el plan antes de seguir.

Reglas de esta fase:
- Ningún valor nutricional se inventa, se estima ni se corrige a mano dentro
  del código. Todo sale de una fila de la fuente. Los datos faltantes quedan
  como NULL, incluidos los -1 de la web.
- Las descargas se guardan en caché en data-pipeline/raw/ y dejan pausas
  entre solicitudes, con un User-Agent que incluya un contacto.
- Los datos de Open Food Facts solo se escriben en off.db.
- Desarrolla las funciones de normalización y de consolidación de estratos
  con las pruebas primero.
- De curated/ crea aliases.csv con los alias que lista el documento y la
  plantilla vacía de servings.csv. Los pesos de las porciones los ingreso yo.

Cómo comprobarlo:
- Las siete validaciones de la sección 10 del documento están implementadas.
  El pipeline falla si los conteos no coinciden con la fuente (1 125
  alimentos y 1 103 filas de preparaciones antes de consolidar) y reporta
  cuántas preparaciones quedan tras consolidar.
- tests/golden_tpca.csv se reproduce con exactitud. Ese archivo lo lleno yo a
  mano desde el PDF: si no existe, crea solo la plantilla con las columnas y
  detente hasta que lo complete.
- out/quality-report.md existe y contiene lo que pide el documento.
- Un solo comando regenera todo desde cero y copia los .db a assets/db/.
- En la app, cada consulta de búsqueda registra su duración en el log de
  desarrollo. Me das los pasos para comprobar en el teléfono que queda por
  debajo de 100 ms con el catálogo real.

Fuera de alcance: extracción de TAFERA, completado con USDA y recetas
estándar, que son de la fase 6.
```

## Fase 2 · Perfil y objetivos

```
Vamos a hacer la Fase 2 de docs/04-fases.md. Lee esa sección y las secciones
1 a 8 de docs/03-motor-calculo.md antes de planificar.

Objetivo: el motor de cálculo en src/calc/ y las pantallas de onboarding y
de perfil y objetivos.

Orden de trabajo:
1. Escribe primero las pruebas unitarias con los nueve casos de la sección 8
   del documento y los casos adicionales que lista. Ejecútalas y confirma
   que fallan.
2. Implementa el motor como funciones puras, sin React ni SQLite, hasta que
   las pruebas pasen. No modifiques los valores esperados para que pasen: si
   crees que un valor del documento está mal, detente y muéstrame el cálculo.
   Un objetivo bloqueado es un resultado con su código de motivo, no una
   excepción.
3. Crea user.db con Drizzle y sus migraciones (profile, goals con historial
   y copia de los datos de cada cálculo, weight_log, settings), con las
   columnas de sincronización que indica CLAUDE.md.
4. Construye el onboarding y la pantalla de perfil y objetivos con el estilo
   de docs/05-estilos.md, en tema claro y oscuro. Antes, propón cómo convertir
   docs/estilos/tokens.json en los tokens tipados de src/theme/ y los íconos
   que hacen falta.

Requisitos de las pantallas:
- Usa los términos del documento: tasa metabólica basal, gasto energético
  total diario, déficit, superávit, mantenimiento y recomposición corporal,
  cada uno con una explicación de una línea.
- Muestra cómo se llegó al resultado: TMB, GET, ajuste y objetivo.
- Cuando un límite de seguridad modifique el objetivo, explícalo y muestra el
  ritmo real estimado. Cuando lo bloquee, explica el motivo y ofrece las
  alternativas permitidas.
- Incluye el aviso de que son estimaciones y no consejo médico.
- Tres modos de macros: automático, por porcentajes y manual.

Cómo comprobarlo:
- Todas las pruebas pasan, además del linter y la verificación de tipos.
- Una prueba confirma que cambiar el objetivo agrega un registro al historial
  sin borrar el anterior.
- Me das una lista de pasos para probar en el teléfono los casos A, D, F e I.
```

## Fase 3 · Diario

```
Vamos a hacer la Fase 3 de docs/04-fases.md. Lee esa sección y las secciones
8 y 9 de docs/02-datos-alimentos.md antes de planificar.

Objetivo: que registrar las comidas de un día sea rápido.

Alcance: el que lista la fase. Presta atención especial a:
- La búsqueda: limpieza de la entrada antes de MATCH, prefijos, alias y el
  orden de combinación de resultados que define el documento.
- La referencia de cada registro a su alimento por origen y clave estable, y
  la copia de valores nutricionales.
- El manejo de NULL: un alimento muestra el nutriente como "sin dato" y el
  total del día se muestra como parcial, nunca como si fuera cero.
- La etiqueta de confianza y el rango de energía en las preparaciones del
  grupo S.

Antes del plan, propón el flujo de pantallas en texto (qué hay en cada una y
cuántos toques toma registrar un alimento) para que lo ajustemos juntos.

Cómo comprobarlo:
- Pruebas unitarias de los totales diarios con un día de diez registros,
  incluido al menos uno con nutrientes NULL.
- Prueba de que modificar un alimento del catálogo no cambia un registro ya
  guardado.
- Pruebas de la función que convierte el texto del usuario en una consulta
  FTS, con tildes, comillas y caracteres especiales.
- Pasos para verificar en el teléfono cada criterio de aceptación de la fase.
```

## Fase 4 · Código de barras y productos

```
Vamos a hacer la Fase 4 de docs/04-fases.md. Lee esa sección y la sección 4
de docs/02-datos-alimentos.md antes de planificar.

Objetivo: registrar productos envasados peruanos con el escáner.

Alcance: el que lista la fase. Puntos que no deben pasarse por alto:
- El orden de búsqueda de un código es el que define la fase. La API de Open
  Food Facts va al final y solo con conexión, respetando su límite de 15
  consultas por minuto y con el User-Agent en el formato que exigen. Las
  respuestas se guardan en off_cache.
- Esta es la primera llamada de red de la app. Debe fallar sin bloquear el
  registro cuando no hay conexión.
- El formulario de etiqueta acepta valores por 100 g o por porción y permite
  campos vacíos, porque en Perú la tabla nutricional no es obligatoria.
- Los octógonos se calculan solo cuando existen los datos necesarios, con
  los umbrales del documento definidos en un único archivo de configuración.
  Antes de fijarlos, verifica en El Peruano si siguen vigentes. El de grasas
  trans queda fuera.
- La pantalla "Acerca de" incluye las atribuciones de todas las fuentes.

Cómo comprobarlo:
- Pruebas del cálculo de octógonos con casos justo por debajo, en el umbral
  y por encima, para sólidos y para bebidas.
- Pruebas de la conversión de valores por porción a valores por 100 g.
- Pasos para probar en el teléfono con diez productos de mi despensa, con y
  sin conexión.
```

## Fase 5 · Seguimiento

```
Vamos a hacer la Fase 5 de docs/04-fases.md. Lee esa sección y la sección 9
de docs/03-motor-calculo.md antes de planificar.

Objetivo: ver el progreso y no perder los datos.

Alcance: el que lista la fase. Puntos de atención:
- El respaldo es un archivo JSON con número de versión del esquema. La
  restauración valida el archivo con zod antes de escribir y se hace dentro
  de una transacción, para no dejar la base a medias si falla.
- En Android 13 o superior el permiso de notificaciones se pide después de
  crear el canal, y sin alarmas exactas un recordatorio puede retrasarse.
  Explícame las opciones antes de elegir.
- Comprueba los gráficos con datos de prueba de una semana y de un año.

Cómo comprobarlo:
- Prueba de ida y vuelta: exportar, borrar la base, restaurar y comparar
  todas las tablas.
- Prueba de la tendencia de peso con el ejemplo del documento.
- Prueba del cálculo de adherencia con la definición de la fase.
- Pasos para verificar en el teléfono los recordatorios y el respaldo.
```

## Fase 6 · Recetas, porciones y completado de datos

Es la fase más larga. Conviene hacerla en tres sesiones, una por parte.

```
Vamos a hacer la Fase 6 de docs/04-fases.md, parte [1, 2 o 3]. Lee esa
sección y las secciones 2, 3, 5 y 10 de docs/02-datos-alimentos.md antes de
planificar.

Parte 1, recetas propias:
- Recetas con ingredientes del catálogo, gramos en crudo, peso final cocido y
  número de porciones. Los valores por 100 g se calculan sobre el peso final
  cocido.
- Porciones personales guardadas.

Parte 2, datos:
- Extrae de TAFERA las porciones en medidas caseras (tabla I) y los factores
  de cocido a crudo (tabla II) hacia curated/servings.csv y
  curated/cooking_factors.csv. Antes de extraer todo, muéstrame una muestra
  de 20 filas de cada tabla junto a la página del PDF para que la contraste.
- Completa azúcares, grasa saturada y fibra desde USDA SR Legacy usando
  curated/usda_map.csv. El emparejamiento lo propones tú y lo apruebo yo,
  alimento por alimento. Cada valor completado queda en provenance.

Parte 3, recetas estándar:
- No redactes recetas de memoria. Para cada plato, propón una fuente
  publicada (por ejemplo los recetarios "Almuerzos familiares saludables" de
  CENAN) y extrae de ahí los ingredientes y las cantidades. Guárdalas en
  curated/dishes.csv y curated/dish_items.csv con la referencia de la fuente.
- Empieza con los diez platos que yo te indique. Yo reviso cada receta antes
  de que entre al catálogo.

Cómo comprobarlo:
- Prueba que compara una receta calculada con el cálculo manual de sus
  ingredientes.
- El pipeline falla si alguna fila de curated/ no tiene fuente.
- En la búsqueda, un plato con receta estándar aparece antes que su estimado
  de menú.
```

## Fases 7 a 10

Los prompts de estas fases conviene escribirlos al llegar, porque dependen de lo aprendido con el uso real de la app. Usa esta plantilla:

```
Vamos a hacer la Fase N de docs/04-fases.md. Lee esa sección y [el documento
relacionado] antes de planificar.

Objetivo: [una frase con el resultado visible].

Alcance: [lista corta]. Fuera de alcance: [lo que no toca].

Contexto que no está en los documentos: [lo que cambió desde que se
escribieron, problemas observados con el uso real].

Cómo comprobarlo: [pruebas, comandos y pasos en el teléfono].

Empieza con un plan y pregúntame lo que no esté claro. Antes de escribir
código, agrega a docs/04-fases.md los criterios de aceptación que acordemos.
```

## Prompts de apoyo

**Cierre de fase**

```
Antes de cerrar la fase, revisa uno por uno los criterios de aceptación de
docs/04-fases.md y dime cuáles se cumplen, con la evidencia (prueba, comando
o paso manual), y cuáles no. Ejecuta las pruebas, el linter y la verificación
de tipos y muéstrame el resultado. Actualiza CLAUDE.md y los documentos si
alguna decisión cambió, propón el mensaje del commit y, cuando lo apruebe,
crea la etiqueta fase-N.
```

**Revisión independiente**, en una conversación nueva

```
Revisa los cambios de la última fase (git diff entre las etiquetas fase-N-1
y fase-N) como un revisor que no escribió el código. Busca errores de
lógica, casos límite sin prueba, incumplimientos de las reglas de dominio de
CLAUDE.md y complejidad innecesaria. Dame una lista priorizada. No corrijas
nada todavía.
```

**Error en el teléfono**

```
En [pantalla], al [acción], pasa [lo que ocurre] y debería pasar [lo
esperado]. Ocurre [siempre o a veces]. Adjunto el mensaje de error o la
captura. Antes de cambiar nada, encuentra la causa y explícamela. Luego
escribe una prueba que reproduzca el fallo y corrígelo.
```

**Entender en lugar de solo avanzar**

```
Explícame cómo funciona [archivo o concepto] de este proyecto como a alguien
que sabe TypeScript pero es nuevo en React Native. Usa el código real del
repositorio como ejemplo y dime qué debería leer en la documentación oficial.
```

## Fuentes

- [Claude Code en VS Code](https://code.claude.com/docs/en/vs-code)
- [Instalación y requisitos de Claude Code](https://code.claude.com/docs/en/setup)
- [Buenas prácticas de Claude Code](https://code.claude.com/docs/en/best-practices)
- [CLAUDE.md y memoria](https://code.claude.com/docs/en/memory)
- [Modos de permisos y modo plan](https://code.claude.com/docs/en/permission-modes)
- [Puntos de control](https://code.claude.com/docs/en/checkpointing)
- [Configuración y permisos](https://code.claude.com/docs/en/settings)
- [Buenas prácticas de prompts para Claude](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices)
- [Plugin y habilidades de Expo](https://docs.expo.dev/skills/)
- [Emulador de Android Studio para Expo](https://docs.expo.dev/workflow/android-studio-emulator/)
