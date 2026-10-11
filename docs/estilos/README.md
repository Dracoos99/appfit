Un estilo sobrio, de inspiración Apple, para herramientas que una persona abre para saber algo de un vistazo y actuar: apps de celular, sitios web, paneles y sistemas internos. Una navegación oscura y discreta enmarca una superficie de trabajo clara; cada pantalla tiene un solo protagonista, la tipografía de lo importante es grande y apretada, las acciones son píldoras y la profundidad es suave, en tres planos. Se toman los **principios** de las interfaces de Apple, nunca su marca, sus tipografías propietarias ni sus íconos.

## Principios

1. **Un protagonista por pantalla.** Con la pantalla borrosa (la prueba de entrecerrar los ojos) se distinguen el primer elemento, el segundo y los grupos. Todo lo demás se subordina por tamaño, peso y brillo.
2. **Tres niveles de texto como máximo** en un bloque: `color-text`, `color-text-secondary` y `color-text-muted`, separados a la vez por tamaño (al menos 1,3 veces), peso y brillo.
3. **Una sola acción rellena por vista** (`.btn-primary`); las demás, con borde (`.btn-secondary`) o como enlace (`.btn-ghost`). El estilo, no el tamaño, distingue la acción preferida.
4. **Profundidad, no bordes.** Tres planos que se distinguen a simple vista (`color-chrome`, `color-bg`, `color-sheet`) y tres elevaciones (`shadow-1`, `shadow-2`, `shadow-3`). Entre el terreno y la tarjeta no hay filete.
5. **El color nunca es la única señal.** Un estado lleva siempre su color, su ícono y su texto.
6. **Movimiento solo para responder** a una acción o explicar un cambio. Nada se anima al cargar ni al desplazarse.
7. **Bloques oscuros completos y con intención:** la navegación es un bloque oscuro entero; nunca una tarjeta oscura suelta en una página clara.

## Voz y texto

- Escribe en lenguaje simple, de tú, con frases cortas y en voz activa. Nombra las cosas como las reconoce la persona, no como las construye el sistema («Avisos», no «configuración de notificaciones push»).
- Un botón dice exactamente lo que hace, con verbo: «Guardar cambios», «Marcar todas como revisadas», «Borrar mi cuenta para siempre». El resultado se confirma con las mismas palabras («Listo: se guardaron los cambios»).
- Lo que se puede deshacer no pide confirmación: se hace y se ofrece «Deshacer». Lo que no se puede deshacer se confirma en la página (nunca con un diálogo del navegador) y, si es grave, pide escribir una palabra.
- Un error dice qué pasó y cómo arreglarlo, sin disculpas ni vaguedades: «No pudimos guardar. Revisa tu conexión e inténtalo de nuevo».
- Un dato que falta es «Sin dato»; uno que no existe para esa fila, «No aplica». Ambos más tenues que un dato.
- Tono sereno, sin alarmar: describe el cambio («se movió menos de lo habitual»), no un juicio.
- Mayúscula solo al inicio (como en una oración). Sin sobretítulos en mayúsculas sobre un título, sin emoji y sin signos de exclamación.
- Cifras con números tabulares (`font-variant-numeric: tabular-nums`) y la unidad separada por un espacio: «44 px», «1 166 ms», «5 min».

## Color

