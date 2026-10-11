# Button

Botón en píldora; una sola acción rellena por vista y las demás con borde o como enlace.

**Cuándo usarlo.** `.btn-primary` para la siguiente acción de la pantalla (una sola). `.btn-secondary` para las alternativas. `.btn-ghost` para acciones menores junto a otra (cancelar, ocultar). `.btn-danger` para lo destructivo; su confirmación, en la página, es `.btn-danger-solid`.

**Lo que provee quien lo usa.** Un `<button type="button">` (o un `<a>`) con `.btn` y su variante; un verbo que dice lo que hace; un ícono opcional de 16 px (14 px en `.btn-sm`) antes del texto.

**Medidas.** 36 px de alto, 8 × 16 px de relleno, `fs-footnote` en peso 600, `radius-pill`. `.btn-sm`: 32 px. `.btn-lg`: 44 px (`tap`) y `fs-body`. En el celular, todos miden 44 px.

**Estados.**
- Encima, solo con mouse: el relleno pasa a `color-accent-fill-hover`; el secundario, a `color-surface-2` con borde `color-field-border`.
- Presionado, al instante: un tono más oscuro (mezcla con `color-fill-ink`) y escala 0,97 (no con «reducir movimiento»).
- Foco: anillo de 2 px en `color-accent`.
- Deshabilitado: relleno plano `color-surface` con texto `color-text-muted` y el motivo escrito al lado.

**No.** Dos botones rellenos en la misma vista; distinguir la acción preferida por tamaño; un botón sin verbo («Aceptar» para borrar).
