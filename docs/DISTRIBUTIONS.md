# Distribuciones y comparación de ejes

La sección Distribuciones usa los jugadores de las competiciones elegidas en el selector general y sus scores canónicos de temporada. El perfil permite elegir delanteros, centrales/otros defensas, laterales, MED ofensivos/defensivos/general, porteros o todos. Solo participan scores finitos entre 0 y 1; los ausentes no se imputan. Se conserva el modelo y los requisitos de 200 min, sin nuevas descargas ni recalibración.

## Comparación de ligas sin solapamientos

La vista principal usa una fila por competición, con eje de score fijo de 0 a 1000. Los extremos muestran mínimo y máximo, la banda va de P25 a P75, el círculo marca la media ponderada por minutos. Las filas se ordenan por media ponderada y nombre. Así se comparan centros y dispersión sin superponer curvas. La leyenda compartida permite ocultar competiciones en las vistas, manteniendo scores y referencia.

El mapa de concentración muestra diez intervalos [0,0.1), …, [0.9,1], incluyendo 1 en el último. Cada celda representa `100 × jugadores del tramo / jugadores con score de esa competición`. Todas las filas usan los mismos intervalos y una escala de color común, que no cambia al ocultar ligas. Se muestran porcentajes explícitos, ceros reales y recuentos en la ayuda. No se estiman densidades ni se añade ruido a los puntos.

## Fortalezas de equipos

Los 20 equipos visibles con mayor score general y al menos cinco partidos muestran portería, defensa, mediocampo y delantera. Se toman exactamente las áreas de `model.overall` y `model.units`, con sus coberturas: son los scores de los jugadores ponderados por minutos que ya usan los rankings. No hay un índice nuevo ni se aplica el filtro de perfil individual a las líneas completas. Una ausencia se muestra como —, nunca como cero. Pulsar un equipo abre su ficha y sus jugadores.

## Más columnas de resumen

Jugadores, media, mediana, percentiles 25/75/90 y mínimo/máximo. Los cuantiles usan scores individuales conocidos y ordenados, con interpolación lineal: índice `(n − 1) × p`, entre las dos observaciones adyacentes (tipo 7). No se estiman a partir de los tramos del gráfico. Un jugador único devuelve el mismo score en todos los cuantiles; cero y uno son válidos. El score medio global de las tarjetas usa todos los jugadores conocidos, sin dar el mismo peso a ligas de tamaños distintos. Estos resúmenes no cambian ningún score individual.

Solo aparecen competiciones con scores disponibles en el perfil elegido. El promedio no ajusta dificultad ni composición de posiciones. Tarjetas en tres columnas, gráficos en paralelo en escritorio ancho, una columna en pantallas pequeñas y tablas/gráficos con desplazamiento horizontal cuando hace falta.

## Edad y mes de nacimiento

Los puntos sobre un eje ajustado y rotulado comparan las medias ponderadas de los seis tramos de edad y los doce meses, con el recuento de jugadores. El rango se calcula con las medias visibles. La edad y el mes requieren una fecha de FotMob verificada. Se usa una sola ficha por jugador, con la suma de sus minutos en las competiciones visibles. Pulsar un tramo de edad muestra hasta cinco fichas por score.

## Relación entre métricas

La matriz cuenta jugadores en cinco tramos por eje a partir de sus percentiles canónicos. Los límites superiores de cada tramo son exclusivos salvo el 100. El filtro de perfil y las competiciones visibles se aplican antes del recuento. La intensidad indica concentración dentro de la matriz y cada celda muestra su recuento. Pulsar una celda abre hasta veinte jugadores ordenados por score. Los percentiles de jugadores de distintos perfiles conservan sus referencias originales.

La escala, los recuentos, la capacidad de abrir fichas y la lectura en móvil se revisan con la [skill de gráficos de GRADA](../.agents/skills/grada-charts/SKILL.md).
