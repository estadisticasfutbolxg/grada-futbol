# 20261211-codex-league-evolution · Ligas y escala adaptativa en Evolución

- Estado: `done`
- Responsable: Codex
- Revisor: autocontrol
- Rama: `feat/20261211-league-evolution`
- Base nativa: `38c3f82baf83a0de98b3661bf528ed741c220655`, sincronización al empezar

## Objetivo y alcance

Comparar hasta seis primeras divisiones en Evolución. Score de liga = media simple de los scores disponibles de sus clubes, cada club pesa igual; cada score de club mantiene la ponderación por minutos ya vigente. Líneas equivalentes y cobertura explícita. Derivar la vista desde los scores de equipo ya guardados, conservando registros originales y hash del modelo. Eje vertical común adaptado a todos los datos visibles, etiquetas reales, margen y ceros/ausencias correctos. Sin alterar cálculos de jugador/equipo ni datos estadísticos.

## Plan y aceptación

- [x] Derivar ligas de los registros reales y hacer coherente el estado actual.
- [x] Integrar tipo Ligas, comparación, líneas y detalle de cobertura, sin escrituras retroactivas.
- [x] Eje adaptativo compartido, robusto con un punto, valores constantes, cero, uno y ausencias.
- [x] Validar API, gráficos e interfaz, documentar, PR/CI/merge/publicación privada.

Archivos: history.js, history-ui.js, app.js, index.html, API histórica, pruebas y documentación. Autocontrol sin subagentes; sin QA visual disponible ni acceso a cachés del usuario.

## Evidencia y autocontrol

59 archivos Node, ESLint, documentación y diff correctos. Pruebas de media con cero/ausencias/ámbitos excluidos, lectura de dos ligas desde registros anteriores con bytes R2 intactos, deltas y cobertura de clubes por medida, rechazo de entidades derivadas al escribir, selector/comparador/líneas/guardado posterior, estado actual igual al histórico y eje común para valores cercanos, constantes, cero, uno y ausencia. No se introducen fixtures en la web.

VM/DOM del Worker final con 17 competiciones/34 capturas reales: cinco tipos comparados y 14 ligas derivadas con score/cobertura iguales al estado actual, 6.537 jugadores de referencia y 7.921 entidades en la vista (7.907 persistidas + 14 derivadas). Veinte objetos en R2 simulado, sin nuevos registros por consultar ligas ni cambios de score con iguales datos. España coherente con Selecciones. Modelo intacto `29501f83441b8567e514663be8c1574b9ddd748dce07eb72c56f09fa39e18a52`. Worker `bbd3e19e2610465eef02fa639843ecd6718ea3569d7d6748b0bbf479838e5a5d`; bundle `4e6b305ad1dd126403b54270d6a269b02436398337b7207c0d1e8610a7ab25d7`.

Sin QA visual disponible. Sin cambios en JSON de fuentes, SQLite, captura publicada de referencia o pesos. Cero jugadores/partidos descargados o actualizados.

## Resultado y relevo

[PR #124](https://github.com/estadisticasfutbolxg/grada-futbol/pull/124) integrado con CI completo correcto. Merge `b2bd68a562cb23e7bad765d8498aa0564a88b6b3`. Publicación privada v65, fuente `0cd09b8fce10c5e365c39e227e7ef1eedb453f0f`, despliegue `appgdep_6b1bfb7ed1ec819190f1af4883edac8c` succeeded. Solo propietario, política revisión 3 y entorno revisión 1; sin editores ni visitantes. Verificación HTTP de v65: HTML/bundle exactos con Ligas y eje adaptativo; 34 capturas y cuatro informes intactos, 48 rutas retiradas 400/404; API histórica y capturas privadas 401 sin identidad. Sin suplantar al propietario. Se conserva la audiencia exclusiva del propietario y el formato persistido de los registros originales.
