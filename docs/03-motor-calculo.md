# 03 · Motor de cálculo

Especificación de las fórmulas, los objetivos, el reparto de macronutrientes y los límites de seguridad. El motor es un módulo de TypeScript puro, sin dependencias de interfaz ni de base de datos, cubierto por pruebas unitarias con los casos de la sección 8.

Las fórmulas y los rangos citados provienen de las fuentes listadas al final. Los valores por defecto marcados como "decisión de diseño" son elecciones razonables dentro de esos rangos, pensadas para que el usuario pueda ajustarlas.

## 1. Términos

| Término | Sigla | Significado |
|---|---|---|
| Tasa metabólica basal | TMB | Energía que el cuerpo gasta en reposo |
| Gasto energético total diario | GET | TMB multiplicada por el factor de actividad. En inglés, TDEE |
| Déficit calórico | | Comer menos que el GET para perder grasa |
| Superávit calórico | | Comer más que el GET para ganar masa muscular |
| Mantenimiento | | Comer el GET |
| Recomposición corporal | | Perder grasa y ganar músculo a la vez, cerca del mantenimiento |
| Masa libre de grasa | MLG | Peso menos la masa grasa |
| Índice de masa corporal | IMC | Peso en kg dividido entre la estatura en metros al cuadrado |

## 2. Datos de entrada

| Dato | Unidad | Validación |
|---|---|---|
| Sexo para la fórmula | masculino o femenino | Obligatorio siempre, porque el piso de calorías depende de él |
| Fecha de nacimiento | fecha | La edad se toma en años cumplidos a la fecha del cálculo. Mínimo 18 años: la app es solo para adultos |
| Estatura | cm | 120 a 230 |
| Peso | kg | 30 a 300 |
| Porcentaje de grasa corporal | % | Opcional, de 3 a 60 |
| Nivel de actividad | categoría | Uno de los cinco de la sección 4 |
| Objetivo y ritmo | categoría y % | Sección 5 |

Por encima de los 80 años el cálculo se permite con una nota: la ecuación se desarrolló con personas de 19 a 78 años y es menos precisa fuera de ese rango.

## 3. Tasa metabólica basal

**Mifflin-St Jeor** (por defecto):

```
TMB masculino = 10 × peso(kg) + 6.25 × estatura(cm) − 5 × edad(años) + 5
TMB femenino  = 10 × peso(kg) + 6.25 × estatura(cm) − 5 × edad(años) − 161
```

**Katch-McArdle** (cuando el usuario indica su porcentaje de grasa):

```
MLG = peso × (1 − grasa% / 100)
TMB = 370 + 21.6 × MLG
```

Katch-McArdle se prefiere cuando hay un porcentaje de grasa confiable, porque refleja mejor a personas muy musculosas o con mucha grasa. Un porcentaje mal estimado empeora el resultado, así que la app debe explicarlo al pedir el dato.

## 4. Gasto energético total

```
GET = TMB × factor de actividad
```

| Nivel | Factor | Descripción para el usuario |
|---|---|---|
| Sedentario | 1.2 | Trabajo de escritorio y poco o ningún ejercicio |
| Ligero | 1.375 | Ejercicio suave 1 a 3 días por semana |
| Moderado | 1.55 | Ejercicio 3 a 5 días por semana |
| Alto | 1.725 | Ejercicio intenso 6 a 7 días por semana |
| Muy alto | 1.9 | Trabajo físico o doble sesión de entrenamiento |

El factor de actividad es la mayor fuente de error de toda la estimación, porque la gente tiende a sobrestimar su actividad. Por eso el GET inicial se presenta como punto de partida y la fase 7 lo corrige con datos reales.

## 5. Objetivos

El usuario elige un objetivo y un ritmo expresado como porcentaje de su peso actual por semana.

| Objetivo | Ritmos disponibles (% del peso por semana) | Por defecto |
|---|---|---|
| Pérdida de grasa (déficit) | 0.25, 0.5, 0.75, 1.0 | 0.5 |
| Mantenimiento | No aplica | |
| Ganancia muscular (superávit) | 0.1, 0.25, 0.5 | 0.25 |
| Recomposición corporal | Fijo: 10 % por debajo del GET | |

