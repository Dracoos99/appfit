# TabBar

La navegación del celular: una píldora oscura y translúcida que flota sobre el contenido, que sigue pasando por debajo.

**Lo que provee quien lo usa.** `<nav class="tabbar">` fija abajo (12 px de los bordes más el área segura), con un `.tabbar-link` por sección (ícono de 20 px y su nombre) y `aria-current` en la actual. En `html`, `scroll-padding-bottom: calc(6rem + env(safe-area-inset-bottom))` para que el foco nunca quede debajo.

**Medidas.** `color-chrome-glass` con desenfoque de 20 px y saturación de 160 %, filete `color-chrome-line`, `shadow-3`, `radius-pill`, 6 px de relleno; enlaces de 52 px, `fs-caption` en peso 500. Sólida (`color-chrome`) con `prefers-reduced-transparency`.

**No.** Más de cinco secciones; ocultarla al desplazarse; una barra clara.
