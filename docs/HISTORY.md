# Histórico privado del score

Desde el 9 de diciembre de 2026 se conservan capturas de los datos cargados por el propietario. La primera se crea automáticamente al terminar la carga completa de competiciones, con su identidad verificada; las posteriores llegan con las actualizaciones o con el guardado explícito. Recargar no añade otra primera captura ni sustituye las que ya existen.

La referencia incluida en el Worker procede de las capturas publicadas. El arranque anterior la mostraba erróneamente como primer punto del histórico propio: podía dar España 0,718 mientras los datos de la sesión daban otra cifra. Esa referencia se conserva aparte para diagnóstico/catálogo; **se excluye de las curvas, listados, recuentos y diferencias del histórico propio**. No se borra ni se altera ningún archivo existente. Las capturas propias anteriores, si las hay, siguen siendo válidas y se conservan.

Con una sola captura propia no hay variación entre fechas. La comparación de la sesión con el último guardado se etiqueta aparte. No se reconstruye historia pasada ni se sirven fixtures de prueba.

## Qué se conserva

Cada actualización con alguna fuente validada añade una instantánea de todas las competiciones cargadas, aunque el usuario actualice solo una liga. Las demás conservan su fecha y muestra. Guarda:

- Jugadores: identidad FotMob verificada o ID propio sin cruce por nombre; score canónico, perfil, minutos y causas de ausencia.
- Equipos: score ponderado y scores por líneas, para cada competición, Todas las competiciones, Todas las ligas y las siete europeas. La clave incluye el ámbito: no se compara una liga con un agregado distinto.
- Onces ideales: liga, conjunto global y cada club doméstico; sistema, once elegido, roles y scores individuales. No se guarda solo la media.
- Selecciones: propuesta y composición de los países disponibles, con las reglas vigentes de media simple.
- Temporada, competiciones disponibles/esperadas y captura de cada proveedor. Los intervalos de fecha de los campos conservados y el enriquecimiento se distinguen del momento de consulta de la fuente.
- `createdAt`: momento de calcular la instantánea en el dispositivo, admitido como máximo siete días atrás y cinco minutos en el futuro; `storedAt`: momento de persistirla, asignado por el servidor. Las fechas visibles usan Madrid.

Las capturas son archivos JSON comprimidos en R2, no bases SQLite nuevas ni almacenamiento únicamente local. El esquema es versión 1. No contienen contraseñas ni datos del propietario; sí estadísticas de fútbol de las fuentes activas, con los mismos permisos pendientes que el resto de GRADA.

## Comparaciones

El cambio es la resta en la escala 0–1, no un porcentaje: `+0,023` significa 0,023 puntos más. Se compara únicamente con la instantánea inmediatamente anterior. Cero publicado es válido; una ausencia no se convierte en cero ni se salta para buscar un valor antiguo que permita calcular un cambio.

No se calcula delta cuando cambia el código del modelo, la temporada, el perfil o el conjunto de competiciones cargadas. Se indica el motivo. El fingerprint SHA-256 cubre los módulos enumerados en `scripts/history-model-files.json`, incluidos posición, agregación, perfiles, pesos, juego limpio y alineaciones. Es conservador: un cambio de presentación dentro de uno de esos módulos también puede cambiar el fingerprint. Actualizar estadísticas no lo cambia.

Los percentiles dependen de la referencia: un score puede variar por nuevos jugadores o mejores datos, sin que equivalga al rendimiento de otro partido. En equipos y onces también cambia la muestra o la composición. El histórico no es una serie de eventos partido a partido.

La columna de score muestra el cambio guardado solo si coincide con el score, perfil y cobertura actualmente visibles. Si el usuario está viendo otra captura, otro ámbito personalizado o un cálculo todavía no guardado, no se adjunta una variación antigua a ese valor. Los onces y selecciones muestran cambios junto a sus scores; Evolución permite revisar el sistema y los once jugadores de cada fecha.