- **Neutros apenas fríos.** El terreno es `color-bg`; las tarjetas, `color-sheet` (1,04:1 entre ambos: los separa la sombra, no un borde); los pozos, `color-surface` (etiquetas neutras, pistas, esqueletos) y `color-surface-2` (un recuadro tenue dentro de una tarjeta). Sin negro ni blanco puros en superficies grandes.
- **Tinta en tres pasos:** `color-text`, `color-text-secondary` y `color-text-muted` (este último a 5,6:1 sobre el terreno). Nunca un gris por debajo de 4,5:1.
- **Entorno oscuro:** `color-chrome` para la navegación, `color-chrome-raised` para la sección actual, texto en `color-on-dark` y `color-on-dark-muted`, foco en `color-focus-on-dark`.
- **Un solo acento, cobalto, solo para lo interactivo:** enlaces, foco, selección y controles (`color-accent`). Los controles rellenos usan `color-accent-fill` con texto `color-on-accent`. El acento nunca indica un estado y se aparta en tono del verde de «correcto».
- **Estados:** verde, ámbar y rojo (`color-status-green`, `color-status-amber`, `color-status-red`), cada uno con su fondo `-bg`; texto del estado sobre su fondo a 5:1 o más, siempre con ícono y texto. Las acciones destructivas usan el rojo: con borde (`.btn-danger`) y, en la confirmación, relleno (`color-danger-fill`).
- **Datos:** la línea que se lee en `chart-line`, los valores sin promediar detrás en `chart-detail`, la banda del rango de referencia en `chart-band` con bordes finos en `color-accent`, los puntos fuera de rango en `chart-mark`. Zonas de nivel suavizadas (`chart-zone-*`); la roja es la más pálida, para que nunca domine. Categorías con la paleta Okabe–Ito (`cat-1` a `cat-4`) y un gris tranquilo para el reposo (`cat-rest`).
- **Ningún color literal en un componente:** todo sale de los tokens.

### Tema oscuro: compuesto, no invertido

El tema oscuro reasigna los mismos tokens; los componentes no cambian.

| Rol | Claro | Oscuro |
|---|---|---|
| Navegación (`color-chrome`) | `#17191e` | `#0b0c0f`, el plano más oscuro |
| Terreno (`color-bg`) | `#f1f2f4` | `#141519` |
| Tarjeta (`color-sheet`) | `#fcfcfd`, separada por sombra | `#1d1e23`, con un filete (`color-edge`) |
| Pozo (`color-surface`) | `#e8eaee` | `#2b2d33`, más claro que la tarjeta |
| Tinta | `#16181c`, `#3f434a`, `#5b6069` | `#eceef1`, `#c3c7ce`, `#9ea4ad` |
| Acento de texto | `#1f5fd0` | `#7ea8ff` |
| Relleno de controles | `#1f5fd0` | `#2a66dc`, más profundo, detrás de texto blanco |
| Estados | `#1b6e3a`, `#8a5a00`, `#b3261e` | `#5ccf86`, `#f0b14a`, `#ff8b82` |

- En oscuro, una superficie se eleva **aclarándose**, porque la sombra casi no se ve.
- El tema oscuro es solo de pantalla: el papel y el PDF se imprimen en negro sobre blanco.
- La apariencia se elige entre «Automática», «Clara» y «Oscura». Se aplica antes del primer cuadro (un script de una línea pone `data-theme` en `<html>`), para que no haya un destello claro.

## Tipografía

- **Una sola familia en la interfaz:** Source Sans 3 (`font-ui`). Source Serif 4 (`font-serif`) solo para títulos de documentos que se leen o se imprimen. Monoespaciada (`font-mono`) solo para identificadores, código y formatos de archivo.
- **Escala fija en rem, sin tamaños fluidos:** 12, 14, 16, 18, 24 y 34 px (`fs-caption`, `fs-footnote`, `fs-body`, `fs-headline`, `fs-title`, `fs-display`), más `fs-lead` y `fs-hero`. Nada por debajo de 12 px.
- **Pesos:** 400 para el cuerpo, 600 para valores, nombres y botones, 700 para títulos de pantalla y numerales. Nada por debajo de 400.
- **Interletrado según el tamaño:** −0,03 em en el título de pantalla, −0,025 em en exhibición, −0,015 em en 24 px, −0,01 em en 18 px y 0 en el cuerpo. **Interlineado inverso:** 1,04 a 1,12 en exhibición, 1,18 en 24 px, 1,35 en frases y 1,5 en el cuerpo.
- **Medida:** unos 60 caracteres (`measure`) en el texto de lectura. Títulos con `text-wrap: balance`, párrafos con `text-wrap: pretty`.

