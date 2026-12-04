# 20261204-codex-team-league-position · Puesto en liga y portada más sencilla

- Estado: `done`
- Responsable: Codex
- Revisor: revisión técnica cruzada por subagente; sin aprobación humana registrada
- Rama: `feat/team-league-position`
- Base nativa: `44bb92a0940c06a7a9b30ca7cf99d7acc654de95`, sincronizada al abrir
- Base GitHub: `a6f163b66f205d60e9e2cc649eb0c94647598749`
- Issue: no creado
- PR: [#101](https://github.com/estadisticasfutbolxg/grada-futbol/pull/101), integrado con CI correcto
- Objetivo de entrega: merge y publicación, conservando el Site privado

## Objetivo

Mostrar en rankings de equipos el puesto publicado de cada club en su liga doméstica, separado del orden GRADA. Retirar el gráfico «Goles vs. goles esperados» de la portada, como pidió el usuario durante el trabajo.

## Alcance y coordinación

Codex modifica interfaz, ficha y publicación. El subagente `australia_storage_audit` se ocupa de conservar los puestos explícitos de ESPN/FotMob en adaptadores y agregación, con pruebas; no toca `app.js` ni `index.html`. Sin cambios de score, pesos, permisos o fuentes activas. No se infieren desempates ni se confunde la fase de liga UEFA con la liga doméstica.

## Aceptación

- [x] Puesto en liga visible en rankings de equipos, manteniendo el score primero.
- [x] Identidad, competición, temporada y fecha de origen conservadas; ausencia explícita.
- [x] La posición doméstica se conserva al consultar liga y torneos; orden GRADA independiente.
- [x] Gráfico de goles vs xG y código sin consumidores retirados.
- [x] Checks pertinentes, PR/merge y despliegue privado verificados.

## Evidencia

Se conservan `row.idx` FotMob y `stats[name=rank]` ESPN. Catálogo independiente ignorado por Git: 14 tablas ESPN / 236 equipos, sin fallos, capturadas el 4 de diciembre de 2026 a las 13:53:32–34 UTC (14:53 Madrid). Unión por los IDs ESPN/FotMob previamente verificados; sin descargar plantillas. El puesto tiene sus PJ y fecha propios, distintos de las estadísticas acumuladas. No se descargan ni modifican jugadores o partidos individuales.

Pruebas finales: 52 archivos Node (también sin el catálogo generado, como en CI), 28 pruebas Python, ESLint/Ruff y documentación correctos. Cuatro casos de UI comprueban score primero, `#` independiente, ordinal, orden ascendente, guiones, fuente/fecha escapada y portada sin nodos antiguos. Auditoría: 8.072 scores/6.537 perfiles, 3.759 ajustes de juego limpio y 2.546 promedios; 4.110 scores canónicos válidos. Comparación exacta de 8.072 scores guardados frente al modelo actual: cero diferencias. Sin cambios de pesos, fórmulas, capturas principales o SQLite.

Revisión cruzada: detectó una carrera al cargar catálogos, selección de puestos futuros de sourceRecords y el valor por defecto LaLiga al omitir league_key. Corregidos y verificados con siete pruebas de dominio. Revisión final cruzada sin bloqueantes; sin aprobación humana registrada.

## Resultado y relevo

Código nativo `a4fdcab3123d5e85f8c1d41893657118629c6e27`, push confirmado; GitHub HEAD del PR `885d8d6665ccf4c1378e2fa476b129924eb67cb3`, merge `23724578081397b873e2e2f41491c89bd9c12b9c`, main verificado. Publicado **v53**, despliegue `appgdep_6b12c87a041c819192318c680f2838d6` succeeded, fuente nativa exacta `a4fdcab3123d5e85f8c1d41893657118629c6e27`. Worker SHA256 `0e3084002e87a9ce7d053ab97ca1bc2f1ccbaa2f6ffe6b344176f1121218e145`; bundle `3522c9536778cc01be2b7b38f86faf5b40665ac669b665f9d7c76d17d9433695`, gzip 120.293 bytes; 369 assets y 14 módulos.

Dos arranques VM/DOM del Worker final exacto: normal 17/17 y fallo 16/17, hasta seis consultas simultáneas y 34 capturas normales; catorce vistas de liga con sus 236 puestos, Madrid 2.º también desde Champions, score primero, faltantes y selecciones/onces/Fantasy/gráficos restantes verificados. Otros cuatro arranques del build anterior completos. Sin QA visual de navegador disponible. Los 74 archivos originales de downloads conservan sus hashes, sin nuevas capturas estadísticas ni SQLite.

Sitio privado del propietario: política revisión 3, sin editores/grupos/visitantes; entorno revisión 1 conservado. HTTP posterior correcto: HTML/bundle/CSS exactos, catálogo 14 ligas/236 puestos, 34 capturas intactas y cuatro informes; 48 rutas retiradas con 400/404, actualización sin identidad con 401. El bearer técnico de comprobación no concede identidad de propietario. No se descargaron jugadores ni partidos individuales: solo 14 tablas de clasificación con 236 clubes.
