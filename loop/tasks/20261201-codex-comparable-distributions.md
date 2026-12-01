# Distribuciones comparables y diseño

- Estado: `review`
- Responsable: Codex
- Revisión: autocontrol, sin revisión humana independiente
- Rama: `feat/comparable-distributions`
- Base nativa: `d4dc949ce9f6a980921839804b7f4f7a10cb0c1b`
- Base GitHub: `7a18c3690fed730c27033959e73bffb872b30dac`

## Alcance

Unificar todas las distribuciones en un gráfico comparable con mismos intervalos/ejes y frecuencias relativas. Leyenda por liga con colores estables y opción de mostrar/ocultar series, también en nube de puntos. Tabla con más columnas de resumen calculadas sobre scores reales; tarjetas y layout con más columnas en escritorio, adaptable a móvil. Mejorar estilo de los gráficos, explicaciones sencillas y conservar selección, teclado, fichas, scores, pesos y datos. PR/merge y publicación privada autorizados.

## Criterios

Cada liga suma100% de sus scores válidos. Misma escala aun al ocultar ligas. Percentiles de resumen calculados de scores originales, sin estimarlos desde intervalos. Cero/uno y muestras de una persona válidos; ausentes no imputados. Un solo SVG de distribuciones, leyenda accesible y colores compartidos. Datos y modelo canónicos intactos. Pruebas proporcionales y Worker exacto; sin navegador disponible salvo nueva capacidad.

## Implementación y evidencia

Gráfico único de frecuencias relativas con diez tramos y líneas escalonadas por competición. Mismos ejes de score/porcentaje, colores estables y leyenda accesible para ocultar/mostrar ligas en los dos gráficos; la escala y tabla no se alteran al ocultar. Nube con color de liga y rótulos explícitos de percentil. Tarjetas de tres columnas, dos gráficos en paralelo en escritorio ancho y tabla de nueve columnas. Desplazamiento horizontal local en móvil; controles de44px, foco visible y texto de series ocultas legible. No se incluyen dependencias ni fuentes nuevas.

Tabla: jugadores, media, mediana, P25/P75/P90 y mínimo/máximo. Cuantiles lineales tipo7 sobre scores individuales, no sobre intervalos. Cero/uno y muestras únicas verificados. Resumen global ponderado por número de jugadores. Las puntuaciones y sus pesos no cambian.

48 archivos Node, ESLint, documentación y diff correctos. Pruebas de una población doble con curva idéntica por porcentajes, escala fija al ocultar, cuantiles individuales, nueve columnas, leyenda, teclado/foco/reset y fichas. Cuatro arranques integrados VM/DOM pasan con referencia6.766/4.234scores y fallo17/18. Revisión estática de PNG exportados de los dos SVG con los datos reales (18competiciones), sin QA de navegador/layout. Tras un último ajuste exclusivamente CSS de contraste/selector se verifica otro arranque del Worker final. No se han descargado jugadores ni partidos ni se han modificado capturas/bases/fechas/modelo.