```
ajuste diario (kcal) = peso actual(kg) × ritmo(%) / 100 × 7700 / 7
objetivo en déficit       = GET − ajuste
objetivo en superávit     = GET + ajuste
objetivo en recomposición = GET × 0.90
objetivo en mantenimiento = GET
```

La equivalencia de 7 700 kcal por kilo es una aproximación. La investigación de Hall y colaboradores muestra que la regla clásica sobrestima la pérdida de peso porque el gasto baja a medida que el cuerpo adelgaza. Por eso la app habla de "ritmo estimado" y nunca promete una fecha exacta.

## 6. Límites de seguridad

Se aplican en este orden después de calcular el objetivo.

| # | Regla | Aplica a | Efecto |
|---|---|---|---|
| 1 | Edad menor de 18 años | Déficit, superávit y recomposición | Bloqueado. Solo se ofrece mantenimiento, con un mensaje que recomienda consultar a un profesional |
| 2 | IMC menor de 18.5 | Déficit y recomposición | Bloqueado, con la explicación. Se ofrecen mantenimiento y superávit |
| 3 | Tope de déficit: 25 % del GET | Déficit | El ajuste se recorta a ese máximo |
| 4 | Piso: 1 200 kcal (femenino) y 1 500 kcal (masculino) | Déficit y recomposición | `objetivo = máx(objetivo, piso)`, sin superar nunca el GET |
| 5 | Tope de superávit: 20 % del GET | Superávit | El ajuste se recorta a ese máximo |
| 6 | Objetivo por debajo de la TMB | Todos | Nota informativa, sin bloqueo |

- **Bloqueado** significa que el motor no devuelve un objetivo: devuelve un resultado de tipo bloqueo con el código del motivo, y la pantalla ofrece las alternativas permitidas.
- El formulario no acepta perfiles de menores de 18 años. La regla 1 se mantiene en el motor como protección por si un dato llega sin pasar por el formulario, por ejemplo desde un respaldo restaurado.
- Si el GET ya está por debajo del piso (regla 4), el objetivo queda igual al GET, es decir, mantenimiento, y la app explica que no hay margen para un déficit seguro.
- Cuando un límite modifica el objetivo, la app lo dice y muestra el **ritmo real estimado** en lugar del solicitado: `ritmo real (kg/semana) = (GET − objetivo) × 7 / 7700`.
- Los pisos de 1 200 y 1 500 kcal son una decisión de diseño conservadora dentro de los rangos de las guías del NHLBI para dietas bajas en calorías. Esas guías recomiendan perder de 1 a 2 libras por semana con una reducción de 500 a 1 000 kcal al día, y no usar de forma rutinaria dietas de menos de 800 kcal.
- Embarazo, lactancia y condiciones médicas quedan fuera del alcance de las fórmulas. El onboarding lo indica y sugiere consultar a un profesional de salud.

## 7. Macronutrientes

Factores de energía: proteína 4 kcal/g, carbohidratos 4 kcal/g, grasa 9 kcal/g y alcohol 7 kcal/g.

**Peso de referencia** (decisión de diseño). Es el menor entre el peso actual y el peso que correspondería a un IMC de 25:

```
peso de referencia = mín(peso actual, 25 × estatura(m)²)
```

Se usa para la proteína y para el mínimo de grasa, de modo que no se inflen en personas con exceso de grasa corporal. El ajuste calórico de la sección 5 usa siempre el peso actual.

**Proteína**, en gramos por kg de peso de referencia (decisión de diseño):

| Objetivo | g/kg |
|---|---|
| Déficit | 2.0 |
| Mantenimiento | 1.6 |
| Superávit | 1.8 |
| Recomposición | 2.0 |

Como referencia, la posición de la International Society of Sports Nutrition indica de 1.4 a 2.0 g/kg al día para la mayoría de personas que entrenan, y valores más altos (2.3 a 3.1 g/kg) para conservar masa magra en personas entrenadas durante un déficit. El artículo no se pudo abrir durante la investigación, así que estas cifras quedan pendientes de contrastar con el texto original.

**Grasa**: 25 % de las calorías objetivo, con un mínimo de 0.6 g por kg de peso de referencia. El 25 % queda dentro del rango aceptable de 20 a 35 % de la energía.

**Carbohidratos**: las calorías restantes.

```
proteína (g)      = g/kg × peso de referencia
grasa (g)         = máx(0.25 × objetivo / 9, 0.6 × peso de referencia)
carbohidratos (g) = (objetivo − 4 × proteína − 9 × grasa) / 4
fibra (g)         = 14 × objetivo / 1000
```