## API y seguridad

`GET /api/history`, `/latest` y `/series?key=...` requieren el mismo propietario verificado de la actualización. Devuelven `private, no-store`. Orígenes externos y escrituras sin Origin del propio sitio se rechazan antes de acceder al histórico. La inicialización de la captura preparada solo ocurre tras verificar al propietario. La ruta interna de la captura inicial no se sirve como activo público.

`POST /api/history` guarda la salida del modelo común calculada por el navegador del propietario. El servidor valida esquema, IDs, fuentes activas, intervalos, tamaños, duplicados y la media simple de los onces. No certifica el rendimiento de las fuentes ni recalcula toda la temporada en el Worker. No permite sobrescribir una instantánea ni modificar otras claves de R2. Solo se usan claves dentro de `score-history/v1/snapshots/`.

Límite de 4 MiB por cuerpo, 16.000 entidades y once miembros por propuesta. Las escrituras son condicionales e idempotentes: el mismo registro puede reintentarse; un mismo ID con otro contenido se rechaza. Los reintentos conservan el instante original de cálculo. La inicialización también es condicional. No hay endpoint para borrar historia ni caducidad automática.

Se leen hasta 40 registros por página, en orden reciente primero. Las series extraen una sola entidad de cada archivo de forma secuencial para no retener decenas de temporadas descomprimidas. Hay paginación para recuperar el resto. El selector conserva entidades retiradas del conjunto cuando la siguiente actualización parte del catálogo cargado; quedan con score desconocido, sin inventar ceros. Una pestaña desactualizada puede no conocer ese catálogo: las capturas anteriores siguen conservadas.

Si falla R2, la actualización estadística termina y se indica que el histórico no está guardado. Hasta cuatro capturas pendientes permanecen en memoria de la pestaña para reintentar sin modificarlas. No se debe cerrar esa pestaña mientras haya pendientes: no se afirma durabilidad antes de que R2 confirme. Alcanzado ese límite se avisa, sin bloquear ni falsificar las estadísticas actuales.

## Construcción y validación

`node scripts/build_history_baseline.cjs` crea una sola captura inicial a partir de los JSON reales locales y conserva la existente en builds posteriores. Es un artefacto generado fuera de GitHub, incluido en el Worker y archivo nativo de Sites. `python scripts/build_worker.py` inserta el fingerprint actual tanto en el cliente como en el servidor y empaqueta esa captura interna.

Al preparar una captura nueva se reutilizan los scores canónicos y se aplican las mismas medias de `squads.js` en cada ámbito. No se recalculan radares por cada liga. Se cede el hilo entre bloques de equipos. No se introducen nuevos pesos ni se altera la selección de los onces. La primera generación tardó 8,86 s en este entorno; la proyección redujo el tiempo a 3,19 s con los mismos 7.907 registros completos. No es una medición en móvil ni de la red.

## Score de esta sesión frente al último guardado

Evolución distingue el score que corresponde a los datos cargados ahora del score del último registro. Un ejemplo comprobado es España en la primera captura: 0,7175104912848889, mostrado como 0,718. Selecciones devuelve exactamente ese valor al usar los mismos datos publicados; otra copia local o cobertura puede dar otra cifra. El histórico no se presenta como si fuera el valor en directo.

La comparación usa los modelos comunes de Selecciones, Onces, jugadores y equipos, sin otra fórmula. Se muestran ambos valores, la fecha guardada y la diferencia cuando son comparables. Los puntos del gráfico siguen siendo registros guardados. **Guardar estado actual** añade una instantánea completa de los datos cargados, sin consultar proveedores ni sobrescribir las anteriores. Se conserva el acceso de propietario. Durante una actualización de datos se pide esperar a que termine antes de usar ese botón.

## Comparar varias evoluciones

