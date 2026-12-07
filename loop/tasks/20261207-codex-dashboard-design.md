# 20261207-codex-dashboard-design · Diseño de GRADA

- Estado: `done`
- Responsable: Codex
- Revisor: autocontrol, sin aprobación humana registrada
- Rama: `design/football-dashboard`
- Base nativa: `7697086a0ec60255e97a716c06b13ee428e63238`
- Base GitHub: `7dbdad42a0854a0d4c6480ac815afca0a9101de7`
- PR: [#109](https://github.com/estadisticasfutbolxg/grada-futbol/pull/109) y [#110](https://github.com/estadisticasfutbolxg/grada-futbol/pull/110), integrados con CI correcto
- Entrega: merge y publicación privada

## Resultado

Panel editorial de fútbol sobrio: navegación lateral verde oscuro en escritorio, cabecera de campo sutil con título contrastado, números principales más grandes, tarjetas blancas con bordes/sombras suaves, jerarquía tipográfica y espaciado comunes. Cobertura del score con cifras y porcentajes más legibles, tablas con score destacado y controles/focos claros. Comparadores, onces y gráficos mantienen sus funciones y colores de datos.

Hasta 1.100 px, navegación horizontal desplazable y contenido a ancho completo; dos columnas de líderes hasta 820 px y una hasta 560 px, totales en dos columnas en móvil. Países/nombres largos conservan su ajuste. Foco visible, reducción de movimiento e impresión contemplados. Un único CSS, sin nuevas imágenes, dependencias o peticiones de activos propios. No cambia JavaScript, cálculos, estadísticas, bases ni fuentes.

## Validación

53 archivos Node y ESLint correctos. Siete pares de colores de textos principales comprobados por luminancia: contraste entre 4,64:1 y 11,74:1; no equivale a una auditoría de accesibilidad completa. Revisión estática de selectores, cascada, anchos y límites responsive. No hay navegador/CUA ni portal configurado en el entorno: no se afirma QA visual ni de layout real. Build y VM/DOM del Worker final correctos: nuevo encabezado/tema y límites responsive presentes en los activos, 17 competiciones/34 capturas, referencia 6.537 jugadores y los ocho líderes/rankings/navegación conservados. JavaScript del navegador idéntico por SHA256 `fd67883b81314ddfc12c85b8a758f0bc7b4ef6ac32edc248cc8763938caff603`. Worker `e7838824158a255299ceffeb11fdf9582fe856d3f7902add188970e5e71f9ff8`. Publicación privada verificada. Sin nuevas descargas de jugadores ni partidos.


## Revisión de la captura de Sites

La captura nativa de v57 (1.200×750) permite revisar la cabecera y la navegación de escritorio. Se observa un bloque de filtros demasiado alto por una regla antigua que daba toda la fila a la cobertura. Se compacta la fila de país/liga/temporada/cobertura en anchos grandes, manteniendo el ajuste en móvil, para subir las cifras principales. No equivale a una prueba interactiva o móvil.


## Publicación y comprobación final

Primera publicación v57 revisada mediante captura nativa de Sites. Tras compactar los filtros, **v58**, fuente nativa `55323cd000105c7832c89f94b8afd1b95a61f223`, push confirmado; PR #110 HEAD `ccc064471b0ec8257e68becf1c043f1004370612`, merge/main `a398355646e59c3258f5fb0a50eba1465d922d0a`, verificados. Despliegue `appgdep_6b171773800c8191a004061a9a5f0bb1` succeeded; Worker `2f68a55133ba8e51e2f1f4dc884d4ed1eacd836bdd0fcafc81029c7559e11295`. JavaScript y módulos del servidor idénticos al build antes probado en VM/DOM; solo cambian CSS y HTML con su referencia versionada.

Captura nativa de v58 (1.200×750) revisada: navegación, cabecera, filtros compactos y cifras principales visibles, sin recorte en esa vista. Sin prueba interactiva ni visual de móvil o de las secciones fuera de la captura. HTTP posterior correcto: activos exactos, nuevo tema/encabezado presentes, 34 capturas y cuatro informes intactos, 48 rutas retiradas 400/404, actualización sin identidad 401. Solo propietario, política revisión 3 y entorno revisión 1 conservados. Sin nuevas descargas ni cambios en estadísticas o bases.
