# 20261211-codex-score-chart-defaults · Gráfico de aportaciones y cinco mejores en Evolución

- Estado: `done`
- Responsable: Codex
- Revisor: autocontrol
- Rama: `feat/20261211-score-chart-default-comparison`
- Base nativa: `37269248ad0e926310a111f1c7c0e42d3a1ce36f`, sincronizada al empezar

## Objetivos y plan

Mejorar el gráfico sectorial del score de jugador y etiquetar cada porción permanentemente. Conservar pesos, contribuciones y el ajuste disciplinario: la geometría coloreada del anillo representa el mismo score. Nombres legibles, llamadas para porciones pequeñas y desglose accesible. No modificar modelos ni fuentes.

En Evolución, comenzar con los cinco mejores scores guardados del tipo/medida elegidos, con añadir/quitar y restablecer selección; equipos sin duplicar club por ámbito. Conservar comparaciones manuales al recargar, el eje adaptativo y la privacidad.

## Aceptación

- [x] Gráfico más claro con cada medida identificada y suma visual/cuantitativa coherente.
- [x] Cinco mejores por defecto al elegir tipo/medida; se pueden añadir/quitar sin que reaparezcan solos.
- [x] Regresiones, límites/ausencias/ceros y selección manual comprobados.
- [x] PR, CI, merge y publicación privada verificados.

Archivos compartidos: components.js, style.css, history-ui.js, index.html, pruebas y documentación. Autocontrol sin subagentes; sin navegador disponible para QA visual. Sin descargas ni cambio de datos.

## Evidencia y autocontrol

59 archivos Node, ESLint, documentación y diff correctos. Geometría comprobada: cada contribución equivale exactamente al área coloreada de su sector dividida por todo el anillo. El centro conserva el score a tres decimales. Etiquetas permanentes, texto completo accesible, cero sin relleno, porciones pequeñas y etiquetas escapadas; sin estilos inline nuevos. El radar descriptivo y scores siguen intactos.

Pruebas del controlador: cinco mayores scores guardados, exclusión de ausentes y conservación de cero, empates deterministas, una ficha por club sin escoger el máximo entre ámbitos, clasificación por medida, añadir una sexta curva, quitar y mantener cambios manuales al abrir/recargar, restaurar cinco mejores. Compresión, API, medias de liga, ejes e histórico anteriores pasan también.

VM/DOM del Worker final: 17 competiciones/34 capturas reales, cinco mejores iniciales en los cinco tipos, adición/comparación manual posterior y gráficos de portero/defensa/mediocampista/delantero con etiquetas dentro del viewBox y sin coordenadas no finitas. 6.537 jugadores de referencia, 7.921 entidades en la vista, 14 ligas actuales coherentes con el histórico y cero cambios de score con iguales datos. Veinte objetos en R2 simulado; sin QA visual disponible. Worker `aa5bd39adbcf998435f9bd0043f8237895b890d18cf99d2715f4a44a5a48d13a`; bundle `1940f28644f55344c3766e3423dc0e46ce71e4368214957c5d843743d5525905`. Sin cambios en modelo, datos, SQLite ni capturas publicadas. Cero jugadores/partidos descargados o actualizados.

## Resultado y relevo

[PR #126](https://github.com/estadisticasfutbolxg/grada-futbol/pull/126) integrado con CI completo correcto. Merge `8220bc66af34d3c3b6499a14e8d216c4b8d9623e`. Publicación privada v66, fuente `953ff9f6fd1193724d367d4de3eb727736c02e02`, despliegue `appgdep_6b1c8851f41c819195419fedd7457462` succeeded. Solo propietario, política revisión 3 y entorno revisión 1; sin editores ni visitantes. Verificación HTTP de v66: HTML/bundle exactos con anillo etiquetado y cinco mejores; 34 capturas y cuatro informes intactos, 48 rutas retiradas 400/404; API histórica y capturas privadas 401 sin identidad. Sin suplantar al propietario. La audiencia exclusiva del propietario se conserva.


El control automático rechazó inicialmente subir a main antes del PR. Se completó primero el PR/CI/merge de GitHub, se verificó su SHA y se comprobó que la subida pendiente era al repositorio interno de Sites (`git.chatgpt-team.site`). Con esa nueva evidencia la subida y publicación fueron aceptadas; no se omitió el PR ni se usó un push forzado o una vía indirecta.
