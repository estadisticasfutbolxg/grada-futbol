# Exploración visual: zoom y comparaciones útiles

- Estado: `review`
- Responsable: Codex
- Revisión técnica: agentes de zoom y gráficos, sin revisión humana independiente
- Rama: `feat/interactive-football-exploration`
- Base nativa: `7be2c31295dae9ea3e5533cf8a9a82d65b4309e6`
- Base GitHub: `78d6b7d46aa78adf10cd7a1f2011ef1067217698`

## Alcance

Usuario solicita zoom en gráfico de dos ejes y mejores/nuevos gráficos. Sustituir curvas superpuestas por cajas/rangos alineados y añadir mapa de frecuencias, fortalezas por líneas de equipo. Zoom con límites, botones, teclado, arrastre y gestos; no abrir una ficha al arrastrar. Filtros, ceros, ausencias, scores canónicos y fichas conservados. Datos y pesos intactos, sin descargas. PR, merge y publicación privada autorizados.

## Reparto

chart_zoom: módulo chart-zoom.js y prueba propia. chart_views: distributions.js (excepto scatter), nuevas vistas y pruebas propias. Root: integración, scatter con viewport, HTML/CSS, documentación, pruebas integradas y publicación.

## Criterios

Distribuciones legibles por fila y escala común; resúmenes verificados sobre scores reales. Mapas con valores/cobertura y ceros distintos de ausentes. Zoom0–100 acotado, tamaño de puntos/texto constante, fichas por clic/teclado, reset y limpieza de eventos. Sin nuevas puntuaciones de equipo: usar el modelo existente. Respetar acceso solo propietario y conservar capturas.

## Implementación y validación

Zoom hasta20× sobre la ventana de percentiles, no sobre el tamaño de textos/puntos; botones, Ctrl/Meta+rueda, arrastre, pinch, teclado y reset. Contenedor estable conserva captura, foco y delegación; navegar limpia listeners. Clic residual tras drag suprimido, pero tap nuevo o Enter en la lista siguen funcionando. Vista se conserva al ocultar ligas y se restablece al cambiar perfil/ejes/modelo. Lista de hasta50jugadores de ventana resuelve puntos coincidentes. SVG ajustado al ancho móvil, rangos legibles fuera del SVG y recorte del área.

Comparación por cajas/rangos alineados y mapa de porcentajes por tramos, en ancho completo legible. Mapa de20equipos con score general, mínimo5PJ y líneas del modelo existente, con coberturas y ausencias explícitas. Dos Bundesliga diferenciadas por país de forma genérica; color de alto nivel ajustado para contraste. Los scores y pesos no cambian.

50 archivos Node y28 pruebas Python correctos; ESLint, Ruff, documentación y diff correctos. Nueve pruebas del controlador de zoom cubren límites, focos, pan/pinch, teclado, scroll normal, captura y eventos residuales; otras pruebas cubren cajas, frecuencias, equipos, ejes, recorte, filtros y resúmenes. Revisión cruzada y correcciones sin pendientes. Datos reales auditados:18grupos,4.234scores,180celdas de frecuencia y top20equipos coincidente con model.overall. SVG de cajas y ventana ampliada exportados y revisados; sin QA en navegador/layout. Worker final SHA256 `b3889830fd0f67ceb7c837d0a48bfee4fdeb7e19d7011e7ead7cf510df1185ae`,381assets/12módulos,9.866.340bytes. Pruebas integradas del artefacto en curso antes de publicación.
