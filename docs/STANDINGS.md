# Puesto de los equipos en su liga

El puesto es el publicado por la fuente, no un ranking calculado por GRADA. No modifica estadísticas ni scores. Se muestra también en las vistas de torneos y de temporada cuando el ID FotMob del club permite reconocer una única liga doméstica cargada. Una posición de Champions no se presenta como posición de liga.

## Procedencia y contrato

- ESPN: `standings.entries[].stats[name=rank].value`. `note.rank` describe una nota de clasificación y no es el puesto.
- FotMob: `overview.table[].data.table.all[].idx`, de la tabla de la fase configurada para esa liga.
- No se ordenan puntos ni se reconstruyen desempates. Un puesto no publicado, una identidad ambigua o dos puestos diferentes de la misma fuente en el mismo instante producen `null`, mostrado como `—`.

Los equipos pueden tener `leaguePosition` y un objeto `leagueStanding`: `position`, `source`, `league_key`, `competition`, `season`, `season_id`, `team_id` de la fuente, `table_size`, `captured_at`, `url`, `phase` y `matches`. `provider_updated_at` se conserva solo si la fuente lo publica con una fecha válida. El contexto permite distinguir los partidos y la captura de la clasificación de las estadísticas acumuladas que ya tenía el equipo. Las fechas son UTC; descargar la tabla no actualiza la fecha de las estadísticas antiguas.

`dist/standings.js` valida el contrato y resuelve por IDs publicados, sin cruzar nombres. Entre capturas válidas de una misma liga elige la fecha más reciente; a igualdad de instante prioriza FotMob. Las fichas de jugadores nunca reciben un puesto de equipo. Una agregación de liga y torneos conserva un único puesto doméstico: no se suma ni se pondera.

## Captura independiente y reproducción

Para obtener tablas actuales sin volver a descargar plantillas, perfiles o estadísticas:

```sh
node scripts/import_team_standings.cjs --raw-dir /ruta/de/cache/standings
```

En entornos donde Node necesite utilizar el proxy configurado, anteponer `NODE_USE_ENV_PROXY=1`. También se admite `--output /ruta/team-standings.json`.

El generador consulta una tabla ESPN por cada liga doméstica activa y enlaza su ID de equipo al ID FotMob a través de las capturas combinadas ya verificadas. Exige competición, temporada, tamaño de tabla, IDs únicos y partidos compatibles. Publica `dist/team-standings.json` mediante renombrado atómico solo cuando todas las ligas responden correctamente; ante un fallo conserva el catálogo anterior completo con sus fechas originales.

El catálogo generado y sus cachés no se versionan. El generador, el módulo y las pruebas sí. Sites empaqueta el catálogo local existente. En navegador su carga es opcional: espera a la validación del registro de ligas, y un fallo no impide abrir la web. En Node se admite su ausencia. En las siguientes actualizaciones generales, los importadores ESPN y FotMob conservan también el puesto y su captura dentro de cada equipo; el resolver puede usar ese contexto más reciente sin esperar a regenerar el catálogo independiente. El botón general no incorpora una descarga adicional de tablas.

## Comprobación de la incorporación

La captura independiente del 4 de diciembre de 2026 descargó las tablas de las 14 ligas domésticas activas: 236 clubes, sin errores, entre 13:53:32 y 13:53:34 UTC. No descargó jugadores ni partidos individuales. LaLiga publicó Real Madrid 2.º, con 15 partidos en esa tabla. Esa muestra pertenece a la clasificación y no reemplaza los partidos de una captura estadística anterior.

`tests/standings.test.cjs` cubre procedencia, fechas independientes, prioridad de capturas, conflictos, IDs, carga del registro y catálogo en distinto orden, las 14 ligas sin clave de liga dentro de la fila y conservación del puesto al agregar una liga con Champions. Las pruebas utilizan fixtures aisladas, que nunca se sirven como datos del producto.
