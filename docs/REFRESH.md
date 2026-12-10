# Actualización general y scores

## Datos compartidos entre móvil y escritorio

La versión del 10 de diciembre conserva las capturas completas ESPN/FotMob de cada competición en el R2 privado existente. Al abrir la web se leen las capturas compartidas, publicadas y respaldos del navegador; se eligen con las mismas reglas de actualidad y recuperación de fichas verificadas. Los datos locales más recientes se migran automáticamente al servidor. En cargas posteriores, si el estado ya coincide, no se vuelve a subir. IndexedDB queda como respaldo; no es la única copia de las actualizaciones.

Cada actualización sincroniza las capturas completas, incluidas las fichas enriquecidas y la procedencia por campo, antes de guardar el histórico. No se consulta a los proveedores por abrir o sincronizar la web. El score conserva su cálculo y referencia de todas las competiciones cargadas. Si falla la red o el almacenamiento se conserva el respaldo local con un aviso y botón Reintentar, y se evita guardar scores nuevos en el histórico desde datos sin sincronizar. Las fechas estadísticas originales no se sustituyen por la fecha de guardado.

`/api/captures?league=<id>` admite GET/POST exclusivamente del propietario. POST exige mismo origen, JSON acotado a 12 MiB y dos fuentes validadas de la liga/temporada activa, con cobertura combinada completa. Captura comprimida por competición, escritura condicional por ETag con mezcla/reintento acotado ante conflictos. No admite Understat ni ligas retiradas. Respuestas privadas sin caché; validación y compresión con dos trabajos simultáneos. No modifica la audiencia ni expone R2 directamente.

La migración requiere abrir primero el dispositivo que contiene las actualizaciones locales que aún no se han compartido. Los otros dispositivos las recibirán al cargar o reintentar; una pestaña abierta no recibe cambios en tiempo real. La consulta `datos=publicados` sigue siendo una vista explícita de la publicación y omite la sincronización sin borrar copias locales.

## Instantánea histórica de cada actualización

Al terminar una actualización con alguna fuente validada se guarda el score canónico de toda la referencia cargada, los equipos por ámbito, los onces y las selecciones. La sección Evolución muestra cambios y gráficos. La primera captura propia se prepara con los datos cargados del propietario tras completar la sincronización. La referencia publicada se conserva aparte y no cuenta como evolución. Los fallos de guardado se indican por separado de la actualización de estadísticas. [Formato, persistencia, límites y primer arranque](HISTORY.md).

## Preservación de conversión durante la actualización

Al recuperar campos de una ficha antigua, se conserva la conversión publicada de una captura posterior con su propia fecha/minutos/PJ si los nuevos recuentos no forman una pareja compatible o son más antiguos. No se calcula un porcentaje con goles recientes y tiros antiguos. Los derivados obsoletos siguen eliminándose. Al sumar torneos se conserva la muestra parcial conocida de conversión cuando otros recuentos no tienen minutos fiables.

La corrección evita futuras pérdidas; un dato ya borrado de una copia local puede necesitar una actualización del propietario para volver a consultar el porcentaje original. Recargar la web no puede reconstruir por sí solo un valor que ya no está en las capturas disponibles. Los detalles de la ficha indican los ejes y muestras que faltan; no todos los jugadores con 200 minutos totales cumplen los minutos propios de cada eje.

## Progreso y concurrencia vigentes · 27 de noviembre

La barra distingue carga de competiciones, fuentes consultadas y preparación de scores. Ante fallos iniciales se reintenta una vez la lectura transitoria; se conservan respaldos locales validados, con sus fechas, y se ofrece reintentar ligas pendientes sin recargar. Solo una carga/reintento o actualización puede ejecutarse a la vez. La carga inicial limita tres ligas simultáneas; el refresco conserva dos. Las fichas abren un lote de compatibilidad y hasta dos lotes posteriores de seis por liga, con respaldo individual limitado a tres consultas en conjunto. Los rankings FotMob usan cuatro consultas por captura. No se omiten métricas ni jugadores para ganar velocidad. Acceso del propietario, TTL y muestras no cambian. [Medición, límites y pruebas](PERFORMANCE.md).

