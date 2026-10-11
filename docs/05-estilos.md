# 05 · Estilos de la interfaz

La referencia visual de la app es el sistema de diseño "Instrumento Sereno", del dueño del proyecto. Este documento indica dónde está la copia, qué se aplica tal cual, qué se adapta a Android con React Native y qué falta decidir.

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
| `iconos.md` | Familia de íconos y sus tamaños |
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
| Tipografía | Source Sans 3 en `.woff2` variable | Source Sans 3 en archivos TTF estáticos de los pesos 400, 600 y 700. Si se usan un paquete o los archivos sueltos se decide al construir la primera pantalla |
| Cifras tabulares | `font-variant-numeric` | `fontVariant: ['tabular-nums']` |
| Sombras | `box-shadow` doble | React Native admite `boxShadow` con la Nueva Arquitectura, lo que permitiría usar los mismos valores. Si no funciona, `elevation` 2 en reposo y 8 en lo flotante, según `02-plataformas.md`. Se comprueba al implementar |
| Vidrio (`TabBar`, `GlassFigure`) | Desenfoque de 14 a 20 px | Hay que comprobar el desenfoque en Android. La guía ya define la versión sólida, que es la opción segura |
| Reducir movimiento | `prefers-reduced-motion` | El ajuste de accesibilidad de Android, leído desde React Native |
| Tema oscuro | `@media` y `data-theme` | `useColorScheme()`. La forma depende de la decisión abierta A2 |
| Gráficos | SVG propio, sin librería | `01-decisiones.md` prevé `victory-native`. Las reglas 46 a 51 se aplican sea cual sea la librería |
| Mouse, columna lateral, píldora de tableta, `localStorage` | Sí | No aplican: la app es solo para teléfono |

## Relación con las decisiones abiertas

- **A2, kit de interfaz.** `02-plataformas.md` trae una configuración de Tailwind 3 que apunta a variables, y NativeWind 4.2 usa Tailwind 3, así que encaja con la opción por defecto. React Native Paper trae el aspecto de Material Design, que habría que reemplazar casi por completo para seguir esta guía.

## Pendiente de decidir

1. **Formato de los números.** La guía escribe con coma decimal y espacio para los miles ("1,3", "1 166 ms"). El formato `es-PE` de JavaScript usa punto decimal y coma para los miles ("79.5 kg", "1,234.5 kcal"). Hay que elegir uno y usarlo en toda la app.
2. **Tema oscuro en la primera versión.** La guía define los dos temas y el selector "Automática", "Clara" y "Oscura". Si los componentes solo leen tokens, el tema oscuro cuesta poco de construir, pero cada pantalla hay que probarla dos veces.
3. **Íconos.** La familia del sistema tiene 32 íconos de trazo y le faltan varios que esta app necesita, como buscar, escáner, balanza, agua, cámara y calendario. La guía recomienda Lucide para los que falten. En React Native sería `lucide-react-native`, una dependencia nueva que se propone al construir la primera pantalla.

## Cómo se usa durante el desarrollo

- Se aplica desde la primera pantalla definitiva (fase 2). La pantalla de prueba de la fase 0 no lo necesita.
- Toda tarea de interfaz lee este documento, `estilos/README.md` y la guía de los componentes que use.
- Los valores salen de `estilos/tokens.json`. La forma de llevarlos al código se define junto con A2.
- Antes de dar por terminada una pantalla, se revisa contra las reglas de `estilos/01-reglas.md` que aplican en Android.
