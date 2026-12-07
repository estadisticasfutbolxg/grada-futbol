# 20261207-codex-more-per90-leaders · Más líderes por 90 minutos

- Estado: `review`
- Responsable: Codex
- Revisor: autocontrol, sin aprobación humana registrada
- Rama: `feat/more-per90-leaders`
- Base nativa: `7c1d226014a678227d64e2a15bdd01f631fbfe97`
- Base GitHub: `523408663d77b810fb52f5567beeb9633cceaaec`
- PR: pendiente
- Entrega: merge y publicación privada

## Resultado

Portada: regates completados, entradas, intercepciones, recuperaciones, despejes, bloqueos, ocasiones creadas y pases rompelíneas, todos por 90 minutos. Reutiliza el recuento y minutos de la misma fuente o la tasa publicada. No se convierte una tasa redondeada en un total. Regates se presenta como completados según la fuente, no intentados.

Mínimo común ajustable de campo (450 minutos inicialmente, 200 en ámbitos solo de torneos). Ver ranking mantiene población y mínimo, ordena por KPI, deja score primero y evita duplicar una columna de la misma tasa. Regates publicados reciben el mismo filtro y control que las tasas derivadas. Porteros excluidos de estos líderes; ceros válidos y ausencias explícitas.

Sin nuevas descargas ni cambios en datos, bases, fuentes, fórmulas o pesos del score. Pruebas nuevas comprueban minutos propios, tasas publicadas, cero/ausente, apertura de las ocho listas, orden y mínimo. 53 archivos Node, ESLint, documentación y diff correctos. VM/DOM del Worker final: las ocho tarjetas y sus listas completas ordenadas por KPI, mínimos y score primero verificados, con entre 1.949 y 2.512 jugadores elegibles por categoría en las ligas seleccionadas. Referencia 6.537 jugadores y 34 capturas; comparación exacta de 8.072 scores guardados: cero diferencias, 4.110 canónicos válidos. Publicación pendiente; sin QA visual disponible.