**Modos de configuración**:

| Modo | Qué ingresa el usuario | Validación |
|---|---|---|
| Automático | Nada. Puede ajustar los g/kg de proteína entre 1.2 y 3.0 | Los carbohidratos no pueden quedar negativos |
| Por porcentajes | Porcentaje de las calorías objetivo para cada macro | Deben sumar 100 |
| Manual | Gramos de cada macro | La app muestra la diferencia entre la energía de los macros y el objetivo |

Si una configuración deja los carbohidratos en negativo, no se guarda y la app pide reducir proteína o grasa.

**Otros objetivos diarios**: agua con meta configurable (2 000 ml por defecto, decisión de diseño) y fibra según la fórmula anterior.

### Reglas de redondeo

- Todos los cálculos se hacen con decimales, sin redondeos intermedios. Solo se redondea al mostrar: calorías al entero y macros al gramo.
- Los totales del diario suman las calorías declaradas por la fuente de cada alimento. No se recalculan a partir de los macros, porque las tablas oficiales usan factores específicos por alimento.
- Un nutriente sin dato (`NULL`) no se suma como cero. Si algún alimento del día no tiene dato de un nutriente, el total de ese nutriente se muestra como parcial.

## 8. Casos de prueba

Valores calculados con las reglas de este documento. Las pruebas unitarias deben reproducirlos con una tolerancia de ±0.1 en todas las columnas.

| Caso | Perfil | Actividad | Objetivo | TMB | GET | Objetivo kcal | Proteína g | Grasa g | Carbohidratos g |
|---|---|---|---|---|---|---|---|---|---|
| A | M, 25 años, 80 kg, 175 cm | Moderado | Déficit 0.5 % | 1773.75 | 2749.31 | 2309.31 | 153.1 | 64.1 | 279.9 |
| B | F, 30 años, 62 kg, 160 cm | Ligero | Mantenimiento | 1309.00 | 1799.88 | 1799.88 | 99.2 | 50.0 | 238.3 |
| C | M, 22 años, 68 kg, 178 cm | Alto | Superávit 0.25 % | 1687.50 | 2910.94 | 3097.94 | 122.4 | 86.1 | 458.5 |
| D | F, 45 años, 55 kg, 155 cm | Sedentario | Déficit 1.0 % | 1132.75 | 1359.30 | 1200.00 | 110.0 | 33.3 | 115.0 |
| E | M, 35 años, 90 kg, 180 cm, 20 % grasa | Moderado | Déficit 0.75 % | 1925.20 | 2984.06 | 2241.56 | 162.0 | 62.3 | 258.3 |
| F | F, 20 años, 45 kg, 165 cm | Ligero | Déficit 0.5 % | | | Bloqueado | | | |
| G | M, 40 años, 120 kg, 175 cm | Sedentario | Déficit 0.5 % | 2098.75 | 2518.50 | 1888.88 | 153.1 | 52.5 | 201.0 |
| H | F, 28 años, 70 kg, 165 cm | Moderado | Recomposición | 1430.25 | 2216.89 | 1995.20 | 136.1 | 55.4 | 238.0 |
| I | F, 60 años, 45 kg, 150 cm | Sedentario | Déficit 0.5 % | 926.50 | 1111.80 | 1111.80 | 90.0 | 30.9 | 118.5 |

Qué comprueba cada caso:

- **A**: camino normal con Mifflin-St Jeor. El ajuste es de 440 kcal. Con un IMC de 26.12, el peso de referencia es 76.56 kg y no los 80 kg actuales.
- **B**: mantenimiento sin ajuste.
- **C**: superávit de 187 kcal.
- **D**: el ajuste pedido (605 kcal) supera el tope del 25 % (339.8 kcal), lo que daría 1 019.5 kcal, y entonces actúa el piso de 1 200 kcal. El ritmo real estimado es de 0.145 kg por semana (0.26 %), no el 1 % solicitado.
- **E**: Katch-McArdle con una masa libre de grasa de 72 kg. El peso de referencia es 81 kg.
- **F**: IMC de 16.53. El motor devuelve un bloqueo por la regla 2.
- **G**: IMC de 39.18. El peso de referencia es 76.56 kg, el ajuste de 660 kcal se recorta al tope de 629.6 y el objetivo queda bajo la TMB, lo que genera la nota informativa. Ritmo real estimado: 0.572 kg por semana.
- **H**: recomposición al 90 % del GET. El peso de referencia es 68.06 kg.
- **I**: el GET (1 111.8 kcal) ya está por debajo del piso de 1 200, así que el objetivo es el GET y el ritmo real es cero.

