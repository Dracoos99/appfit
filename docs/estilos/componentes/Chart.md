# Chart

Un gráfico de línea en SVG, sin librería: la línea que se lee sobre la banda del rango de referencia, los valores sin promediar detrás y el dato más reciente arriba a la derecha.

**Lo que provee quien lo usa.** El título y su subtítulo (qué tramo tiene datos), el valor más reciente con su unidad (`.chart-now`) y el SVG con estas clases: `.chart-band` y `.chart-band-edge` (banda `chart-band` con bordes de 1 px en `color-accent`), `.chart-grid` (tres líneas como máximo), `.chart-detail` (1 px, `chart-detail`), `.chart-halo` (5 px en `color-sheet`, para que la línea no toque los valores de detrás), `.chart-series` (2,25 px, `chart-line`), `.chart-mark-run` (3 px, `chart-mark`) y `.chart-dot` (el último punto, radio 4). La leyenda va debajo.

**Reglas.** Ejes de 12 px (`.chart-axis`), tres etiquetas de tiempo en el celular, el eje sigue lo que se lee (un pico aislado no lo aplasta), etiquetas directas sobre el gráfico y una información al pasar el mouse o tocar. En un gráfico de niveles, zonas `chart-zone-*` suaves, la roja la más pálida.

**No.** Más de tres líneas de cuadrícula; el rojo dominando un estado normal; una leyenda lejos del gráfico.