| Estilo | 0–720 px | 721–1023 px | 1024–1179 px | 1180 px o más |
|---|---|---|---|---|
| Título de pantalla (`hero-*`) | 40 px | 44 px | 44 px | 56 px |
| Título de detalle (`display`, `display-lg`) | 34 px | 34 px | 44 px | 44 px |
| Frase protagonista (`lead`, `lead-lg`) | 24 px (`title`) | 28 px | 28 px | 34 px |

- El título de una pantalla que es la pantalla misma (Inicio, una lista, el perfil) usa `hero-*`, con una línea de 18 px en `color-text-secondary` debajo. El de una pantalla que sirve a otra (un detalle) usa `display`.

## Espaciado y retícula

- **Base de 4 px** (`space-1` a `space-12`): de 4 a 8 px dentro de un grupo, de 16 a 24 px entre grupos y de 32 a 48 px entre secciones. Más espacio arriba de un título que debajo.
- **Celular (hasta 720 px):** una columna, margen lateral de 16 px, objetivos de 44 px (`tap`) y una barra de navegación en píldora oscura y translúcida que flota abajo (`.tabbar`). El foco del teclado nunca queda bajo ella (`scroll-padding-bottom` de 6 rem en `html`).
- **Tableta (721 a 1023 px):** la marca arriba y las secciones en una píldora oscura.
- **Escritorio (1024 px o más):** columna lateral oscura de 224 px (`side-width`, `.sidebar`). Contenido de hasta 1240 px (`page-max`), alineado a la izquierda de su columna, con 32 px de margen (`gutter`); los formularios, centrados en 640 px (`form-max`). Dos columnas cuando hay algo que acompañar (una lista y sus herramientas, un gráfico y su explicación).
- Sin desplazamiento lateral de la página a 390, 820 ni 1440 px, incluso con nombres de 40 caracteres o una palabra de 48 letras.

## Profundidad y superficies

- **Tres planos:** entorno oscuro (`color-chrome`), terreno (`color-bg`) y tarjetas (`color-sheet`). Un plano flotante (la barra del celular, un menú) con `shadow-3` y material translúcido.
- **Tres elevaciones y nada más:** reposo (`shadow-1`), encima con el mouse (`shadow-2`) y flotante (`shadow-3`). Sombras dobles, con desplazamiento y desenfoque, teñidas con la tinta; nunca negras puras ni duras.
- **Sin bordes duros entre el terreno y la tarjeta.** La tarjeta lleva un borde `color-edge` (transparente en claro), para que el contraste alto de Windows dibuje su contorno.
- **Una bandeja por pantalla** (`.bezel`, `radius-xl`): la tarjeta protagonista va dentro de un borde más oscuro de 6 px (`color-bezel`) con un filo de luz arriba (`color-lift`), como el bisel de un dispositivo. Ninguna otra tarjeta la lleva.
- **Vidrio solo para lo que flota sobre contenido que se desplaza y para la cifra protagonista** (`.glass-figure`, `color-glass`), siempre sobre un fondo teñido y con desenfoque de 14 a 20 px. Sólido si el sistema pide menos transparencia (`prefers-reduced-transparency`).
- **Sin tarjetas dentro de tarjetas:** lo que va dentro de una tarjeta es un recuadro tenue sin sombra (`.well`, `color-surface-2`).

## Forma

- Píldora (`radius-pill`) para botones, etiquetas, pestañas, controles segmentados y navegación.
- 28 px (`radius-xl`) para la bandeja, 22 px (`radius-card`) para las tarjetas protagonistas, 16 px (`radius-lg`) para paneles, 14 px (`radius-md`) para avisos y recuadros dentro de una tarjeta y 10 px (`radius-sm`) para campos y pozos.
- En plataformas nativas, las esquinas son continuas (la curva suave de iOS), no arcos circulares.

## Estados e interacción

