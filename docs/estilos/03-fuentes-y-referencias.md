# Fuentes y referencias

## Tipografías

| Familia | Uso | Autor | Licencia | Dónde |
|---|---|---|---|---|
| Source Sans 3 | Toda la interfaz | Paul D. Hunt, Adobe | SIL Open Font License 1.1 | Google Fonts y el repositorio `adobe-fonts/source-sans` |
| Source Serif 4 | Títulos de documentos imprimibles | Frank Grießhammer, Adobe | SIL Open Font License 1.1 | Google Fonts y el repositorio `adobe-fonts/source-serif` |
| Cascadia Mono (o la monoespaciada del sistema) | Identificadores y código | Microsoft | SIL Open Font License 1.1 | El repositorio `microsoft/cascadia-code` |

- Los archivos de `fonts/` son los subconjuntos latinos (cubren el español completo). Para otros idiomas, usa los subconjuntos `latin-ext` de Google Fonts.
- Las licencias completas están en el grupo **Licencias**. La licencia OFL permite usarlas, incluirlas en apps y redistribuirlas, sin venderlas solas.
- Las familias de respaldo (`Segoe UI`, `system-ui`, `-apple-system`, `Georgia`) cubren el tiempo de carga.

## Principios de Apple (Human Interface Guidelines)

Se tomaron como principios, no como aspecto. Páginas consultadas en developer.apple.com/design/human-interface-guidelines:

| Página | Lo que se tomó |
|---|---|
| Layout | Lo más importante arriba y al inicio; distinguir los controles del contenido |
| Typography | Pocas familias, sin pesos ligeros; jerarquía con peso, tamaño y color |
| Color | No usar el mismo color para significados distintos; no depender solo del color |
| Materials | Los materiales crean profundidad y jerarquía; vidrio con moderación y nunca en la capa de contenido |
| Buttons | Uno o dos botones destacados por vista; distinguir por estilo, no por tamaño; estado presionado; 44 × 44 pt |
| Segmented controls | La pista con la opción elegida elevada |
| Charting data | El dato más reciente visible, ejes legibles, etiquetas directas |
| Toolbars, Disclosure controls, Progress indicators, Onboarding | Barras de herramientas sobre la lista, lo técnico plegado, pasos conectados, bienvenidas breves |
| Accessibility | Tamaño de texto mínimo y objetivos táctiles |

## Accesibilidad (WCAG)

- WCAG 2.1: 1.3.1 (información y relaciones), 1.4.1 (uso del color), 1.4.3 (contraste mínimo, 4,5:1), 1.4.10 (reflujo, sin desplazamiento lateral), 1.4.11 (contraste de lo que no es texto, 3:1), 2.4.7 (foco visible), 2.5.5 (tamaño del objetivo), 3.3.1 (identificación de errores).
- WCAG 2.2: 2.4.11 (el foco no queda oculto).

## Color para datos

- Paleta Okabe–Ito (Masataka Okabe y Kei Ito, *Color Universal Design*), distinguible con las deficiencias de visión del color más comunes: `cat-1` a `cat-4`.

## Criterio de diseño usado al construirlo

El estilo se definió con un agente de diseño y otro de auditoría de experiencia de uso, que trabajaron en rondas hasta 0 hallazgos críticos y 0 altos, con estas guías de criterio:

- **Impeccable**: piso de oficio (contraste, sombras con desplazamiento, sin tarjetas anidadas, sin sobretítulos), disposición (base de 4, prueba de entrecerrar los ojos, «¿son de verdad equivalentes?»), modo de operación (escala fija en rem, una familia, sin secuencias de carga) y temas (el oscuro se compone, no se invierte).
- **Ingeniería de diseño de Emil Kowalski**: curvas con salida fuerte, duraciones de 150 a 250 ms, estado presionado al instante, movimiento según la frecuencia de uso.
- **Guías de gusto** (diseño frontend, diseño visual de alta gama, interfaz minimalista y rediseño de proyectos existentes): un acento, sombras difusas teñidas, sin negro ni blanco puros, píldoras.
- **Guía de diseño tipo Apple**: el peso del material codifica la jerarquía, unidades que siguen el tamaño de texto del usuario, `prefers-reduced-transparency` y `prefers-reduced-motion`.

## Referencias visuales

Siete capturas de páginas de producto de terceros sirvieron de guía estética. No se incluyen ni se copian sus imágenes, logos, tipografías ni textos; se tomaron estos rasgos:

| Referencia | Rasgo tomado |
|---|---|
| Portada oscura con título enorme y una sola acción en píldora | Un protagonista; tres niveles de texto con saltos claros; una acción principal en píldora; navegación que no compite |
| Tarjeta gris clara de esquinas grandes | Radios generosos y superficie apenas distinta del fondo, sin borde duro; controles secundarios redondos y tenues |
| Superficie clara sobre un entorno oscuro y sobrio | Contraste entre la superficie de trabajo clara y la navegación oscura; sombras suaves |
| Portada clara con una cifra en una tarjeta translúcida flotante | La cifra protagonista en un panel de vidrio, con la explicación debajo; navegación en píldora oscura |
| Portada oscura con datos en tarjetas de vidrio | Datos secundarios alrededor del protagonista, legibles y con espacio |
| Título de producto gigante con barra de sección | Tipografía de exhibición muy grande para lo que importa; enlaces tenues con la sección actual resaltada |
| Portada clara mínima | Mucho aire; una acción rellena y una con borde; texto de apoyo breve |

## Equivalencias con el proyecto de origen

El sistema salió de una app web real (React y CSS propio). Algunos nombres se generalizaron: `--beh-*` pasó a `cat-*`, `--chart-baseline` a `chart-band` y `.score-tile-glass` a `.glass-figure`; el resto de los tokens conserva su nombre.