Se pueden superponer hasta diez entidades del mismo tipo. Elige una, pulsa **Fijar para comparar** y selecciona otra; repite para mantener más curvas. Las entidades fijadas conservan su curva al cambiar el selector. La décima puede ser la entidad seleccionada sin fijar. **Ver solo el seleccionado** restablece una única curva. La leyenda permite quitar una entidad y pulsar un nombre para elegir su detalle, conservando las demás.

Cada curva tiene un color distinto, fechas alineadas y un eje vertical común ajustado a las curvas visibles. Los huecos y cambios de modelo/perfil/cobertura cortan cada curva independientemente. La tabla comparativa reúne scores y variaciones por fecha; debajo permanece el detalle de una entidad, con fuentes y composición del once. Las medidas ofrecidas son las que comparten todas las entidades seleccionadas. Al cambiar de tipo se limpia la comparación. La comparación se conserva durante la sesión, sin añadir escrituras al histórico.

La consulta `GET /api/history/series?keys=...` acepta entre uno y diez IDs únicos, con la misma autorización y paginación de 40 registros. Lee y descodifica cada captura una vez, extrae las entidades pedidas y conserva `null` cuando faltan. La consulta antigua `?key=...` mantiene su formato y solo acepta una entidad. No se admiten consultas ambiguas con ambos parámetros, duplicados ni más de diez IDs. No se modifican scores ni el fingerprint del modelo.

## Inicialización corregida de la primera captura propia

`GET /latest` devuelve `referenceOnly: true` si todavía solo existe la referencia publicada (o no hay registros). El objeto de referencia, cuando existe, sirve para el catálogo; no es una captura propia. Series y listados excluyen su clave fija antigua. Sin otra captura propia, los deltas históricos son desconocidos (`Primera captura`), nunca la resta contra la referencia.

El cliente espera una carga completa en modo normal y llama una vez a `POST /api/history` con `X-Grada-History-Initialize: 1` y los datos realmente cargados. El servidor comprueba propietario, origen, formato y cobertura completa y utiliza una clave inicial propia fija con escritura condicional. Dos pestañas no crean dos inicializaciones; un registro propio ya existente impide crear otra. Los POST normales conservan su contrato y los registros anteriores no se sobrescriben.

El primer guardado automático solo empieza con identidad real del propietario; la credencial técnica de Sites carece de ella. Si faltan competiciones o se están consultando las capturas publicadas en modo de diagnóstico, se espera. El reintento de carga vuelve a comprobar la inicialización. Si coincide con una actualización normal, ésta espera al guardado que está en curso y después conserva también su propia captura, en lugar de perderla.

## Evolución de ligas y eje adaptativo

En Tipo, **Ligas** permite comparar hasta diez primeras divisiones activas. El score de liga es la media simple de los scores disponibles de sus clubes en el ámbito de esa liga: cada club pesa igual. Cada score de club mantiene la ponderación por minutos de sus jugadores, con el score canónico de toda su temporada. Las medidas de portería, defensa, mediocampo, delantera y demás líneas usan la misma media de los clubes que tienen ese dato. No equivale al score de un once ideal ni ajusta la dificultad entre ligas.

La cobertura figura en Ver datos, por ejemplo 18/20 equipos con score. Los clubes sin dato no se convierten en cero; si no hay ninguno con score la media queda ausente. Si cambia el conjunto de clubes que contribuyen a la medida seleccionada, la curva se corta y el cambio deja de ser comparable. Las fuentes del detalle corresponden a esa liga.

Estas entidades son una vista derivada de los scores de equipo ya presentes en cada registro. GET latest/series las construye al leer, incluso para registros anteriores que tengan ese ámbito de liga. No se crean puntos nuevos ni se reescriben archivos en R2; POST no acepta ligas como scores independientes. El estado actual usa exactamente la misma media. No cambia el esquema persistido ni el fingerprint del modelo, los scores de jugador/equipo o el contenido de capturas anteriores.