Casos adicionales que las pruebas deben cubrir: valores fuera de rango en cada entrada, edad menor de 18 con cada objetivo en el motor (regla 1) y en la validación del formulario (rechazo), superávit que supera el tope del 20 %, porcentajes que no suman 100 y una configuración que deja los carbohidratos en negativo.

## 9. Tendencia de peso

El peso diario fluctúa por agua y contenido intestinal, así que la app muestra una tendencia suavizada además del dato crudo.

```
tendencia(hoy) = tendencia(ayer) + 0.1 × (peso(hoy) − tendencia(ayer))
```

- La primera tendencia es el primer peso registrado.
- En los días sin pesaje la tendencia se mantiene.
- El factor 0.1 es una decisión de diseño. Un valor mayor reacciona más rápido y filtra menos.

Ejemplo de comprobación, sin redondeos intermedios y con tolerancia de ±0.001: los pesos 80.0, 79.6, 80.2, 79.9 y 79.5 dan las tendencias 80.000, 79.960, 79.984, 79.976 y 79.928.

Esta función se implementa en la fase 5.

## 10. Gasto adaptativo (fase 7)

En lugar de confiar en el factor de actividad, se estima el gasto real a partir de lo que el usuario comió y de cómo cambió su tendencia de peso.

```
GET observado = ingesta media diaria − (cambio de tendencia en kg × 7700 / días transcurridos)
```

Los días transcurridos son los que separan la primera y la última tendencia de la ventana. Ejemplo: entre dos tendencias separadas por 28 días, con una ingesta media de 2 300 kcal y una bajada de 1.2 kg, el resultado es `2300 − (−1.2 × 7700 / 28) = 2630 kcal`.

Diseño inicial, que habrá que afinar con datos reales:

- Ventana móvil de 28 días transcurridos. No se calcula con menos de 21.
- Requisitos para calcular: al menos 80 % de los días con registro marcado como completo y al menos 2 pesajes por semana.
- Suavizado: `GET nuevo = 0.7 × GET anterior + 0.3 × GET observado`.
- Un cambio semanal no supera el 10 % del GET anterior.
- La app propone el nuevo objetivo y el usuario lo acepta o lo rechaza. Nunca se cambia sin avisar.

Requisito para las fases anteriores: el diario necesita la opción "día completo", porque un día registrado a medias arruina la estimación.

Cómo quedó en la fase 7 (decisiones F7-1 a F7-5): la ventana termina ayer; un día cuenta si está completo y su energía no es parcial; los pesajes se cuentan en promedio (`ceil(2 × días transcurridos / 7)`); el gasto anterior es el del objetivo vigente; y el objetivo nuevo pasa por los límites de la sección 6 con `computeGoal(…, { tdee })`. El código está en `src/calc/adaptive.ts` y `src/features/progress/adaptive-proposal.ts`.

## Fuentes

- [Mifflin MD, St Jeor ST y otros. A new predictive equation for resting energy expenditure in healthy individuals (1990)](https://pubmed.ncbi.nlm.nih.gov/2305711/)
- [Hall KD y otros. Quantification of the effect of energy imbalance on bodyweight. The Lancet (2011)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3880593)
- [NHLBI. The Practical Guide: Identification, Evaluation, and Treatment of Overweight and Obesity in Adults](https://www.nhlbi.nih.gov/files/docs/guidelines/prctgd_c.pdf)
- [Jäger R y otros. International Society of Sports Nutrition Position Stand: protein and exercise (2017)](https://pubmed.ncbi.nlm.nih.gov/28642676/)
- [Rangos aceptables de distribución de macronutrientes y fibra de los Dietary Reference Intakes, citados en Br J Nutr (2021), tabla 6](https://pmc.ncbi.nlm.nih.gov/articles/PMC9389429/table/T6)

Sin fuente verificada en esta investigación: la fórmula de Katch-McArdle y los factores de actividad son los de uso estándar en calculadoras de nutrición.
