# Distribuciones y comparación de ejes

La sección Distribuciones usa los jugadores de las competiciones elegidas en el selector general y sus scores canónicos de temporada. El perfil permite elegir delanteros, centrales/otros defensas, laterales, MED ofensivos/defensivos/general, porteros o todos. Solo participan scores finitos entre 0 y 1; los ausentes no se imputan. Se conserva el modelo y los requisitos de 200 min, sin nuevas descargas ni recalibración.

## Comparación de ligas sin solapamientos

La vista principal usa una fila por competición, con eje de score fijo de 0 a 1. Los extremos muestran mínimo y máximo, la banda va de P25 a P75, la raya marca la mediana y el círculo la media. Las filas se ordenan por mediana y nombre. Así se comparan centros y dispersión sin superponer curvas. La leyenda compartida permite ocultar competiciones en las vistas, manteniendo scores y referencia.

El mapa de concentración muestra diez intervalos [0,0.1), …, [0.9,1], incluyendo 1 en el último. Cada celda representa `100 × jugadores del tramo / jugadores con score de esa competición`. Todas las filas usan los mismos intervalos y una escala de color común, que no cambia al ocultar ligas. Se muestran porcentajes explícitos, ceros reales y recuentos en la ayuda. No se estiman densidades ni se añade ruido a los puntos.

## Fortalezas de equipos

Los 20 equipos visibles con mayor score general y al menos cinco partidos muestran portería, defensa, mediocampo y delantera. Se toman exactamente las áreas de `model.overall` y `model.units`, con sus coberturas: son los scores de los jugadores ponderados por minutos que ya usan los rankings. No hay un índice nuevo ni se aplica el filtro de perfil individual a las líneas completas. Una ausencia se muestra como —, nunca como cero. Pulsar un equipo abre su ficha y sus jugadores.

## Más columnas de resumen

Jugadores, media, mediana, percentiles 25/75/90 y mínimo/máximo. Los cuantiles usan scores individuales conocidos y ordenados, con interpolación lineal: índice `(n − 1) × p`, entre las dos observaciones adyacentes (tipo 7). No se estiman a partir de los tramos del gráfico. Un jugador único devuelve el mismo score en todos los cuantiles; cero y uno son válidos. El score medio global de las tarjetas usa todos los jugadores conocidos, sin dar el mismo peso a ligas de tamaños distintos. Estos resúmenes no cambian ningún score individual.

Solo aparecen competiciones con scores disponibles en el perfil elegido. El promedio no ajusta dificultad ni composición de posiciones. Tarjetas en tres columnas, gráficos en paralelo en escritorio ancho, una columna en pantallas pequeñas y tablas/gráficos con desplazamiento horizontal cuando hace falta.

## Dos ejes

Cada punto usa dos percentiles ya presentes en `displayAxes` del perfil canónico, sin volver a estimarlos. El filtro de perfil permite comparar el mismo tipo de jugador. En Todos, cada percentil conserva su referencia específica; no son tasas absolutas comparables entre puestos. Se descartan pares incompletos y se indica su número. Ceros válidos incluidos. Se pueden seleccionar dos ejes iguales; los puntos coincidentes se superponen sin alterar cifras ni añadir ruido inventado.

Los nombres de eje muestran su unidad de origen; las coordenadas del gráfico son percentiles 0–100, como explica el texto visible. Cada punto ofrece nombre, club, percentiles y score mediante título/etiqueta accesible. Clic, Enter o Espacio abren su ficha. El modelo no cambia al elegir un eje.

SVG local, sin librerías externas, nuevas solicitudes, secretos ni servicios de analítica. Pruebas en tests/distributions.test.cjs de intervalos, sumas, límites, exclusión de ausentes, percentiles, textos externos escapados, selección, vacío y apertura por teclado.

## Zoom y selección de jugadores

El explorador de dos ejes mantiene un viewport en percentiles de 0 a 100 y permite acercar hasta 20 veces (ventana mínima de cinco puntos por eje). Botones +/−/Restablecer, Ctrl o Meta + rueda, arrastre para desplazarse, dos punteros para pellizco y teclado (+/−/0/Home/flechas) actúan sobre la ventana. La rueda normal sigue desplazando la página. Los rótulos se recalculan y los puntos conservan tamaño; los puntos fuera de la ventana no se dibujan, sin modificar sus valores originales. El recorte evita que salgan sobre los ejes.

El contenedor mantiene la captura del puntero durante el redibujado. Un arrastre o pellizco no abre fichas; un clic, tap o activación con teclado sí. La lista desplegable ofrece hasta 50 jugadores de la ventana, ordenados por score, para poder elegir puntos coincidentes. Se indica el número mostrado y total. Cambiar datos, perfil o ejes restablece el zoom; ocultar ligas lo conserva. Los controles se limpian al abandonar la sección para evitar eventos duplicados. Solo se redibuja el explorador durante un gesto, sin recalcular el score ni descargar datos.

Pruebas: `tests/chart-zoom.test.cjs`, `tests/distribution-views.test.cjs` y `tests/distributions.test.cjs`, además de VM/DOM sobre el Worker. No se garantiza una separación visual de puntos con coordenadas idénticas; no se inventa desplazamiento para separarlos.