- Todo elemento interactivo tiene **reposo, encima (solo con mouse: `@media (hover: hover) and (pointer: fine)`), foco visible, presionado y deshabilitado.**
- **Foco:** anillo de 2 px en `color-accent` con 2 px de separación; en la navegación oscura, `color-focus-on-dark`. Los campos suman un halo de 4 px en `color-accent-wash`.
- **Presionado:** al instante, escala 0,97 en botones, pestañas y segmentos, y 0,98 en tarjetas y filas enlazadas.
- **Deshabilitado:** un relleno plano apagado (`color-surface` y `color-text-muted`) con su motivo escrito al lado, no una copia pálida del botón activo.
- **Objetivos de 44 px en el celular** para botones, pestañas, segmentos, casillas con su etiqueta y deslizadores; en escritorio, al menos 24 px con un área de toque mayor.
- **Estados vacíos** con un círculo de ícono, un título y el siguiente paso (`.empty`). **La carga tiene la forma de lo que llega** (`.skeleton`): título, tarjeta protagonista, pestañas y gráfico.
- **«Sin conexión» y «Sin datos recientes» se distinguen a simple vista:** el primero es una banda o un recuadro con el ícono de conexión cortada; el segundo, una etiqueta con contorno (`.tag-outline`), con la cifra sin el color del estado.
- **Controles del navegador con la paleta:** flecha de la lista dibujada, casillas de 24 px, radios de 22 px, deslizador propio, selección de texto en `color-selection` y barras de desplazamiento finas en `color-scrollbar`.

## Movimiento

- Solo para responder (presionar, pasar el mouse) o para algo que aparece por un evento: sube 4 px y se funde en `dur-appear` (250 ms).
- De 150 a 250 ms (`dur-press` 160 ms, `dur-hover` 200 ms, `dur-appear` 250 ms) con una salida fuerte (`ease-out`: `cubic-bezier(0.23, 1, 0.32, 1)`); color y sombra con `ease-hover`. Nunca `ease-in`.
- Con «reducir movimiento» nada se desplaza ni crece: quedan los cambios de color, sombra y opacidad. El brillo de los esqueletos se detiene.

## Accesibilidad

- WCAG 2.1 AA en todo el texto y los controles; contornos de controles, anillos de foco e íconos con significado a 3:1 o más.
- Navegable con teclado; el foco nunca queda tapado por una barra fija.
- Respeta `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-color-scheme` y el contraste alto de Windows (`forced-colors`): cada plano conserva su contorno y el elemento elegido usa los colores de resalte del sistema.
- Las etiquetas que el contexto ya dice (por ejemplo, «Nombre» junto al nombre) quedan solo para los lectores de pantalla.

## Iconografía

- Una sola familia de trazo (grupo **Icons**): cuadrícula de 24 × 24, trazo de 2 px, extremos y uniones redondeados, sin relleno. En código se dibujan con `stroke="currentColor"` para tomar el color del texto; los archivos van en tinta `#16181c`.
- Tamaño de 16 px junto a texto de 14 a 16 px, 14 px en botones chicos y 24 px en un círculo de 52 px en los estados vacíos.
- Estados: `check-circle` (correcto), `alert-triangle` (atención) y `alert-octagon` (crítico), siempre con su palabra.
- Un ícono acompaña a su texto; solo, lleva una etiqueta accesible. Sin emoji ni glifos tipográficos en lugar de íconos.
- Para un ícono que no está en la familia, usa Lucide (licencia ISC), que comparte la misma gramática de trazo, y respeta el mismo grosor.

## Lo que no se hace

- Sobretítulos (etiquetas chicas en mayúsculas sobre un título), bordes laterales gruesos de color, texto con degradado, tarjetas anidadas, sombras duras.
- Degradados de fondo de azul a violeta, emoji como decoración, tres tarjetas iguales en fila cuando no son equivalentes.
- Una tarjeta oscura suelta en una página clara.
- Animar la entrada de los elementos al cargar o al desplazarse.
- Copiar logos, íconos, fotos o tipografías de las referencias de inspiración.
