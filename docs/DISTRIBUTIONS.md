# Distribuciones y comparación de ejes

La sección Distribuciones usa los jugadores de las competiciones elegidas en el selector general y sus scores canónicos de temporada. El perfil permite elegir delanteros, centrales/otros defensas, laterales, MED ofensivos/defensivos/general, porteros o todos. Solo participan scores finitos entre0y1; los ausentes no se imputan. Se conserva el modelo y los requisitos de200min, sin nuevas descargas ni recalibración.

## Histogramas

Diez intervalos [0,0.1),…,[0.9,1], incluyendo1en el último. Recuento, media y barras por liga/torneo de las filas seleccionadas. La altura es la frecuencia relativa dentro de la competición y se comparte escala entre todas; el tooltip indica intervalo, recuento y porcentaje. Solo aparecen competiciones con scores disponibles en el perfil elegido. El promedio no ajusta la dificultad ni composición de posiciones de cada liga.

## Dos ejes

Cada punto usa dos percentiles ya presentes en `displayAxes` del perfil canónico, sin volver a estimarlos. El filtro de perfil permite comparar el mismo tipo de jugador. En Todos, cada percentil conserva su referencia específica; no son tasas absolutas comparables entre puestos. Se descartan pares incompletos y se indica su número. Ceros válidos incluidos. Se pueden seleccionar dos ejes iguales; los puntos coincidentes se superponen sin alterar cifras ni añadir ruido inventado.

Los nombres de eje muestran su unidad de origen; las coordenadas del gráfico son percentiles0–100, como explica el texto visible. Cada punto ofrece nombre, club, percentiles y score mediante título/etiqueta accesible. Clic, Enter o Espacio abren su ficha. El modelo no cambia al elegir un eje.

SVG local, sin librerías externas, nuevas solicitudes, secretos ni servicios de analítica. Pruebas en tests/distributions.test.cjs de intervalos, sumas, límites, exclusión de ausentes, percentiles, textos externos escapados, selección, vacío y apertura por teclado.
