# Distribuciones y comparación de ejes

La sección Distribuciones usa los jugadores de las competiciones elegidas en el selector general y sus scores canónicos de temporada. El perfil permite elegir delanteros, centrales/otros defensas, laterales, MED ofensivos/defensivos/general, porteros o todos. Solo participan scores finitos entre 0 y 1; los ausentes no se imputan. Se conserva el modelo y los requisitos de 200 min, sin nuevas descargas ni recalibración.

## Distribuciones en un gráfico común

Las competiciones comparten un solo gráfico y los diez intervalos [0,0.1), …, [0.9,1], incluyendo 1 en el último. Cada línea escalonada representa exactamente la frecuencia del intervalo: `100 × jugadores del tramo / jugadores con score de esa competición`. El eje vertical usa porcentajes y una escala común; el horizontal va siempre de 0 a 1. No se dibujan densidades estimadas ni suavizados que añadan valores desconocidos.

Cada competición conserva el mismo color en este gráfico, la nube de puntos y la tabla. La leyenda permite mostrar/ocultar ligas en ambos gráficos, conservando el foco del teclado. Ocultar líneas no cambia la escala, los datos, los resúmenes ni el modelo. Mostrar todas recupera las series. La tabla y tarjetas siguen resumiendo todas las competiciones elegidas en el selector general.

## Más columnas de resumen

Jugadores, media, mediana, percentiles 25/75/90 y mínimo/máximo. Los cuantiles usan scores individuales conocidos y ordenados, con interpolación lineal: índice `(n − 1) × p`, entre las dos observaciones adyacentes (tipo 7). No se estiman a partir de los tramos del gráfico. Un jugador único devuelve el mismo score en todos los cuantiles; cero y uno son válidos. El score medio global de las tarjetas usa todos los jugadores conocidos, sin dar el mismo peso a ligas de tamaños distintos. Estos resúmenes no cambian ningún score individual.

Solo aparecen competiciones con scores disponibles en el perfil elegido. El promedio no ajusta dificultad ni composición de posiciones. Tarjetas en tres columnas, gráficos en paralelo en escritorio ancho, una columna en pantallas pequeñas y tablas/gráficos con desplazamiento horizontal cuando hace falta.

## Dos ejes

Cada punto usa dos percentiles ya presentes en `displayAxes` del perfil canónico, sin volver a estimarlos. El filtro de perfil permite comparar el mismo tipo de jugador. En Todos, cada percentil conserva su referencia específica; no son tasas absolutas comparables entre puestos. Se descartan pares incompletos y se indica su número. Ceros válidos incluidos. Se pueden seleccionar dos ejes iguales; los puntos coincidentes se superponen sin alterar cifras ni añadir ruido inventado.

Los nombres de eje muestran su unidad de origen; las coordenadas del gráfico son percentiles 0–100, como explica el texto visible. Cada punto ofrece nombre, club, percentiles y score mediante título/etiqueta accesible. Clic, Enter o Espacio abren su ficha. El modelo no cambia al elegir un eje.

SVG local, sin librerías externas, nuevas solicitudes, secretos ni servicios de analítica. Pruebas en tests/distributions.test.cjs de intervalos, sumas, límites, exclusión de ausentes, percentiles, textos externos escapados, selección, vacío y apertura por teclado.
