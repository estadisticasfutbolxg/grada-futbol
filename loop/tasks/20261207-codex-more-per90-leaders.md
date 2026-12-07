# 20261207-codex-more-per90-leaders · Más líderes por 90 minutos

- Estado: `done`
- Responsable: Codex
- Revisor: autocontrol, sin aprobación humana registrada
- Rama: `feat/more-per90-leaders`
- Base nativa: `7c1d226014a678227d64e2a15bdd01f631fbfe97`
- Base GitHub: `523408663d77b810fb52f5567beeb9633cceaaec`
- PR: [#107](https://github.com/estadisticasfutbolxg/grada-futbol/pull/107), integrado con CI correcto
- Entrega: merge y publicación privada

## Resultado

Portada: regates completados, entradas, intercepciones, recuperaciones, despejes, bloqueos, ocasiones creadas y pases rompelíneas, todos por 90 minutos. Reutiliza el recuento y minutos de la misma fuente o la tasa publicada. No se convierte una tasa redondeada en un total. Regates se presenta como completados según la fuente, no intentados.

Mínimo común ajustable de campo (450 minutos inicialmente, 200 en ámbitos solo de torneos). Ver ranking mantiene población y mínimo, ordena por KPI, deja score primero y evita duplicar una columna de la misma tasa. Regates publicados reciben el mismo filtro y control que las tasas derivadas. Porteros excluidos de estos líderes; ceros válidos y ausencias explícitas.

Sin nuevas descargas ni cambios en datos, bases, fuentes, fórmulas o pesos del score. Pruebas nuevas comprueban minutos propios, tasas publicadas, cero/ausente, apertura de las ocho listas, orden y mínimo. 53 archivos Node, ESLint, documentación y diff correctos. VM/DOM del Worker final: las ocho tarjetas y sus listas completas ordenadas por KPI, mínimos y score primero verificados, con entre 1.949 y 2.512 jugadores elegibles por categoría en las ligas seleccionadas. Referencia 6.537 jugadores y 34 capturas; comparación exacta de 8.072 scores guardados: cero diferencias, 4.110 canónicos válidos. Publicación privada verificada; sin QA visual disponible.


## Publicación

Fuente nativa `bb06e157e079f884c79459f13eda3f00cf739a30`, push confirmado; GitHub HEAD `f732ab80be93eb034f96e63aeab861367331844c`, merge/main `88bfa35b8433c58605143a46ab4e34e1371cadb8`, verificados. **v56**, despliegue `appgdep_6b16e1ee31c88191927416f89e58dd1c` succeeded; Worker `8bfdb7a068cbbc52facd8ee3b3cc770868760b01f6ede2de20e22551de9752c3`; bundle `fd67883b81314ddfc12c85b8a758f0bc7b4ef6ac32edc248cc8763938caff603`, gzip 120.893 bytes. Política privada revisión 3 y entorno revisión 1 conservados. HTTP posterior correcto: activos exactos con nuevos líderes y tasas, 34 capturas y cuatro informes intactos, 48 rutas retiradas 400/404 y actualización sin identidad 401.

No se descargaron jugadores ni partidos ni se modificaron bases. La comparación de scores fue sobre las capturas existentes.
