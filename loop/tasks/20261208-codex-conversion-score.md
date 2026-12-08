# 20261208-codex-conversion-score · Conservar el score al refrescar goles sin minutos

- Estado: `done`
- Responsable: Codex
- Revisor: autocontrol; sin revisión independiente atribuida
- Rama: `fix/20261208-conversion-score-sample`
- Base nativa: `8a6da864e6beafcb02bad7c7af795a9b2bbb2538`, sincronizada el 8 de diciembre
- Issue: no creado
- PR: [#112](https://github.com/estadisticasfutbolxg/grada-futbol/pull/112), integrado
- Objetivo de entrega: merge y despliegue privado

## Objetivo

La captura del usuario muestra Tietz con goles ESPN actualizados (8/12 PJ), pero sin minutos propios para su conversión; FotMob conserva 719 minutos y 6/31 goles/tiros. El recálculo sustituye la conversión verificada de FotMob por un porcentaje sin minutos y bloquea el score. Conservar una conversión independiente con muestra conocida sin alterar goles, imputar minutos ni bajar el mínimo. Revisar además el desbordamiento de la ficha móvil visible en las capturas.

## Alcance y coordinación

`dist/combined.js`, pruebas de fuentes/score, estilos de ficha y documentación. Sin tareas activas compartidas; sin subagentes. Fuera de alcance: refresco general de datos, pesos, mínimos y permisos.

## Aceptación

- [x] Reproducir la actualización parcial de Tietz y restaurar score con procedencia propia.
- [x] Mantener conversión reciente cuando tiene minutos propios; ausencias y conflictos siguen explícitos.
- [x] Ficha móvil: una columna hasta 600 px y rejillas encogibles; sin QA visual disponible.
- [x] Pruebas, PR, CI, merge y publicación privada verificadas.

## Iteración actual

1. Reproducir con goles ESPN recientes sin minutos y FotMob anterior.
2. Conservar conversión con muestra propia y ajustar el detalle móvil.
3. Validar, comparar scores sin actualización y publicar.

## Evidencia

Pendiente. Las capturas del usuario confirman: «Muestra insuficiente por métrica: Conversión % · ESPN · sin minutos». No es un problema de identidad ni posición. Los goles /90 de ESPN siguen ausentes si no hay minutos propios.

## Comprobaciones y autocontrol

- Dos pruebas nuevas fallan contra la base y pasan con el parche: retención de la cohorte independiente y cero publicado. Comprueban además score final, no mutación y ausencia de minutos sin inventarlos.
- Reproducción con las 17 capturas reales y solo las cifras de ESPN verificadas de Tietz actualizadas (8 goles, 38 tiros, 12 PJ, sin minutos): antes score `null`, conversión ESPN 21,05 % sin minutos; después score 0,3194456454, conversión FotMob 19,3548 % /719 minutos. Los goles siguen ESPN y goles /90 siguen desconocidos. Es una reproducción aislada, no una descarga aplicada ni el score exacto del navegador del usuario, cuyos otros jugadores están actualizados.
- Comparación de los 6.537 scores canónicos de las capturas sin actualizar: cero diferencias.
- Auditoría: 8.072 verificaciones de score por competición, 6.537 perfiles, 3.759 ajustes de juego limpio, 2.546 medias, 13.514 contribuciones. 4.110 válidos y 374 pendientes con mínimo cumplido; no se rellenan ausencias.
- 53 archivos Node correctos; ESLint, documentación y diff correctos. Build exacto: 369 activos, 14 módulos.
- Sin refresco general ni cambios en JSON/SQLite; no hay jugadores o partidos descargados/actualizados en producción para esta tarea.
- La infraestructura de navegador del entorno no está disponible (`capabilities: []`, sin CUA). El ajuste CSS responde al desbordamiento de las capturas del usuario; no se presenta como QA visual de móvil realizada.
- Autocontrol: se conserva la procedencia de conversión; el score no toma minutos de otra fuente ni se baja el umbral. Identidad, posición, pesos y permisos intactos.

## Resultado y relevo

PR #112 integrado con CI correcto; main GitHub `94400cd49a6105dc33215338f6a46fa1be7a2260`. La captura del usuario queda explicada por la ausencia de minutos propios en la conversión recalculada de ESPN. Rafik puede tener otra ausencia y no se presume corregido por este cambio.


## Publicación comprobada · 8 de diciembre de 2026

- Fuente nativa `f00e4de1637d0dd862bce6048ec7d89f9de953f5`, remoto verificado. **v59**, despliegue `appgdep_6b1827ddd6ec8191bb260b1740c4dea7` succeeded; entorno revisión 1.
- Worker SHA-256 `08a3c5ee51307a8b56f765f8663428007fd0b580202f32717f01eaf2cf21426f`; bundle `9332d454b028803c0c5177f7ef2d1fe3d1e07b4138fc0a91df9dafc3c6e86306`.
- VM/DOM del Worker exacto: 17 competiciones/34 capturas cargadas, 6.537 referencias, líderes y score primero conservados. No representa prueba visual de layout.
- HTTP con credencial técnica renovada tras publicar: HTML, bundle y CSS exactos; 34 capturas y cuatro informes intactos, 48 rutas retiradas 400/404; actualización sin identidad 401.
- Privacidad comprobada después de publicar: política custom revisión 3, un único propietario, sin editores/grupos/visitantes externos. Sin cambios de acceso.
- El primer intento HTTP con credencial técnica anterior al despliegue falló; al renovar la credencial con get_site se verificó la misma publicación. No se repitió el despliegue.
- Cierre documental posterior: no modifica los activos ni requiere volver a publicar el Worker.
