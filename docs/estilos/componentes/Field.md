# Field

Campos de texto, listas, casillas y radios dibujados con la paleta, con su etiqueta, su ayuda y su error.

**Lo que provee quien lo usa.** `.field` con un `<label>` (`fs-footnote`, peso 600), el control (`.input` o `.select`), una ayuda opcional (`.field-hint`) y, si hay error, `aria-invalid="true"` y un `.field-error` con su ícono en la primera línea. Las casillas y radios van dentro de `.check`, que hace de la casilla y sus palabras un solo objetivo.

**Medidas.** Campos de 40 px (44 px en el celular, con `fs-body` para que iOS no haga zoom), 8 × 12 px de relleno, borde `color-field-border` (4,8:1), `radius-sm`. Foco: borde `color-accent` y halo de 4 px en `color-accent-wash`. Error: el rojo también en foco. Casilla de 24 px con 7 px de radio; radio de 22 px con un punto de 10 px que aparece al elegir.

**No.** Controles con el estilo por defecto del navegador; un error lejos del campo; la etiqueta como texto de ejemplo dentro del campo.