## Torneos y caché de lectura

Champions, Europa y Conference usan rankings de su competición y fase de liga verificada; se omite enriquecimiento individual cuyo endpoint representa la liga doméstica. Se validan identidad, temporada y clubes antes de sustituir una captura. Las fechas por campo y por contribución preservan la competición real, sin atribuir una fecha agregada a la liga principal.

Las capturas publicadas usan `cache: no-cache`: el navegador revalida por ETag y puede reutilizar un cuerpo sin cambios. No implica omitir comprobaciones de actualidad. La actualización de proveedores conserva `no-store`, autenticación de propietario y capturas válidas ante fallos. La recuperación de equipos preserva una captura de mayor cobertura aunque los jugadores tengan otra fecha propia.

> Desde el 25 de noviembre: solo [15 primeras divisiones](LEAGUES.md), selección múltiple y acceso a siete ligas europeas. Selecciones usa candidatos de todas las ligas disponibles (petición posterior del 25 de noviembre), manteniendo su score con referencia común de todas las primeras divisiones cargadas. No se incorporan estadísticas nuevas para este cambio.

> Política activa desde el 24 de noviembre de 2026: catálogo **FotMob → ESPN** en todas las ligas. Understat no se carga ni se sirve y no interviene en valores, posiciones, referencias o scores de jugadores, equipos y selecciones. Se conserva solo en archivo (código, pruebas y capturas locales) para una reactivación explícita. Las prioridades anteriores que siguen abajo son históricas. LaLiga declara únicamente los huecos de xG/xGA de equipo como opcionales y mantiene las demás comprobaciones. Las cifras ausentes siguen desconocidas; nunca se oculta la fuente de una cifra usada.

Desde el 24 de noviembre de 2026, LaLiga prioriza FotMob → Understat conservado → ESPN por métrica. El catálogo/IDs y partidos guardados siguen en Understat; las otras cuatro ligas conservan FotMob → ESPN. `understatRefresh: false` pausa su consulta general, pero mantiene la captura de respaldo, lectura de caché, validadores, importador manual y adaptador del Worker. Para reactivarla, cambiarlo a `true` cuando la página y permisos lo permitan; `metricPriority` controla la prioridad por separado. No se sustituyen ausencias por cero ni se cambia la muestra de una tasa. [Contrato vigente](COMBINED.md).

La web se sirve en el mismo proyecto Sites mediante un Worker. El generador `scripts/build_worker.py` empaqueta los archivos HTML/CSS/JS y las capturas reales comprimidas en `dist/server/index.js`. Ese archivo incluye datos y está ignorado por Git. El manifiesto conserva project_id y no declara static. No se añaden bases alojadas, credenciales, permisos ni cuentas externas.

## Botón Actualizar datos

Desde el 21 de noviembre, las fichas se consultan en lotes de hasta seis conservando los mismos datos, recuperación y límites de concurrencia. La carga paralela, el archivo JavaScript agrupado y los cálculos optimizados se documentan en [PERFORMANCE.md](PERFORMANCE.md), con medición local y sus límites.

El botón consulta ESPN, FotMob y, en LaLiga, Understat. Todas las ligas procesa las cinco competiciones con concurrencia limitada. ESPN conserva su adaptador de clasificación/plantillas. El servidor consulta los rankings HTML y las fichas de FotMob y los datos públicos de Understat, sin ejecutar JavaScript de las fuentes.

Solo se aceptan rutas, competiciones y jugadores de plantillas verificadas. Las consultas son GET de lectura, no admiten URLs arbitrarias, rechazan orígenes cruzados y métodos de escritura, limitan tamaño/tiempo y permiten redirecciones únicamente dentro del mismo host HTTPS. Caché: 5 minutos para consultas de fuente, 1 hora para fichas y 2 minutos para fallos, con deduplicación. La última respuesta válida se conserva separada de los fallos.

