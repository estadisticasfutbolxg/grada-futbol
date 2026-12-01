# Exploración visual: zoom y comparaciones útiles

- Estado: `done`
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

50 archivos Node y28 pruebas Python correctos; ESLint, Ruff, documentación y diff correctos. Nueve pruebas del controlador de zoom cubren límites, focos, pan/pinch, teclado, scroll normal, captura y eventos residuales; otras pruebas cubren cajas, frecuencias, equipos, ejes, recorte, filtros y resúmenes. Revisión cruzada y correcciones sin pendientes. Datos reales auditados:18grupos,4.234scores,180celdas de frecuencia y top20equipos coincidente con model.overall. SVG de cajas y ventana ampliada exportados y revisados; sin QA en navegador/layout. Worker final SHA256 `b3889830fd0f67ceb7c837d0a48bfee4fdeb7e19d7011e7ead7cf510df1185ae`,381assets/12módulos,9.866.340bytes. Pruebas integradas del artefacto completadas antes de publicación.

## Entrega verificada · 1 de diciembre de 2026

[PR #97](https://github.com/estadisticasfutbolxg/grada-futbol/pull/97) integrado con quality correcto, SHA `c288158fd21abb52b81653bcf62781dae947ac58`. **v51**, fuente nativa `251f30cfaac9092f76687bb05942b967c5314cf2`, despliegue `appgdep_6b0f2d6c2c94819185b799d11d474986` succeeded. Worker SHA256 `b3889830fd0f67ceb7c837d0a48bfee4fdeb7e19d7011e7ead7cf510df1185ae`; bundle `711c629e8e180e152ed065d5c76e8979b1f15247530c0c649c4c02c614cf7351`, gzip118.285bytes.

Cuatro arranques VM/DOM del Worker exacto: onces/Fantasy/selecciones y fuente ausente17/18. En cada uno se verifican cajas, mapa de concentración, equipos, zoom programático/pan/reset, fichas y navegación. Referencia completa6.766personas/4.234scores. Se revisan SVG exportados de rangos y ventana ampliada con datos reales; sin prueba de navegador/layout/dispositivo táctil real. Gestos, captura, teclado y supresión de clic residual cubiertos por pruebas automatizadas.

HTTP publicado: HTML/bundle/CSS exactos, nuevo módulo y vistas presentes,36capturas y cuatro informes idénticos por hash a v50;42rutas retiradas400/404; actualización sin identidad401. Acceso solo propietario, política revisión3 y entorno revisión1; sin editores ni visitantes. Ningún jugador/partido descargado o actualizado, sin cambios de capturas/bases/fechas/scores/pesos. Cierre documental posterior sin reconstruir ni desplegar el Worker idéntico.
