# Total de partidos de la jornada

- Estado: `review`
- Responsable: Codex
- Revisor: autocontrol
- Rama: fix/calendar-daily-totals
- Base de Sites: 08d3935d84c87c3a5360c10964decb73a46d4035
- Base de GitHub: c73e156bd340bd604ea3d7c20e2aa7cfaaaabc52

El calendario de GRADA cuenta los partidos de cada día en hora de Madrid, incluidos los que ya han empezado y los finalizados. Excluye aplazados, cancelados y abandonados. Conserva los 14 días, la deduplicación y el aviso de cobertura parcial. El nuevo recuento tiene una clave de caché propia.

- [x] La consulta de ESPN del 26 de diciembre de 2026 contiene siete partidos de Premier League.
- [x] La regresión reproduce siete encuentros en distintos estados. También se comprueban el cambio horario, los descartes y la caché.
- [x] Pasan las pruebas de Node, la verificación de sintaxis y `git diff --check`.

El cambio no actualiza fichas ni estadísticas de temporada. Para compilar el Worker completo hacen falta los artefactos generados de la publicación, que se guardan fuera del repositorio.
