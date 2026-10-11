# Aplicarlo en cada plataforma

Los tokens son la fuente única: `tokens.json` (colores en claro y oscuro, tipografía, espacios, radios, sombras, tamaños, pesos, interletrado, interlineado, duraciones, curvas y medidas). `components/bundle.css` trae los componentes para la web. Lo que cambia entre plataformas es cómo se cargan, no los valores.

## Web (HTML y CSS)

1. **Tipografías.** Sirve los archivos de `fonts/` (Source Sans 3 normal e itálica, Source Serif 4) con `font-display: swap`, o cárgalas de Google Fonts:
   `https://fonts.googleapis.com/css2?family=Source+Sans+3:ital,wght@0,200..900;1,200..900&family=Source+Serif+4:wght@400..600&display=swap`.
2. **Variables.** Declara todos los tokens en `:root` (tema claro) y redefine solo los colores y las sombras para el oscuro, con esta forma, para que las tres opciones (Automática, Clara, Oscura) funcionen:

```css
:root { color-scheme: light; --color-bg: #f1f2f4; --color-sheet: #fcfcfd; /* …todos los tokens… */ }
@media screen and (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { color-scheme: dark; --color-bg: #141519; --color-sheet: #1d1e23; /* … */ }
}
@media screen { :root[data-theme="dark"] { color-scheme: dark; --color-bg: #141519; --color-sheet: #1d1e23; /* … */ } }
@media (max-width: 720px) { :root { --gutter: 16px; --panel-pad: 16px; } }
@media (min-width: 721px) { :root { --fs-hero: 2.75rem; } }
@media (min-width: 1024px) { :root { --fs-display: 2.75rem; } }
@media (min-width: 1180px) { :root { --fs-lead: 2.125rem; --fs-hero: 3.5rem; } }
body { background: var(--color-bg); color: var(--color-text); font-family: var(--font-ui); font-size: var(--fs-footnote); line-height: 1.45; }
```

3. **Apariencia sin destello.** En el `<head>`, antes de la hoja de estilos:

```html
<script>try { var t = localStorage.getItem("appearance"); if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t); } catch (e) {}</script>
```

4. **Componentes.** Copia `components/bundle.css` y usa sus clases: `.btn .btn-primary`, `.seg`, `.tabs`, `.tag .tag-green`, `.panel`, `.card`, `.bezel`, `.glass-figure`, `.stats`, `.field`, `.input`, `.select`, `.check`, `.callout`, `.empty`, `.skeleton`, `.sidebar`, `.tabbar` y las del gráfico. La sección de cada componente muestra su marcado.

### Tailwind CSS

Apunta el tema a las variables; así el tema oscuro no necesita clases `dark:`.

```js
// tailwind.config.js (v3)
module.exports = {
  theme: {
    extend: {
      colors: {
        bg: "var(--color-bg)", sheet: "var(--color-sheet)", surface: "var(--color-surface)", "surface-2": "var(--color-surface-2)",
        ink: { DEFAULT: "var(--color-text)", secondary: "var(--color-text-secondary)", muted: "var(--color-text-muted)" },
        chrome: { DEFAULT: "var(--color-chrome)", raised: "var(--color-chrome-raised)" },
        accent: { DEFAULT: "var(--color-accent)", fill: "var(--color-accent-fill)", soft: "var(--color-accent-soft)" },
        ok: "var(--color-status-green)", warn: "var(--color-status-amber)", danger: "var(--color-status-red)",
      },
      borderRadius: { pill: "999px", xl: "28px", card: "22px", lg: "16px", md: "14px", sm: "10px" },
      boxShadow: { 1: "var(--shadow-1)", 2: "var(--shadow-2)", 3: "var(--shadow-3)", key: "var(--shadow-key)" },
      fontFamily: { ui: ['"Source Sans 3"', '"Segoe UI"', "system-ui", "-apple-system", "sans-serif"], serif: ['"Source Serif 4"', "Georgia", "serif"] },
      fontSize: { caption: ["0.75rem", "1.3"], footnote: ["0.875rem", "1.45"], body: ["1rem", "1.5"], headline: ["1.125rem", "1.2"], title: ["1.5rem", "1.18"], display: ["2.125rem", "1.08"] },
      transitionTimingFunction: { out: "cubic-bezier(0.23, 1, 0.32, 1)" },
      transitionDuration: { press: "160ms", hover: "200ms", appear: "250ms" },
    },
  },
};
```

## iOS (SwiftUI)

- **Tipografía.** Para la app más nativa, usa la fuente del sistema con la misma escala y los mismos pesos (`.font(.system(size: 34, weight: .bold))`). Para la misma identidad en todas las plataformas, incluye los archivos estáticos de Source Sans 3 (licencia OFL) y usa `Font.custom("SourceSans3-SemiBold", size: 16, relativeTo: .body)`, para que respete el tamaño de texto del usuario. El interletrado en puntos es el valor en em por el tamaño: −0,025 em a 34 pt son `.tracking(-0.85)`.
- **Colores** con su versión oscura, en un catálogo de colores (apariencias «Any» y «Dark») o en código:

```swift
import SwiftUI

extension UIColor {
    convenience init(hex: UInt32, alpha: CGFloat = 1) {
        self.init(red: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
                  blue: CGFloat(hex & 0xFF) / 255, alpha: alpha)
    }
}

extension Color {
    init(light: UInt32, dark: UInt32) {
        self.init(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: dark) : UIColor(hex: light) })
    }
    static let ground = Color(light: 0xF1F2F4, dark: 0x141519)   // color-bg
    static let sheet  = Color(light: 0xFCFCFD, dark: 0x1D1E23)   // color-sheet
    static let ink    = Color(light: 0x16181C, dark: 0xECEEF1)   // color-text
    static let accentFill = Color(light: 0x1F5FD0, dark: 0x2A66DC) // color-accent-fill
}
```

- **Forma.** Esquinas continuas: `RoundedRectangle(cornerRadius: 22, style: .continuous)` para tarjetas, 16 para paneles, 10 para campos. Botones en cápsula: `.buttonStyle(.borderedProminent).buttonBorderShape(.capsule)`.
- **Controles nativos.** El control segmentado es `Picker(…).pickerStyle(.segmented)`; la barra de pestañas, `TabView`. El vidrio, un material del sistema (`.background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 16, style: .continuous))`), solo en lo que flota.
- **Sombras.** El desenfoque de CSS equivale aproximadamente al doble del `radius` de SwiftUI: `shadow-1` es `.shadow(color: .black.opacity(0.06), radius: 8, y: 4)`.
- Objetivos de 44 × 44 pt, como en la web.

## Android (Jetpack Compose, Material 3)

```kotlin
private val LightColors = lightColorScheme(
    primary = Color(0xFF1F5FD0), onPrimary = Color.White,
    background = Color(0xFFF1F2F4), onBackground = Color(0xFF16181C),
    surface = Color(0xFFFCFCFD), onSurface = Color(0xFF16181C),
    surfaceVariant = Color(0xFFE8EAEE), onSurfaceVariant = Color(0xFF3F434A),
    outline = Color(0xFF6B717B), error = Color(0xFFB3261E),
    errorContainer = Color(0xFFFBE4E2), onErrorContainer = Color(0xFFB3261E),
)
private val DarkColors = darkColorScheme(
    primary = Color(0xFF2A66DC), onPrimary = Color.White,          // relleno profundo detrás de texto blanco
    background = Color(0xFF141519), onBackground = Color(0xFFECEEF1),
    surface = Color(0xFF1D1E23), onSurface = Color(0xFFECEEF1),
    surfaceVariant = Color(0xFF2B2D33), onSurfaceVariant = Color(0xFFC3C7CE),
    outline = Color(0xFF80868F), error = Color(0xFFFF8B82),
    errorContainer = Color(0xFF3F1B19), onErrorContainer = Color(0xFFFF8B82),
)
val AppShapes = Shapes(small = RoundedCornerShape(10.dp), medium = RoundedCornerShape(16.dp), large = RoundedCornerShape(22.dp))
```

- Desactiva el color dinámico del sistema para conservar la paleta.
- En oscuro, el texto de un enlace usa el acento claro (`#7EA8FF`), distinto del relleno: guárdalo como un color propio del tema (por ejemplo, en un `CompositionLocal`).
- Los botones de Material 3 ya son píldoras. Tipografía con Source Sans 3 desde `res/font` (`FontFamily(Font(R.font.source_sans_3_regular), Font(R.font.source_sans_3_semibold, FontWeight.SemiBold), Font(R.font.source_sans_3_bold, FontWeight.Bold))`).
- En Android, el objetivo táctil mínimo de la plataforma es 48 dp: úsalo en lugar de 44.

## Flutter

```dart
const ground = Color(0xFFF1F2F4);
final lightScheme = const ColorScheme.light(
  primary: Color(0xFF1F5FD0), onPrimary: Colors.white,
  surface: Color(0xFFFCFCFD), onSurface: Color(0xFF16181C),
  outline: Color(0xFF6B717B), error: Color(0xFFB3261E),
);
final theme = ThemeData(
  colorScheme: lightScheme,
  scaffoldBackgroundColor: ground,
  fontFamily: 'Source Sans 3',
  filledButtonTheme: FilledButtonThemeData(
    style: FilledButton.styleFrom(shape: const StadiumBorder(), minimumSize: const Size(0, 44)),
  ),
);
```

Las tarjetas llevan `shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22))`. Declara un `darkTheme` con los valores oscuros de `tokens.json` y deja `themeMode: ThemeMode.system` (o el que elija la persona).

## React Native

Exporta los tokens a un objeto y elige el tema con `useColorScheme()`. Píldora: `borderRadius: 999`. Sombras: en iOS, `shadowColor`, `shadowOpacity`, `shadowRadius` y `shadowOffset` con los valores de `shadow-1`; en Android, `elevation: 2` para el reposo y `elevation: 8` para lo flotante.

## Sistemas internos, paneles y aplicaciones de escritorio

- El mismo sistema, más denso: tamaño base de 14 px (`fs-footnote`), relleno de panel de 16 px, tablas con cifras tabulares alineadas a la derecha y numerales (`.stats`) en lugar de recuadros.
- La navegación sigue siendo un bloque oscuro (columna lateral); el contenido, la superficie clara.
- Un documento que se imprime (un informe) usa Source Serif 4 en los títulos, negro sobre blanco y un encabezado que se repite en cada hoja.

## Para un agente de IA

Pídele que lea primero el README de este sistema y que use los tokens por su nombre: «Aplica el sistema Instrumento Sereno: lee su README y sus tokens; una sola acción rellena por vista, `color-accent` solo para lo interactivo, tres planos con `shadow-1` a `shadow-3`, píldoras para botones y Source Sans 3 en la escala fija».
