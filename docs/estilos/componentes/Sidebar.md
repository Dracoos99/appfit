# Sidebar

La navegación de escritorio: una columna oscura de 224 px que enmarca la superficie clara, con la sección actual marcada.

**Cuándo usarlo.** Desde 1024 px. Entre 721 y 1023 px, la marca va arriba y las secciones en una píldora oscura; en el celular, la barra flotante (`TabBar`).

**Lo que provee quien lo usa.** `<nav class="sidebar">` con `.sidebar-brand` (nombre y una línea en `color-on-dark-muted`, sin mayúsculas) y `.side-link` por sección, con ícono de 18 px y `aria-current="page"` en la actual.

**Medidas.** `color-chrome`, 24 × 12 px de relleno; enlaces de 40 px, `fs-body` en peso 500, `radius-sm`; el actual en `color-chrome-raised`, peso 600. Foco en `color-focus-on-dark`.

**No.** Más de cinco secciones; una columna clara; mezclar acciones con secciones.
