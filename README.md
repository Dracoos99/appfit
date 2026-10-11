# Kit de arranque: app de calorías y macros para Perú

Paquete de documentos para construir la app con Claude Code en VS Code. Todo lo investigado y decidido está aquí, de modo que Claude Code no tenga que adivinar y tú puedas revisar cada decisión antes de escribir código.

Fecha de la investigación: 11 de octubre de 2026. Las versiones, precios y límites de planes gratuitos cambian; cada documento indica qué conviene volver a verificar.

## Qué contiene

| Archivo | Para qué sirve | Quién lo lee |
|---|---|---|
| `README.md` | Este índice y los pasos de uso | Tú |
| `CLAUDE.md` | Contexto permanente del proyecto. Claude Code lo carga automáticamente al iniciar cada sesión | Claude Code |
| `PROMPTS.md` | Preparación del entorno y los prompts, uno por fase, listos para copiar | Tú |
| `docs/01-decisiones.md` | Decisiones tomadas, con su porqué y sus alternativas, y las que siguen abiertas | Tú y Claude Code |
| `docs/02-datos-alimentos.md` | Fuentes de datos, licencias, modelo de datos y pipeline de la base de alimentos | Tú y Claude Code |
| `docs/03-motor-calculo.md` | Fórmulas, objetivos, macros, límites de seguridad y casos de prueba | Tú y Claude Code |
| `docs/04-fases.md` | Funcionalidades y plan por fases con criterios de aceptación | Tú y Claude Code |
| `docs/05-estilos.md` | Sistema de diseño de la interfaz, su adaptación a Android y lo pendiente. La copia del sistema está en `docs/estilos/` | Tú y Claude Code |
| `docs/desarrollo.md` | Instalación, comandos, compilaciones con EAS y solución de problemas | Tú y Claude Code |

## Cómo usarlo

1. Crea la carpeta del proyecto (por ejemplo `app-calorias`) y copia dentro todo este kit, respetando la estructura (`CLAUDE.md` en la raíz, la carpeta `docs/` al lado).
2. Lee `docs/01-decisiones.md`. Las decisiones abiertas ya se resolvieron en el arranque, el 11 de octubre de 2026, y están en la sección "Decisiones del arranque".
3. Sigue la sección "Antes del primer prompt" de `PROMPTS.md` para dejar listo el entorno.
4. Abre la carpeta en VS Code, inicia Claude Code y usa los prompts en orden, una fase por sesión.

## Resumen de lo decidido

- **Producto**: app Android (APK) local y sin cuentas en la primera versión, pensada para abrirse después a tus cercanos y a un público más amplio.
- **App**: AppFit (`com.jeijei.appfit`), solo para adultos, con números en formato de Perú y tema claro y oscuro.
- **Stack**: React Native con Expo SDK 57 (TypeScript), estilos con `StyleSheet` y tokens tipados, SQLite en el dispositivo con búsqueda de texto completo, y un pipeline de datos en Python que genera la base de alimentos. El APK se compila con EAS en la nube.
- **Datos**: Tablas Peruanas de Composición de Alimentos del INS/CENAN (edición 2025) como base, Open Food Facts para códigos de barras y USDA para completar nutrientes faltantes.
- **Cálculo**: Mifflin-St Jeor o Katch-McArdle para la tasa metabólica basal, factor de actividad para el gasto total, objetivo por ritmo semanal, proteína por kilo de peso, grasa como porcentaje de las calorías y carbohidratos como el resto.
- **Orden de trabajo**: cimientos, datos, motor de cálculo, diario, código de barras, seguimiento y recetas. Después, gasto adaptativo, cuentas y sincronización, IA y publicación.

## Los tres riesgos que conviene tener presentes

1. **Los platos preparados no tienen un valor único.** Las tablas oficiales dan promedios de menús de restaurante por 100 g, con mucha variación y sin tamaño de porción. El detalle y la forma de manejarlo están en `docs/02-datos-alimentos.md`.
2. **Los productos envasados peruanos tienen poca cobertura** en bases abiertas, y en Perú la tabla nutricional en la etiqueta no es obligatoria. Parte del catálogo tendrás que construirlo tú, producto por producto.
3. **La licencia de los datos del INS.** La edición 2025 autoriza la reproducción citando la fuente, pero conviene confirmarlo por escrito antes de compartir el APK con otras personas.