La caché de servidor con nombre es opcional; Sites puede denegar Cache API. No se consulta caches.default. Ante una denegación se usa memoria por instancia, limitada a 16 MiB/256 entradas, con caducidad y descarte de entradas antiguas. Una instancia nueva puede perder esa memoria y volver a las capturas publicadas. La lectura de esas capturas no depende de disponer de caché.

El navegador valida fuente, ID, club, temporada, fechas y cobertura antes de combinar. Guarda capturas válidas en IndexedDB; conserva los datos de las fuentes y fichas que fallen, con sus fechas y denominadores originales. La clasificación y los filtros siguen utilizables durante la consulta. Los datos individuales publicados permanecen como capturas de respaldo. La copia de cada navegador puede contener una actualización más reciente que la del paquete inicial.

Al finalizar se abre un resumen por liga: jugadores con cambios, nuevos y retirados, con lista de nombres/equipos, y cobertura de partidos por proveedor. Cada jugador combinado cuenta una vez en su liga aunque lo consulten varias fuentes. Se comparan valores y contextos estadísticos; una fecha de captura o URL nueva no cuenta por sí sola. El resumen indica las fichas verificadas y las que conservan datos anteriores. Las fuentes fallidas no se cuentan como actualizadas.

ESPN/FotMob no proporcionan una lista de partidos en estos adaptadores: se informa de su recuento de temporada y variación de cobertura, que no equivale a partidos individualmente modificados. Understat permite comparar encuentros por ID y listar nuevos/modificados, incluidos cambios de marcador o xG. Un recuento no disponible permanece desconocido. Las fuentes no se suman entre sí para contar partidos. El resumen corresponde a la última actualización de esa sesión y se limpia al cambiar de liga.

## Frescura de los goles

La combinación conserva la prioridad por liga, con una excepción para goles distintos con más PJ conocidos o, con iguales PJ, fecha de campo posterior. Una fuente antigua o fallida no bloquea un recuento más completo ya validado en otra. La hora de consulta no equivale a la fecha del último partido. Empates en cobertura/fecha, mismos valores y muestras dudosas mantienen prioridad; las correcciones a la baja o a cero se aceptan si cumplen la misma regla. Se aplica al importar, cargar caché y actualizar; no depende del nombre de un jugador.

