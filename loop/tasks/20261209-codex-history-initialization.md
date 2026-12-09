# 20261209-codex-history-initialization · Primera captura de los datos del propietario

- Estado: `done`
- Responsable: Codex
- Revisor: autocontrol
- Rama: `fix/20261209-owner-history-initialization`
- Base nativa: `35b39b62a2d7ad590fc4289f0658258e90bccc39`, sincronizada el 9 de diciembre
- PR: [#120](https://github.com/estadisticasfutbolxg/grada-futbol/pull/120)
- Objetivo de entrega: merge y despliegue privado

## Problema

El único punto inicial se sembraba desde las capturas publicadas. España daba allí 0,7175104912848889, mientras el usuario comunica 0,702 en su sesión con datos potencialmente diferentes. La primera referencia no era una captura de los datos cargados del propietario. Los cambios anteriores distinguían los valores, pero no corregían ese arranque. No se afirma tener acceso al almacenamiento del navegador del usuario.

## Aceptación y alcance

- [x] Separar la referencia publicada de las capturas del propietario, sin borrarla ni modificar registros existentes.
- [x] Crear automáticamente la primera captura con los datos ya cargados, solo con identidad de propietario y carga completa; inicialización única e idempotente entre pestañas.
- [x] Con una sola captura propia, no mostrar una variación histórica ni mezclar la referencia en curvas/tablas.
- [x] Preservar capturas propias ya existentes, privacidad, comparaciones y guardado normal.
- [x] Pruebas, PR, CI, merge y despliegue privado verificados.

API de histórico, controlador, arranque y pruebas/documentación. Sin cambios en pesos, score o fuentes; sin nuevas descargas de jugadores/partidos ni cambios de audiencia. Sin subagentes.

## Evidencia y autocontrol

57 archivos Node, ESLint, documentación y diff correctos. API: referencia conservada pero excluida, primera captura propia con datos de sesión, inicialización concurrente/idempotente, carga completa requerida y registros propios existentes preservados. Controlador: referencia 0,718 /sesión 0,702 produce una sola captura propia 0,702 sin delta histórico; recargar no duplica; la actualización que coincide con la inicialización espera y después guarda su propia captura. Los ejemplos son fixtures de prueba y no se sirven en la web.

VM/DOM del Worker final exacto: 17 competiciones/34 capturas; referencia + primera captura propia + actualización = tres objetos en R2 simulado, pero dos capturas propias. Cuatro tipos y comparaciones conservados, 7.907 entidades y cero cambios de score con iguales datos. Getter de España coherente con Selecciones. Sin QA visual ni acceso a datos del navegador del usuario.

Worker `775a0a9ce5c78bec199d9183e5de4d3cd2f77f162c98a6561491ec26b2158168`, bundle `8e98a28da2529aa80303cd8e355e885d64af13f4c09a2a4b3d15099d64eeed0f`. Modelo `29501f83441b8567e514663be8c1574b9ddd748dce07eb72c56f09fa39e18a52` y archivo publicado de referencia intactos. Sin descargar jugadores/partidos ni modificar JSON fuente o SQLite.

## Resultado y relevo

PR #120 integrado con CI correcto, merge `aea4f943e7572e5df863a000958aa0f8b231accf`. Publicado en v63, fuente `16e9df87cf20b3436682dfb3d33c9ffda301ead6`, despliegue `appgdep_6b19ba5e3994819181478e2a5887e56c` succeeded. Acceso privado solo propietario, política revisión 3 y entorno revisión 1. La primera captura propia se guardará automáticamente al abrir la versión corregida con la cuenta del propietario y todas las competiciones cargadas. No se suplantó su identidad ni se introdujo 0,702 como dato de producción. Si ya hay capturas propias, se conservan; una diferencia con la sesión puede seguir existiendo por datos distintos y se etiqueta aparte, sin convertir un único punto en evolución temporal.
