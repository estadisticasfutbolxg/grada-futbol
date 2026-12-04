# Retirar la liga australiana de la aplicación y las bases

- Estado: `review`
- Responsable: Codex
- Revisión técnica: agentes de almacenamiento y pruebas; sin revisión humana independiente
- Rama: `data/remove-australian-league`
- Base nativa: `76e95e7755997d1586ae98c8a1189ed487d9d1b4`
- Base GitHub: `89433846eb7f26a283961fbf6f064163df3611e1`

## Alcance autorizado

Usuario solicita eliminar A-League también de BBDD. Retirar ID exacto `a-league` del catálogo, referencias, importación/actualización y vistas; borrar sus capturas JSON/SQLite y cachés gestionadas, escudos exclusivos. Mantener Europa League (el nombre contiene la subcadena a-league), jugadores australianos en otras ligas y el país deportivo. Regenerar derivados sin fuente australiana, sin descargas ni cambios en pesos/fórmulas. Reutilizar purga automática de IndexedDB/localStorage al cargar. Actualizar pruebas/documentación, PR/merge y publicar manteniendo privado.

## Hallazgos

Auditoría: cuatro artefactos fuente/SQLite y doce escudos exclusivos; dos directorios de caché (135perfiles y12plantillas). SQLite:230jugadores,12equipos,5403contextos,278025bytesgzip/3076096lógicos. Hay derivado australiano en combinado danés de Musa Touré:6min de Dinamarca +196de Australia; debe perder la contribución australiana, conservando su ficha danesa. No existe DB agregada: son bases independientes de competición.

## Eliminación y recálculo

Poda revisada antes de aplicar: cuatro archivos de datos (tres JSON +SQLite.gz), doce escudos exclusivos y dos directorios de caché (135fichas,12plantillas). Total119.340.919bytes físicos. Se eliminaron también dos copias SQLite de trabajo bajo scratch (553.935bytes); otros informes históricos fuera del proyecto no se sirven ni se incluyen. La limpieza usa ID exacto, conservando Europa League y las banderas AU/NZ para nacionalidades.

Quedan17SQLite:105.316.352bytes lógicos y9.771.091gzip. Las34capturas fuente y17bases restantes conservan exactamente su SHA256. Los17combinados se regeneran sin el literal ID australiano y sin consultar proveedores. Musa Touré permanece en Dinamarca con6min y score desconocido; se eliminan sus196min australianos y su posición derivada de esa muestra.

Temporada agregada:6.766→6.537identidades (229exclusivas retiradas; una de las230fichas sigue en Dinamarca),286→274equipos,4.234→4.110scores. Los124scores eliminados pertenecían a identidades retiradas; ningún jugador conservado pierde o gana score. Los4.110scores válidos se recalculan por cambio de referencia, sin modificar fórmula/calibración/pesos. Un perfil de posición pendiente se actualiza (Musa); ningún otro perfil cambia. Auditoría:8.072checks score,6.537perfiles,3.759ajustes,2.546promedios y13.514contribuciones.

La purga existente elimina IndexedDB/legacyESPN e historial de esta liga al recargar, con pruebas específicas. Catálogo antiguo de Australia rechazado aunque declare primera división.50archivos Node y28pruebas Python, ESLint/Ruff, documentación y diff correctos. Sin QA visual disponible. Worker final en validación integrada antes de publicación.
