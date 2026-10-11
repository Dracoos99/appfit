# Reglas verificables

Cada regla se comprueba en una captura o en el código. Sirven como lista de revisión antes de entregar una pantalla.

## Jerarquía

1. Cada pantalla tiene un protagonista reconocible con la pantalla borrosa.
2. Un bloque protagonista tiene como máximo tres niveles de texto, separados por tamaño (al menos 1,3 veces entre niveles), peso y brillo.
3. La información secundaria es un paso menor de tamaño y va en `color-text-muted`.
4. Una cifra de apoyo nunca es lo más grande ni lo más contrastado de su tarjeta: va en un recuadro tenue, después del nombre y del estado.
5. Una sola acción rellena por vista; las demás, con borde o como enlace.
6. Una lista de cosas parecidas tiene un elemento que pesa más (el primero que necesita atención, a todo lo ancho); lo ya atendido es lo más callado (sin sombra, con un filete).
7. El orden de lectura de una cabecera es título, resumen, aviso y, después, la cifra.

## Tipografía

8. Una sola familia en la interfaz; serifa solo en documentos imprimibles.
9. Escala fija en rem; el título de exhibición sube una vez desde 1024 px y el de pantalla, dos veces (721 y 1180 px).
10. Nada por debajo de 12 px ni de peso 400.
11. Interletrado negativo en tamaños grandes; nunca más de 6 rem ni menos de −0,04 em.
12. Cifras tabulares en todo dato numérico.
13. Texto de lectura de 45 a 75 caracteres por línea.

## Color

14. Base neutra apenas fría en tres planos y un pozo.
15. Un solo acento, reservado a lo interactivo.
16. Los colores de estado solo dicen el estado, con texto e ícono, a 5:1 o más sobre su fondo; también en un gráfico pequeño.
17. Ningún color literal en un componente.
18. Sin negro ni blanco puros en superficies grandes.

## Profundidad y forma

19. Tres planos y tres elevaciones; un plano flotante con `shadow-3`.
20. Sin bordes duros entre terreno y tarjeta; borde transparente para el contraste alto.
21. Una sola bandeja (`.bezel`) por pantalla, alrededor de la tarjeta protagonista.
22. Vidrio solo en lo que flota y en la cifra protagonista, sobre fondo teñido, sólido con menos transparencia.
23. Sin tarjetas dentro de tarjetas.
24. Radios documentados: píldora, 28, 22, 16, 14 y 10 px.
25. Una tarjeta mide lo que su contenido; en una cuadrícula, se alinea arriba y no se estira.

## Espaciado y disposición

26. Escala en múltiplos de 4.
27. Grupos apretados (4 a 8 px), separación entre grupos (16 a 24 px) y entre secciones (32 a 48 px).
28. Dos columnas en escritorio cuando hay algo que acompañar; una en el celular.
29. Dos paneles de una fila terminan casi a la misma altura; si no, el que crece va a todo el ancho debajo.
30. La acción principal de la pantalla entra en la primera pantalla del celular (390 × 844).
31. Un protagonista cabe en una portátil pequeña (1024 × 768).

## Interacción y estados

32. Reposo, encima (solo con mouse), foco, presionado y deshabilitado en todo lo interactivo.
33. Presionado al instante: escala 0,97 en botones y 0,98 en tarjetas.
34. Objetivos de 44 px en el celular; el enlace de un nombre dentro de una tarjeta también.
35. Foco visible en toda superficie, también en la navegación oscura.
36. Deshabilitado es un relleno plano apagado con su motivo al lado.
37. Lo destructivo: botón con borde rojo; su confirmación, en la página, es el botón relleno de rojo.
38. Los estados vacíos dicen qué pasa y cuál es el siguiente paso; la carga tiene la forma de lo que llega.
39. «Sin conexión» y «Sin datos recientes» se distinguen a simple vista.
40. El error de un campo toma el rojo también en foco, con el mensaje debajo y el ícono en la primera línea.
41. Una barra fija de formulario mantiene su altura y un campo enfocado no queda bajo ella.

## Movimiento

42. Solo para responder o explicar un cambio; nada al cargar ni al desplazarse.
43. De 150 a 250 ms con salida fuerte; nunca `ease-in`.
44. Con «reducir movimiento», solo color, sombra y opacidad.

## Navegación

45. La navegación no compite con el contenido: bloque oscuro sobrio (columna, píldora de cabecera, píldora flotante), con la sección actual marcada por superficie, peso y `aria-current`.

## Gráficos

46. El dato más reciente, grande, a la derecha del título; la unidad sobre el eje.
47. Ejes de 12 px, tres líneas de cuadrícula como máximo; tres etiquetas de tiempo en el celular.
48. El eje sigue lo que se lee: un pico aislado no aplasta la línea.
49. Un gráfico en estado normal no está dominado por el rojo.
50. Etiquetas directas sobre el gráfico; la leyenda debajo.
51. Un eje nunca tiene una sola marca ni etiquetas repetidas.

## Tablas

52. Cifras tabulares alineadas a la derecha; en el celular, cada fila es un bloque con sus valores rotulados en las mismas posiciones.
53. Una sombra de desplazamiento solo existe si la tabla desborda.
54. Una columna nunca tiene un ancho fijo que su tabla no cabe.

## Tema oscuro

55. Se compone, no se invierte: la navegación es el plano más oscuro y las superficies se elevan aclarándose.
56. El acento y los estados se aclaran para leerse como texto; los controles rellenos usan un relleno más profundo detrás del texto blanco.
57. Solo de pantalla: el papel sigue en negro sobre blanco.
58. Se aplica antes del primer cuadro.
59. Los componentes solo leen variables: el tema reasigna tokens.

## Accesibilidad y pruebas

60. AA en todo el texto; el color nunca es la única señal.
61. En contraste alto, cada plano conserva su contorno y lo elegido usa los colores de resalte.
62. Ningún control con el estilo por defecto del navegador.
63. Cada pantalla se prueba con datos extremos (un nombre de 40 caracteres, una palabra de 48 letras sin espacios, un título de tres líneas) sin desplazamiento lateral a 390, 820 y 1440 px.
