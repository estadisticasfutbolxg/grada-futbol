# 20261209-codex-history-comparisons · Comparar varias evoluciones

- Estado: `review`
- Responsable: Codex
- Revisor: autocontrol
- Rama: `feat/20261209-history-comparisons`
- Base nativa: `b06a7adb0d5c20d77bfdd67ee1104d1bee02cde1`, sincronizada el 9 de diciembre
- PR: pendiente
- Objetivo de entrega: merge y despliegue privado

## Objetivo y alcance

Comparar hasta seis jugadores, equipos, onces o selecciones del mismo tipo en un gráfico común de evolución, con colores/leyenda, selección y retirada, tabla comparativa y detalle de la entidad seleccionada. Conservar el score actual/guardado, las ausencias y cortes de comparabilidad. Leer varias entidades de cada archivo histórico en una sola petición, con los mismos permisos y paginación.

Interfaz, gráfico, API de lectura, pruebas y documentación. Sin nuevos cálculos de score, pesos, escrituras de historia, fuentes, datos o permisos. Sin subagentes.

## Aceptación

- [x] Varias curvas con eje temporal común y escala 0–1, colores distintos y nombres.
- [x] Añadir/quitar/restablecer, límite seis y mismo tipo, medidas compartidas, detalle independiente.
- [x] Una lectura por instantánea en la comparación; compatibilidad con consulta de una entidad, límites y permisos.
- [ ] Pruebas, PR, CI, merge y publicación privada verificadas.

## Evidencia y autocontrol

57 archivos Node correctos; casos finales de API, gráfico e interfaz correctos, ESLint, documentación y diff correctos. Pruebas nuevas: dos series leen dos archivos para dos capturas; cero/ausente, límites/duplicados/consultas ambiguas, fechas alineadas, colores independientes, seis curvas, retirada/foco sin perder otras entidades, reinicio de tipo, medidas compartidas y búsqueda sin resultados.

VM/DOM del Worker final exacto: 17 competiciones/34 capturas y dos curvas en cada uno de los cuatro tipos con datos reales publicados; leyenda y tabla comparativa presentes, getter de España coherente, dos registros en R2 simulado, 7.907 entidades y cero cambios de score con iguales datos. No es QA visual de navegador/móvil. Worker `6b921616eb7b3268ed2e1e6e86027173eb0b7519b67c5ef7fb4c7c142f5be382`, bundle `b6c251d5280833fa2ae3b5b30392c05b25be50240e0b4c43e3cad36e30f0ecb7`.

Modelo `29501f83441b8567e514663be8c1574b9ddd748dce07eb72c56f09fa39e18a52` y baseline intactos. No se descargan ni actualizan jugadores o partidos ni se modifican SQLite. Comparar es una lectura de historia, sin nuevos registros salvo la inicialización de propietario ya existente.

## Resultado y relevo

Implementación y autocontrol terminados; pendientes PR, CI, merge y despliegue privado. La interfaz mantiene hasta cinco entidades fijadas más la seleccionada (seis curvas), permite elegir el detalle desde la leyenda y conserva colores de las entidades que siguen visibles. El parámetro antiguo de una entidad mantiene su contrato. No se cambia audiencia ni autorización de las API.
