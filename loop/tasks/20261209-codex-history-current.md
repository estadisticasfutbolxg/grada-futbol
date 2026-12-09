# 20261209-codex-history-current · Distinguir score actual y captura guardada

- Estado: `done`
- Responsable: Codex
- Revisor: autocontrol
- Rama: `fix/20261209-history-current-comparison`
- Base nativa: `d59921082ac14bebb2b74c96cdd28f0b0935b633`, sincronizada el 9 de diciembre
- PR: [#116](https://github.com/estadisticasfutbolxg/grada-futbol/pull/116), integrado
- Objetivo de entrega: merge y despliegue privado

## Objetivo

España aparece al usuario con 0,702 en Selecciones y 0,718 en Evolución. La captura inicial publicada contiene exactamente 0,7175104912848889 y Selecciones con esos mismos datos da el mismo score y once. El estado actual del navegador del usuario no está accesible desde estas herramientas. Hacer visible score actual frente a último registro, junto a sus diferencias comparables, y permitir registrar el estado cargado sin modificar el anterior ni consultar proveedores.

## Alcance y aceptación

- [x] Comparación con el mismo modelo de la vista actual para los cuatro tipos y líneas de equipo.
- [x] Distinguir ausencia, cambio de modelo/cobertura/perfil y diferencias de datos; no llamar más recientes a datos cuya fecha no se ha verificado.
- [x] Guardado explícito del estado actual, mediante la API de propietario ya existente, sin sobrescribir ni cambiar pesos.
- [x] Pruebas, PR, CI, merge y publicación privada verificadas.

Interfaz de histórico, adaptador de lectura del modelo vigente, pruebas y documentación. Sin nuevos proveedores, pesos, datos descargados o cambios de audiencia. Se conserva la captura inicial 0,718.

## Evidencia y revisión

- España, capturas publicadas: Selecciones 0,7175104912848889, histórico inicial exactamente el mismo valor, 4-2-3-1 y once idéntico. El 0,702 procede del reporte del usuario: no se afirma haber leído su almacenamiento del navegador ni conocer qué captura concreta difiere.
- 57 archivos Node correctos; pruebas del histórico repetidas con los cambios finales: cuatro casos correctos. ESLint, documentación y diff correctos.
- Caso 0,702 /0,718 simulado con la API privada real y R2 doble: muestra ambos, delta −0,016 y, al registrar, conserva la serie [0,702, 0,718]. No se sirve esa fixture en la web. Guardado durante actualización impedido; reintentos anteriores conservados.
- VM/DOM del Worker final exacto con 17 competiciones/34 capturas y cuatro tipos: getter de España idéntico al modelo de la vista Selecciones; dos registros en R2 simulado, 7.907 entidades y cero cambios de score con iguales datos. Sin infraestructura para QA visual/móvil.
- Worker `3d4b83053bc89ba22aad1eec29b4bb32c99b08a7d34288840b38c34c76673eee`, bundle `6f10926553db85714df8af09a4801395250e4c7fd80738eb47dba31c0b37dee7`.
- Modelo `29501f83441b8567e514663be8c1574b9ddd748dce07eb72c56f09fa39e18a52` intacto; archivo inicial conservado. Sin nueva descarga de jugadores/partidos ni cambios de JSON fuente o SQLite.

## Resultado y relevo

Implementación y entrega terminadas: PR #116 integrado con CI correcto y v61 publicada. La mejora distingue estado cargado y guardado, sin alterar un registro histórico para hacerlo coincidir artificialmente con la vista actual. La cuenta real del propietario puede registrar sus datos cargados; estas herramientas no suplantan su identidad ni escriben el valor 0,702 del reporte como si fuera una medición verificada.


## Publicación comprobada

Fuente nativa `e5b9f2d0c3af07ac15281cb0a2cb7eef43caf093`, remoto verificado. GitHub main después del PR #116 `52d4251ca9f441ca77a74e5104b8dd05175f0db3`. **v61**, despliegue `appgdep_6b19b1e6ad148191846fb8308a62cf08` succeeded, entorno revisión 1.

HTTP: HTML, bundle y CSS exactos, comparación actual/guardado y botón presentes; 34 capturas y cuatro informes intactos, 48 rutas retiradas 400/404; tres API de histórico 401 sin identidad y captura interna/generada 404. Política custom revisión 3: un propietario, sin editores/grupos/visitantes externos. Modelo y baseline intactos, sin descargar jugadores/partidos ni modificar SQLite. No se suplantó la identidad del propietario ni se modificó su histórico de producción desde estas herramientas. Cierre documental sin cambios en los activos.
