# 05 · Estilos de la interfaz

La referencia visual de la app es el sistema de diseño "Instrumento Sereno", que el dueño del proyecto creó para otro proyecto. Aquí se usa **solo por su estilo**: color, tipografía, espaciado, forma, profundidad, estados, movimiento, voz y accesibilidad. Su contenido propio (el nombre del sistema, los íconos, los ejemplos y las referencias a ese otro proyecto) no forma parte de esta app. Este documento indica dónde está la copia, qué se aplica, qué se adapta a Android con React Native y qué se decidió.

## Origen

- Sistema publicado en <https://claude.ai/artifact/JAMrvU7FxD3rbGVZMz2eBg>.
- Copia tomada el 11 de octubre de 2026 de la versión `1791736601-d1e8` del artefacto. Si el sistema cambia, se vuelve a copiar y se anota aquí la nueva versión.
- Se construyó a partir de una app web (React y CSS). Sus valores son la fuente única y cada plataforma solo cambia la forma de cargarlos.

| Archivo en `docs/estilos/` | Contenido |
|---|---|
| `README.md` | Principios, voz y texto, color, tipografía, espaciado, profundidad, forma, estados, movimiento, accesibilidad, iconografía y lo que no se hace |
| `01-reglas.md` | 63 reglas comprobables para revisar cada pantalla antes de darla por terminada |
| `02-plataformas.md` | Cómo aplicarlo en web, Tailwind, iOS, Android, Flutter y React Native |
| `03-fuentes-y-referencias.md` | Tipografías, licencias y referencias de diseño |
| `tokens.json` | Todos los valores: 63 colores en tema claro y oscuro, escala tipográfica, espacios, radios, sombras, duraciones y curvas |
| `iconos.md` | Gramática y tamaños de los íconos. La lista de íconos es del otro proyecto y no se usa |
| `componentes/*.md` | Guía de cada componente: cuándo usarlo, medidas, estados y lo que no se hace |
| `componentes/bundle.css` | Implementación web de los componentes. Sirve para consultar medidas exactas, no se usa en la app |

No se copiaron los archivos de fuentes `.woff2`, que React Native no usa en Android, ni los SVG de los íconos.

## Qué se aplica tal cual

- Los tokens, por su nombre. Ningún componente lleva un color, tamaño o radio literal.
- Los principios, la voz y el texto, la jerarquía, el color, la forma y los estados del `README.md`.
- Dos reglas de la guía coinciden con las del dominio: un dato faltante se muestra como "Sin dato" y nunca como cero, y lo que se puede deshacer no pide confirmación, sino que ofrece "Deshacer". El borrado lógico de `user.db` hace sencilla esta segunda regla.

## Adaptaciones a Android con React Native

| Tema | En la guía (web) | En esta app |
|---|---|---|
| Objetivo táctil | 44 px | 48 dp, como indica la propia guía para Android |
| Unidades | `rem` | Números sin unidad (dp), con 1 rem = 16 |
| Tipografía | Source Sans 3 en `.woff2` variable | Source Sans 3 en archivos TTF estáticos de los pesos 400, 500, 600 y 700, del paquete `@expo-google-fonts/source-sans-3` (decidido en la fase 2, F2-2). En Android cada peso es su propia familia (`SourceSans3_600SemiBold`), así que los estilos usan `fontFamily` y no `fontWeight` |
| Cifras tabulares | `font-variant-numeric` | `fontVariant: ['tabular-nums']` |
| Sombras | `box-shadow` doble | Fase 2: los componentes usan `boxShadow` con las mismas cadenas de la guía, que React Native admite con la Nueva Arquitectura. Falta comprobarlo en el teléfono; si no se ve, `elevation` 2 en reposo y 8 en lo flotante, según `02-plataformas.md` |
| Vidrio (`TabBar`, `GlassFigure`) | Desenfoque de 14 a 20 px | Fase 3: la `TabBar` usa la versión sólida de la guía (`color-chrome`, borde `color-chrome-line`, `shadow-3`), decidida con el dueño (F3-4). El desenfoque queda sin probar en Android |
| Reducir movimiento | `prefers-reduced-motion` | El ajuste de accesibilidad de Android, leído desde React Native |
| Tema oscuro | `@media` y `data-theme` | Un hook `useTheme()` en `src/theme/` elige los tokens según la preferencia guardada en `settings` y, en "Automática", según `useColorScheme()` |
| Gráficos | SVG propio, sin librería | Igual: SVG propio con `react-native-svg` (F5-1), en `src/components/charts/`. `LineChart` (peso) y `BarChart` (kcal por día). Las escalas y las etiquetas salen de `chart-scale.ts`, con pruebas de las reglas 46 a 51. Sin información al tocar en la fase 5 |
| Mouse, columna lateral, píldora de tableta, `localStorage` | Sí | No aplican: la app es solo para teléfono |

## Cómo se escriben los estilos (decisión A2)

