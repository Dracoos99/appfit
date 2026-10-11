# SegmentedControl

Elegir una opción entre dos a cinco excluyentes: una pista gris en píldora con la opción elegida elevada en blanco, como el control segmentado de iOS.

**Lo que provee quien lo usa.** Un contenedor `.seg` con `role="group"` y `aria-label`, y un `<button>` por opción con `aria-pressed`.

**Medidas.** Pista `color-surface` con 3 px de relleno y 20 px de radio; opciones de 34 px (44 px en el celular), `fs-footnote` en peso 500. La elegida: `color-key`, peso 600 y `shadow-key`.

**Estados.** Encima (solo mouse): `color-hover-wash`. Presionado: `color-divider` y escala 0,97. Foco: el anillo rodea la opción sin cortarse.

**No.** Más de cinco opciones (usa una lista); opciones que no son excluyentes (usa casillas).