Cada derivado de goles conserva numerador y denominador de la misma muestra. Solo para equipos sin minutos publicados, goles/90 usa 90 minutos nominales por PJ de su propio proveedor, con etiqueta explícita; nunca se infieren minutos de jugadores. Si las columnas usan capturas distintas, puede consultar ambos valores originales del proveedor de los goles; se indican en la procedencia. [Regla, formatos y caso Budimir](COMBINED.md#goles-y-capturas-de-distinta-fecha).

## Score de jugador y de equipo

El score individual usa el radar de su perfil, el aporte de goles, asistencias, xG y xA por 90 en jugadores de campo y el ajuste lineal de juego limpio. Tanto la ficha como la tabla y los rankings usan la referencia común de temporada. Se requieren todos los ejes del radar y muestra suficiente. Las métricas ofensivas con muestra válida aportan según su posición y peso por perfil. [Definiciones completas](SCORES.md).

El score de equipo es `Σ(score_i × minutos_i) / Σ(minutos_i)`. Solo participan jugadores asignados al equipo por ID con score válido y minutos positivos publicados. No se imputan minutos ni scores ausentes. Se muestran jugadores ponderados/total, minutos utilizados, pesos y contribuciones. Un score cero válido participa; cero minutos no añade peso; sin participantes el resultado es null.

La misma ponderación se usa para cada bloque, incluidos defensa (DEF), delantera (DEL), ataque (DEL + MED de perfil ofensivo) y centros del campo ofensivo/defensivo. Los perfiles MED seleccionan candidatos mediante percentiles de sus índices estadísticos; hasta 10 puntos de diferencia significa equilibrado, incluido en ambos grupos. El perfil elige sus ejes antes de calcular el único score MED; cambiar de ranking no lo modifica. Los puestos tácticos publicados y sus filtros se documentan en [ROLES_METRICS.md](ROLES_METRICS.md). El radar de equipo representa las medias por posición y el mismo promedio general. Se eliminan los índices de equipo independientes de sus jugadores. Los KPI de equipo conservan sus estadísticas originales; los filtros no cambian pesos ni referencias.

Los totales de asistencias y paradas muestran la suma publicada y su cobertura aunque falten algunos registros. Un subtotal parcial no se presenta como cobertura completa ni se completa con ceros.

## Líderes de portada por 90 minutos

La portada ofrece nueve tarjetas con unidades fijas: goles totales, goles/90, pases completados/90, asistencias totales, asistencias/90, xG, xA, precisión de pase y paradas/90. El modo de la tabla no transforma estas tarjetas. La portada no muestra el selector Totales/Por 90 ni su separador; permanece disponible en jugadores, equipos y comparador. Ver ranking abre su misma medida y unidad, orden descendente y filtros limpios; la columna de la tasa queda junto al nombre. Los totales de liga conservan sus sumas y los scores de posición no cambian.

Goles/90 y asistencias/90 usan el recuento y los minutos de su propia fuente. Pases completados/90 conserva la tasa publicada o un total verificado con sus minutos. Paradas/90 es una métrica independiente: recorre los proveedores inequívocamente unidos en el orden de prioridad y usa el primero que tiene tasa publicada o recuento y minutos propios. Por ello, un total ESPN puede acompañarse de una tasa FotMob, con procedencia y muestra separadas. Nunca se dividen paradas ESPN por minutos Understat/FotMob.

Cada fila de una tasa muestra los minutos de su muestra. Los mínimos iniciales editables son 450 minutos para las tasas de juego de campo y 180 para paradas. Se aplican a los minutos propios de esa tasa y se comparten entre portada y su ranking completo; los totales no reciben este corte. Pueden ajustarse desde la portada y el ranking, o ponerse a cero para ver todas las muestras. La tabla indica el criterio activo; navegar a otra vista, posición o unidad sale de esa selección de líderes. Sin minutos positivos ni tasa publicada, la tasa queda desconocida y no entra en el ranking; un cero real se conserva. No se imputan minutos de otra fuente ni se reconstruyen totales a partir de tasas redondeadas.

## Fichas FotMob y valores ausentes

Al abrir la web se elige el agregado validado más reciente de cada fuente. En FotMob se recuperan además posiciones conocidas y campos de fichas verificadas de la otra captura, siempre para el mismo ID, club, competición y temporada. Una respuesta agregada sin posición no borra la posición conocida de una ficha. Los campos conservan su fecha, minutos y partidos originales; un cero publicado sigue siendo válido. Un perfil verificado posterior puede actualizar un campo aunque el agregado que lo contiene sea anterior. No se recuperan valores numéricos sin verificación de ficha ni se mezclan porteros con jugadores de campo conocidos.

La actualización del propietario recupera esa evidencia antes de aplicar fichas nuevas. Una respuesta de ficha antigua no puede sobrescribir una posición ni un campo de una ficha posterior; las fechas se comparan por campo, no solo por el agregado. Conversión y goles menos xG se recalculan cuando cambian sus componentes y estos comparten captura, minutos y partidos propios; sin esa correspondencia quedan ausentes.

Esta recuperación se aplica tanto a IndexedDB al iniciar el cliente como a la lectura pública de un agregado FotMob guardado en el servidor. La lectura pública usa la captura embebida como respaldo y no consulta proveedores ni permite escrituras. La ficha y la ayuda de posición indican cuándo se conserva una posición de otra captura.

En ESPN también se conservan los alias publicados del mismo ID/club/liga/temporada al elegir capturas en navegador o servidor. El adaptador incluye nombre visible, nombre completo, nombre corto y `firstName + lastName`: por ejemplo, Cala publica «Álex Calatrava» en esos dos últimos campos de identidad. Sirven de puente hacia FotMob después de una coincidencia ESPN inequívoca. Los cruces siguen exigiendo mejor coincidencia única en ambos sentidos y compatibilidad de portería. No se une por compartir solo el nombre de pila.

`scripts/enrich_espn_identities.cjs` permite reutilizar plantillas originales `roster-<id>.json` para añadir solo alias, sin sustituir cifras ni su fecha de captura. Recibe por stdin un JSON con `source`, `folder` y `output`. Verifica temporada y equipo; registra fecha/procedencia de cada alias y escribe la salida de forma atómica. Las plantillas, opciones y JSON generados quedan fuera de GitHub.

Para una auditoría sin red ni cambios de datos: `node scripts/audit_scores.cjs --output /tmp/grada-score-audit.json`. Valida las once capturas, motivos de score pendiente, discrepancias de posición, score único entre ámbitos y medias de equipo. Simula por separado pérdida/recuperación de posiciones, con marcas de simulación y sin escribir en las capturas. Puede usarse `--data-dir` para otra carpeta de capturas reales y `--skip-recovery` para omitir esas simulaciones. [Resultados del 11 de noviembre](SCORE_AUDIT.md).

El enlace «Ver captura publicada» de la ficha abre `?datos=publicados&liga=<liga>&jugador=<id>`: solicita los JSON embebidos en esa publicación y omite las copias guardadas solo para esa navegación. Conserva IndexedDB; no elimina las actualizaciones del propietario. Liga y jugador se buscan en los datos cargados. Sirve para reproducir una ficha con las mismas capturas, no para afirmar que esos son los datos más recientes del proveedor. Por ejemplo, [Vinícius en la captura publicada](https://grada-futbol-analitica.ivanmatema2.chatgpt.site/?datos=publicados&liga=laliga&jugador=combined%3A7008).

Las fichas verificadas por ID y club añaden pases completados totales y otras cifras publicadas, además de posiciones amplias. Una ficha cuya competición/temporada no coincide puede aportar únicamente la posición explícita; sus estadísticas numéricas no se mezclan. Los intentos de pase no se reconstruyen de porcentajes redondeados. Los pases progresivos y rompelíneas siguen siendo conceptos distintos.

El mapa completo de tiros de un jugador puede completar los tiros a puerta cuando su recuento coincide con los tiros publicados. En porteros, el xG de tiros a puerta recibidos se suma únicamente cuando el mapa permite verificar la cobertura de paradas y goles sin autogoles. No equivale al xG previo de todos los tiros rivales ni al total de equipo.

## xGOT recibido y score del portero

Opta define goles evitados como xGOT recibido menos goles encajados, excluyendo autogoles. Véanse [la definición del modelo](https://www.statsperform.com/insights/introducing-expected-goals-on-target-xgot/) y [la explicación publicada en FotMob](https://www.fotmob.com/news/akm7eviorlg214sbuz28xtlp8/donnarumma-v-navas-are-psg-really-getting-a-goalkeeper-upgrade).

Se obtiene xGOT/PSxG como goles evitados publicados + goles encajados sin autogoles de la misma ficha. Los autogoles y la cobertura de todos los goles se verifican en el mapa. Si ese agregado no está disponible, se usa la suma por tiro únicamente cuando el recuento completo se comprueba. Se registra método, fecha, minutos, PJ, goles emparejados y autogoles excluidos. No se calcula a partir de cifras de ESPN ni del xG de equipo.

El eje Eficacia vs xGOT es `100 × (1 − goles_sin_autogoles / xGOT_recibido)`, con ambos componentes de esa misma muestra. Positivo significa menos goles recibidos que el modelo; cero coincide; negativo indica más. Se incorpora al score de porteros cuando hay cinco referencias suficientes y sustituye el eje de goles evitados para no contar dos veces el mismo componente. Con xGOT cero el cociente queda desconocido.

Los guiones de tablas y fichas explican su causa: dato ausente, definición diferente, minutos insuficientes, muestra xGOT no verificable o falta de ejes. Nunca se sustituyen automáticamente por cero.

## Fechas visibles de los datos

El panel **Datos cargados** aparece bajo el título en todas las vistas. Resume las fechas de las estadísticas por fuente; al abrirlo muestra cada liga/fuente, incluida Todas las ligas y Selecciones. Las fichas de jugadores/equipos y el comparador de jugadores incluyen también un resumen de sus capturas estadísticas. Las horas corresponden a `Europe/Madrid`, incluido su cambio estacional.

La **captura base** usa `metadata.sources[fuente].imported_at`. **Estadísticas** muestra el intervalo entre esa captura y los contextos de campos numéricos disponibles, incluidas cifras cero, tasas publicadas, minutos propios y componentes originales. Recorre también las fichas originales enlazadas, aunque el combinado haya elegido otro proveedor. No equivale a la fecha del último partido ni garantiza que todos los campos lleguen hasta el extremo más reciente. En Todas se usan los metadatos de cada liga, sin sustituirlos por la fecha global más antigua.

**Fichas** recoge por separado posición y nacionalidad: actualizar solo identidad no hace parecer más recientes las estadísticas. Una fecha desconocida se muestra como «Sin fecha»; nunca se sustituye por la hora actual. Los modelos de fechas se reutilizan por snapshot para no recorrer todas las fichas al cambiar de vista.

**Último intento aquí** registra la hora local de fin de consulta y su resultado en este navegador: «Consulta válida» o «Se conservan datos». Se conserva un único registro por liga/fuente en `localStorage` (como máximo 15 para el catálogo actual); si falla el almacenamiento, solo dura la sesión. Una respuesta válida puede ser la misma captura o provenir de caché: no se cambia su fecha por la del intento. Las fuentes rechazadas o fallidas mantienen sus datos y fechas anteriores. Este historial no se comparte entre dispositivos ni modifica las capturas o sus metadatos.

## Acceso del propietario

Desde el 21 de noviembre de 2026, por petición del propietario, el icono de actualización inicia el refresco tras comprobar su sesión de ChatGPT, **sin contraseña adicional ni cookie de desbloqueo**. La web conserva su audiencia privada. Si la sesión ha caducado o se usa otra cuenta, se ofrece entrar o cambiar de cuenta con las rutas de Sites.

`worker/owner.cjs` autoriza cada consulta de fuentes y fichas por las cabeceras de identidad autenticadas de Sites. El ID previamente vinculado en `owner/config.json` de R2 `BUCKET` sigue siendo la autoridad: otra cuenta con el mismo correo no puede reemplazarlo. Si todavía no existe vinculación, se comprueba el correo verificado contra `GRADA_OWNER_EMAIL`. El navegador no decide los permisos; sin identidad, con otra cuenta o si falla la configuración/R2 se deniega la consulta.

Se retiran los formularios y las rutas de alta, login y logout de la contraseña adicional. Ya no se comprueban PBKDF2, firmas HMAC ni caducidad de 30 minutos; `GRADA_OWNER_SESSION_SECRET` deja de ser necesario. El formato antiguo puede conservar campos privados heredados, que se ignoran y no se exponen ni se reescriben. La cookie antigua se elimina cuando está presente en la comprobación de estado. Los campos de compatibilidad de estado permiten actualizar desde una pestaña anterior sin pedir contraseña.

Las peticiones de actualización y el estado siguen limitados al mismo origen. Se conservan los límites de hosts, redirecciones, temporadas, tamaños, IDs, validación y caché. Las capturas públicas de lectura nunca inician consultas al proveedor. Solo se requiere configurar `GRADA_OWNER_EMAIL` y R2; `.env.example` documenta el nombre sin valor. Los secretos existentes y la audiencia de Sites no cambian como parte de esta actualización.

## Permisos de las fuentes · actualizado el 14 de noviembre de 2026

El 9 de noviembre el propietario solicitó conservar los datos mientras gestionaba los permisos. El 14 de noviembre restringió el Site a su cuenta; su acceso actual es privado. Estas decisiones no equivalen a obtener licencias de las fuentes. [ESPN remite a las condiciones de Disney](https://support.espn.com/hc/en-us/articles/360035445091-Terms-of-Use): [el texto en español](https://disneytermsofuse.com/spanish/) restringe extracción automatizada y reutilización pública sin autorización. [FotMob, condiciones de 22 de octubre de 2026](https://www.fotmob.com/tos.txt), exige consentimiento escrito para extracción, reproducción y redistribución de sus datos. Understat se encuentra en mantenimiento y no se ha podido verificar una licencia para redistribuirlos. Que un dato sea visible gratuitamente o se cite la fuente no concede por sí solo permiso. El 14 de noviembre se enviaron tres solicitudes de permiso, sin URL publicada ni firma personal: ESPN (Content Rights Management, solicitando derivación a licencias de estadísticas), FotMob y Understat. La correspondencia y los datos del remitente no se publican en Git. Envío confirmado no equivale a licencia concedida.

## Generación reproducible

```sh
python scripts/import_leagues.py --all --profiles
node scripts/build_history_baseline.cjs
python scripts/build_worker.py
node scripts/serve.mjs 8000
```

Python 3.11+ y Node 22+; sin paquetes adicionales. Para acceso a Internet desde Node, conserva el proxy/CA configurados en tu entorno. Con Node 24 puede utilizarse `NODE_USE_ENV_PROXY=1`.

Para reutilizar HTML real, `--input-root` mantiene los rankings/ESPN y `--profiles-root` lee `<liga>/<id>.html`, conservando mtime como fecha de captura. `scripts/enrich_fotmob.py` también se ejecuta por liga y regenera JSON/SQLite coherentes. `scripts/build_combined.cjs` incorpora los scores ponderados y sus contribuciones. Los datos, caches, bases y Worker generado quedan fuera de GitHub.

El servidor estático de Python permite revisar las capturas y la interfaz; las rutas de actualización de FotMob/Understat requieren el Worker. GitHub Pages sirve capturas estáticas y no ejecuta estos endpoints. Sites es el alojamiento principal.

### Penaltis cometidos

El refresco FotMob incluye `penalty_conceded`, con las temporadas por ranking documentadas en DATA.md. La copia de penaltis puede ser posterior al resto: su recuperación por ID/club conserva esa fecha, incluye desconocidos de la captura posterior y evita recuperar valores anteriores de jugadores que ya no aparecen. El dato penaliza como cinco amarillas con muestra propia suficiente; no deja al jugador sin score cuando falta la métrica. La descarga de Analítica Fantasy es independiente, mediante su generador local; no añade un proveedor al botón de actualización ni mezcla puntos fantasy con estadísticas del Site.

### Informe Fantasy de LaLiga

Análisis Fantasy sirve modelos precomputados y fechados, más su cruce auditable. Sus capturas son independientes de los rankings; el botón de actualización general no reentrena modelos ni sustituye los puntos de la captura Fantasy. Para regenerar, usar los generadores y requisitos de [FANTASY_REGRESSION.md](FANTASY_REGRESSION.md), comprobar cohortes/validación y publicar los cuatro archivos coherentes.

Las fichas admiten también los títulos publicados `big_chance_created_team_title` y `ShotsOnTarget`, con la misma comprobación de jugador, club, liga y temporada. Se conserva la tasa de tiros a puerta /90 cuando la ficha la publica explícitamente, sin exigir un mapa completo para ese valor. No se interpreta un ítem ausente como cero ni se confunden regates defensivos sufridos con regates logrados. Estas correcciones de extracción se aplican a las siguientes consultas verificadas, sin cambiar fechas o rellenar cifras a mano.