Con `StyleSheet` de React Native y tokens tipados, sin librerías de estilos. Es lo que la propia guía indica para React Native en `02-plataformas.md`: exportar los tokens a un objeto y elegir el tema con `useColorScheme()`. Se descartó NativeWind, a pesar de que la guía trae su configuración de Tailwind, porque la 4.2.7 tiene un error abierto con React Native 0.86 en el estado presionado y su versión 5 sigue en RC. React Native Paper impone Material Design.

La configuración de Tailwind de `02-plataformas.md` y `componentes/bundle.css` quedan solo como referencia de valores.

## Decisiones tomadas en el arranque

1. **Formato de los números: el de Perú (`es-PE`).** Punto decimal y coma para los miles: "79.5 kg", "1,234.5 kcal". Reemplaza la regla de la guía que escribe "1,3" y "1 166 ms". Se mantiene el resto de esa regla: cifras tabulares y la unidad separada por un espacio.
2. **Tema claro y oscuro desde la primera pantalla.** La persona elige entre "Automática" (sigue al teléfono, por defecto), "Clara" y "Oscura". Los componentes solo leen tokens, así que cada pantalla se prueba en los dos temas.
3. **Íconos propios.** No se usan los 32 íconos de la guía, que pertenecen al otro proyecto, ni Lucide. Los íconos de la app se crean para ella con la gramática de la guía: cuadrícula de 24 × 24, trazo de 2 px, extremos y uniones redondeados, sin relleno y con el color del texto. Se crean a medida que una pantalla los necesita. En la fase 2 se dibujaron con `react-native-svg` en `src/components/icons.tsx`: atención, crítico, correcto, información y flecha. En la fase 3: flecha a la izquierda, hoy, perfil, más, estrella y copiar. En la fase 4: escanear y ajustes. En la fase 5: progreso y agua.

## Cómo se usa durante el desarrollo

- Se aplica desde la primera pantalla definitiva (fase 2). La pantalla de prueba de la fase 0 no lo necesita.
- Toda tarea de interfaz lee este documento, `estilos/README.md` y la guía de los componentes que use.
- Los valores salen de `estilos/tokens.json` y se convierten en un objeto TypeScript tipado en `src/theme/`, con los dos temas. Ningún componente escribe un valor a mano.
- Cómo se convierten (fase 2): `npm run theme` ejecuta `scripts/build-theme-tokens.js` y escribe `src/theme/tokens.generated.ts`, que no se edita a mano. Los colores pierden el prefijo y pasan a camelCase (`color-text-secondary` → `colors.textSecondary`); los alias como `{color-sheet}` se resuelven dentro del mismo tema; `px` y `rem` (1 rem = 16) pasan a números; el interlineado y el interletrado se vuelven absolutos, porque React Native no acepta multiplicadores ni `em` (`hero-sm`: 40, interlineado 41.6, interletrado −1.2); las sombras quedan como cadenas para `boxShadow`. También fija las adaptaciones a Android: objetivos de 48 dp y margen de 16 dp. Una prueba falla si el archivo generado no coincide con el JSON.
- `useTheme()` devuelve los tokens del tema actual. La preferencia de apariencia se aplica con `Appearance.setColorScheme`, así que el tema sigue a la preferencia guardada o al teléfono.
- Los componentes compartidos están en `src/components/`: `AppText`, `Button`, `TextField`, `SegmentedControl`, `ChoiceList`, `Panel`, `Bezel`, `Well`, `Callout`, `Stat`, `Screen` y los íconos. La fase 3 agregó `TabBar`, `Tag`, `UndoBar`, `EmptyState`, `SwitchRow` e `IconButton`.
- `Button` tiene desde la fase 5 las variantes `danger` (borde y texto en `color-status-red`) y `dangerSolid` (relleno `color-danger-fill`, texto `color-on-accent`) para lo destructivo y su confirmación, y acepta una etiqueta accesible propia para acciones cortas dentro de una lista ("Quitar").
- Gráficos (fase 5): `LineChart` y `BarChart` en `src/components/charts/`. El dato reciente va grande a la derecha del título, la unidad sobre el eje, como máximo tres líneas de cuadrícula y tres etiquetas de tiempo. La línea del peso usa `chart-line` con su halo en `color-sheet` y los pesajes en `chart-detail`; las barras, `chart-bar`, con contorno y relleno `chart-highlight` en los días parciales. Pasarse del objetivo no se pinta de rojo.
- Panel de agua (fase 5): la barra de avance usa `chart-bar` sobre `color-surface`; el acento queda para lo interactivo.
- Octógonos (fase 4, F4-9): el octágono oscuro de la Ley 30021 se dibuja con SVG en `color-chrome`, con borde y texto en `color-on-dark`. Es la única excepción a "mayúscula solo al inicio", porque reproduce la leyenda oficial.
- `IconButton` (fase 3) no tiene guía propia: es el botón secundario en un círculo de 48 dp, con su texto para el lector de pantalla. Lo usan las flechas de día de Hoy y la estrella de favoritos.
- Una pantalla dentro de las pestañas pasa `withTabBar` a `Screen`, que deja libre el alto de la barra flotante (`TAB_BAR_SPACE`).
- Antes de dar por terminada una pantalla, se revisa contra las reglas de `estilos/01-reglas.md` que aplican en Android.
