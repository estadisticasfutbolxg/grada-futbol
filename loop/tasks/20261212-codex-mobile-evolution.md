# 20261212-codex-mobile-evolution · Evolución legible en móvil

- Estado: `done`
- Responsable: Codex
- Revisor: autocontrol
- Rama: `feat/20261212-mobile-evolution`
- Base nativa: `13b5035d545e1ba2de436552a7d0e3ae4b7af3d3`, sincronización al empezar

## Objetivo y alcance

El usuario consulta principalmente en móvil. Identificar cada curva sin depender solo del color, mejorar el dibujo y eliminar el desplazamiento horizontal de gráfico, leyenda y tablas del evolutivo. Mantener todos los valores/fechas, eje adaptativo común, cortes por ausencias/modelo/cobertura, cinco mejores y añadir/quitar.

## Plan y aceptación

- [x] Gráfico adaptado al ancho disponible, etiquetas junto a las curvas y colores/trazos coherentes con la leyenda.
- [x] Tocar una curva/nombre permite reconocerla y consultar su detalle, con opción para volver a ver todas.
- [x] Leyenda, controles y registros se adaptan al móvil sin ocultar datos ni usar tipografía minúscula.
- [x] Pruebas y autocontrol, PR/CI/merge y despliegue privado verificados.

Archivos: history.js, history-ui.js, index.html, style.css, pruebas y documentación. Sin nuevos datos ni cambios de score/modelo. Sin subagentes; sin navegador disponible para QA visual. Primero integrar PR, después sincronizar fuente interna de Sites y publicar, manteniendo el acceso exclusivo del propietario.

## Evidencia y autocontrol

59 archivos Node, ESLint, documentación y diff correctos. Casos nuevos de ancho SVG 260/320/390/430 px, seis valores coincidentes con etiquetas separadas sin mover coordenadas, patrones distintos, cortes/fechas y etiqueta anterior. Controlador: tocar curva o nombre, consulta de fecha/score, teclado, restablecer sin perder comparación, rótulos de todos los campos para registros verticales. Ceros/ausencias, eje común, cinco mejores y colores estables siguen correctos.

VM/DOM con 17 competiciones/34 capturas reales: ancho 320 en los cinco tipos, cinco curvas iniciales, etiquetas, leyenda con trazos, foco/reset y datos de registros verticales comprobados. 6.537 jugadores de referencia y cero cambios de score con iguales datos. 14 ligas actuales coherentes y 7.921 entidades en la vista; veinte objetos en R2 simulado. Bundle final exacto `14f676d5eeddbe5b17bf6a5ccaf6dca682c9e135f4f5f0318b9c12e5a7558c70`. El último ajuste amplía a 900 px el formato de registros verticales: solo cambian style.css y su enlace versionado en el HTML respecto al Worker probado; módulos de servidor y JavaScript del navegador idénticos por hash. Worker final `2d3ccf366dab9fdb717657f687ddddd325df2c9caaa15b151509ad90bdce5e45`.

Sin QA visual ni medición real de layout en navegador: el entorno no tiene esa capacidad. La eliminación de la anchura mínima y el formato vertical se revisaron en código, con pruebas de geometría/DOM; no se afirma una captura visual de móvil. Modelo, JSON de fuentes, SQLite e histórico persistido intactos. Cero jugadores/partidos descargados o actualizados.

## Resultado y relevo

[PR #128](https://github.com/estadisticasfutbolxg/grada-futbol/pull/128) integrado con CI completo correcto. Merge `d5b5eba8f45e2bd6a03460490d048312ff59cf21`. Publicación privada v67, fuente `c0a756d8d5daaaafae226f9806b8d0f785760919`, despliegue `appgdep_6b1ced0ce08881918060f08d71b883d7` succeeded. Solo propietario, política revisión 3 y entorno revisión 1; sin editores ni visitantes. Verificación HTTP de v67: HTML/bundle/CSS exactos con etiquetas directas, foco, consulta de puntos y registros verticales; ancho mínimo de 620 px retirado. 34 capturas y cuatro informes intactos, 48 rutas retiradas 400/404; API histórica y capturas privadas 401 sin identidad. Sin suplantar al propietario. Primero se integra el PR y después se sincroniza el repositorio interno de Sites; no se envía código directamente a main de GitHub. Se mantiene la audiencia exclusiva del propietario.
