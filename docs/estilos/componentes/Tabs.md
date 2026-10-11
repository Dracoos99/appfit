# Tabs

Pestañas dentro de una pantalla, con el mismo lenguaje que el control segmentado: pista en píldora y la pestaña elegida elevada.

**Lo que provee quien lo usa.** `.tabs` con `role="tablist"`; cada pestaña `role="tab"` con `aria-selected`, y el teclado (flechas, Inicio y Fin) que mueve la selección.

**Medidas.** Pista `color-surface` con 4 px de relleno y `radius-pill`; pestañas de 40 px (44 px en el celular), 8 × 16 px de relleno, `fs-footnote` en peso 500. La elegida: `color-key`, peso 600 y `shadow-key`.

**Desborde.** Las que no caben se desplazan dentro de su pista, con un degradado en el borde derecho; la página nunca se ensancha.

**No.** Pestañas como navegación principal de la app (para eso está la navegación oscura).
