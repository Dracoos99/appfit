# Bezel

La bandeja alrededor de la única tarjeta protagonista de una pantalla, como el bisel de un dispositivo.

**Cuándo usarlo.** Una vez por pantalla, para lo que responde la pregunta principal (el estado de algo, la causa de una alerta, la zona de arrastre de una carga).

**Lo que provee quien lo usa.** `<div class="bezel">` con una `.card` (o `.panel`) adentro.

**Medidas.** 6 px de relleno, `radius-xl` (28 px), fondo `color-bezel` y un filete interno `color-divider-soft`. La tarjeta de adentro toma `radius-card` y un filo de luz arriba (`inset 0 1px 0 color-lift`) sobre `shadow-1`.

**No.** Dos bandejas en una pantalla; una bandeja alrededor de una lista.
