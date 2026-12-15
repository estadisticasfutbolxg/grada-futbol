# Resúmenes de carga, jugadores y equipos

- Estado: `review`
- Responsable: Codex
- Revisor: autocontrol
- Rama: feat/20261214-simple-summaries
- Base: 1660af7c1b73ceb4a375e29bdf03087c0c4fe8e8

Simplificar los avisos de carga y actualización, con cifras por competición y detalle desplegable. Explicar el score con puntos fuertes y aspectos a mejorar según datos verificados de la posición o línea. Alcance en interfaz, informes y pruebas. Mantener el cálculo del score y el acceso privado.

Los avisos separan partidos modificados por ID, variación de cobertura y totales de temporada, usando una sola fuente por competición. Al actualizar varias competiciones se cuentan fichas por competición. Los informes detallados quedan plegados.

La descripción de cada jugador usa los percentiles originales de su posición, con un mínimo de diez referencias por eje. Para equipos se compara cada línea con las equivalentes en la misma competición, con cinco equipos como mínimo. Se muestran los extremos en los cuartiles superior e inferior. Sin alterar la puntuación ni reinterpretar los datos ausentes.

Pruebas de percentiles, porteros, muestras pequeñas, empates, ceros, ausencia de datos y recuentos por proveedor. Pasan los 59 archivos Node, ESLint y Ruff. Validación del paquete en Node con DOM simulado. Integración por PR y publicación privada en Sites.