El eje vertical se calcula conjuntamente con todos los scores visibles de las entidades y la medida seleccionadas. Añade margen y marcas legibles; queda acotado al intervalo válido 0–1, pero no se fija a esos extremos. Los valores constantes, un solo punto, cero y uno tienen un intervalo válido. Las ausencias no participan en el rango ni se convierten en cero. Las etiquetas muestran los límites reales y la nota advierte que el eje puede ampliar diferencias pequeñas. Añadir, quitar o cambiar una curva/medida vuelve a ajustar el mismo eje compartido; no transforma los scores ni sus diferencias.

## Selección inicial de los diez mejores

Al entrar por primera vez y al cambiar Tipo o Medida, Evolución elige los diez scores más altos actuales para esa selección. Con menos de diez scores disponibles muestra los que hay; los ausentes no se convierten en cero. Los empates se resuelven por nombre y clave, de forma estable. En Equipos se usa una ficha por club, preferentemente el ámbito Todas; no se escoge el mejor score entre varias competiciones del mismo club.

La selección puede modificarse con Fijar para comparar, el selector y Quitar de la leyenda, hasta diez curvas. Las modificaciones manuales no reaparecen automáticamente al recargar el histórico o volver a entrar en la sección durante la misma sesión. Ver los 10 mejores restablece la selección automática. Cambiar Tipo o Medida la inicia de nuevo; la lista de entidades continúa ordenada alfabéticamente para la búsqueda. No se crean puntos nuevos ni se recalculan scores para elegir las curvas.

## Evolución adaptada al móvil

El gráfico usa el ancho disponible y una composición más alta en pantallas estrechas. Ya no tiene un ancho mínimo de 620 px ni requiere desplazamiento horizontal. Cada curva usa una línea sólida del mismo color que su tarjeta. El rombo en la columna Actual identifica el score de la sesión. Su nombre y último score conocido aparecen junto al final; las etiquetas se separan si coinciden, sin mover los puntos. Si ese último dato pertenece a un registro anterior al extremo temporal, se etiqueta anterior. Un nombre largo puede abreviarse en el dibujo: la tarjeta y el título conservan el nombre completo.

Tocar un punto, una etiqueta o una tarjeta destaca esa curva conservando las demás. El bloque de consulta muestra nombre completo, score y fecha de la muestra elegida. Volver a tocar el mismo elemento o Ver todas las líneas restablece la comparación. Los botones y etiquetas admiten también teclado. Cambiar tipo/medida o restablecer la selección elimina el foco anterior. El eje adaptativo común, la selección inicial, los huecos y las reglas de comparación no cambian.

La leyenda se muestra como tarjetas bajo el gráfico, con nombre completo, muestra del trazo, score actual y último guardado cuando difieren. En móvil, las tablas de comparación y detalle se presentan como registros verticales con rótulos: conservan score, entidad, cambio, fecha, perfil, minutos, procedencia y composición. Las cabeceras siguen disponibles para tecnologías de asistencia y los detalles se pueden desplegar al ancho de pantalla. No se eliminan campos para hacerlos caber. Los controles también se ajustan; al cambiar de orientación se redibuja el gráfico con el ancho nuevo, sin consultar fuentes ni escribir en el histórico.

## Score actual y sincronización

El rombo indica el valor de la sesión, obtenido de la misma referencia de temporada que la portada. Las tarjetas y los diez primeros utilizan ese valor. Los jugadores se buscan por ID, incluidos los que todavía no tienen capturas. Los círculos y las tablas corresponden a registros guardados. La columna Actual queda fuera del eje temporal. Una línea discontinua enlaza el último registro con el rombo solo si son comparables. Los valores ausentes siguen siendo desconocidos.

Al volver a la pestaña, recuperar la conexión, entrar en Evolución o pulsar Sincronizar, GRADA compara las versiones privadas de las capturas por competición y recupera las modificadas o pendientes. También revisa la última fecha del histórico. Sincronizar no consulta a los proveedores. El modo de consulta de datos publicados mantiene su aislamiento.
