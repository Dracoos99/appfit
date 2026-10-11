# Card

Las superficies de trabajo: `.panel` para agrupar contenido y `.card` para un objeto de una lista o la tarjeta protagonista.

**Medidas.** `.panel`: `color-sheet`, `radius-lg`, `shadow-1`, relleno `panel-pad` (20 px; 16 px en el celular). `.card`: `radius-card` y 20 px de relleno. Ambas llevan un borde `color-edge` (transparente en claro, un filete en oscuro). `.well` es el recuadro tenue de adentro (`color-surface-2`, `radius-sm`).

**Estados.** Una tarjeta enlazada sube a `shadow-2` con el mouse y se presiona con escala 0,98. Toda la tarjeta es el área del enlace.

**Lo que provee quien lo usa.** El contenido; un título de panel en `fs-headline`.

**No.** Tarjetas dentro de tarjetas; un borde gris en lugar de la sombra; una tarjeta oscura suelta; estirar una tarjeta a la altura de su vecina.
