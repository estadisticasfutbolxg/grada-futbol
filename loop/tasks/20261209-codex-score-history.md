# 20261209-codex-score-history · Evolución privada de los scores

- Estado: `done`
- Responsable: Codex
- Revisor: autocontrol; sin revisión independiente atribuida
- Rama: `feat/20261209-score-history`
- Base nativa: `8c2f4fb4d6782ae965401da750de7bf826323d5b`, sincronizada el 9 de diciembre
- Issue: no creado
- PR: [#114](https://github.com/estadisticasfutbolxg/grada-futbol/pull/114), integrado
- Objetivo de entrega: merge y despliegue privado

## Objetivo y alcance

Guardar instantáneas inmutables de jugadores, equipos, onces ideales y selecciones en R2 privado, desde esta entrega y tras cada actualización validada. Mostrar cambio respecto a la instantánea inmediatamente anterior y gráficos de evolución. Preservar datos desconocidos, referencia cargada, fechas de fuente, versión de cálculo y composición de los onces. No inventar historia retrospectiva ni atribuir variaciones relativas solo al rendimiento.

Módulos nuevos de histórico/dominio, API privada, interfaz, integración en actualización/tablas, generador de primera captura, build y pruebas. Sin cambios de pesos, métricas o proveedores ni nueva descarga general. No hay otras tareas activas sobre estos archivos. Sin subagentes.

## Aceptación

- [x] Persistencia fuera del navegador; autorización de propietario y origen antes de leer/escribir; límites y errores explícitos.
- [x] Cero válido, ausencias explícitas, identidad por ID, instantáneas idempotentes e inmutables.
- [x] Fecha del registro y de las fuentes, modelo y cobertura conservados; variaciones no comparables señaladas.
- [x] Evolución de cuatro tipos, onces por club/liga/global, composición conservada y deltas en scores.
- [x] Guardado tras actualización y primera captura preparada con datos reales; sin bloquear carga inicial.
- [x] Pruebas, auditoría de scores sin cambios, CI, merge y publicación privada verificadas.

## Plan

1. Implementar formato y API de instantáneas en el R2 existente.
2. Integrar guardado, deltas y sección de gráficos sin modificar scores.
3. Probar persistencia, permisos, muestras y navegación; publicar y registrar límites reales.

## Evidencia local y autocontrol

- 57 archivos Node correctos; cinco archivos específicos de histórico/fechas vueltos a comprobar tras el ajuste final. ESLint, Ruff de build, compilación Python, documentación y diff correctos. CI completo pendiente.
- Casos: permisos anónimo/otra cuenta/mismo correo con otro ID fijado, CSRF/origen, límites, escritura condicional, idempotencia/conflictos, conservación de baseline, paginación 43 registros, cero/nulo, once/mean, cambios de versión/perfil/cobertura, huecos, reintentos y actualización automática solo tras fuentes aceptadas.
- Captura inicial real: **7.907 entidades**: 6.537 jugadores, 986 equipos por ámbito, 251 onces (15 liga/global y 236 clubes), 133 países. No son todos scores disponibles: los ausentes quedan `null` con motivos. Calcularla no vuelve a descargar fuentes.
- Datos actuales: 34 capturas originales con hash intacto; ninguna SQLite modificada. Jugadores/partidos descargados o actualizados: **0**. Se añade solo el archivo histórico generado, fuera de GitHub e interno en el Worker.
- Auditoría: 8.072 verificaciones de score por competición, 6.537 perfiles, 3.759 ajustes, 2.546 medias, 13.514 contribuciones. 4.110 válidos y 374 pendientes con mínimo cumplido; mismas cifras que v59.
- Proyección optimizada: los 7.907 registros completos iguales al constructor original antes del añadido de textos de ausencia. Preparación 8,86 → 3,19 s; versión final 3,116 s en este entorno. Reutiliza scores y medias existentes, con pausas entre ámbitos.
- VM/DOM del Worker final exacto: 17 competiciones/34 capturas, 6.537 referencias, líderes y score primero conservados. Cuatro tipos de evolución; primera captura y posterior guardado con R2 simulado entre peticiones, 7.907 entidades, cero cambios de score para mismos datos; build/guardar/leer 4,305 s. Prueba de API sin identidad 401 y ruta interna 404. No es una escritura confirmada en R2 de producción ni QA visual.
- Worker SHA-256 `36b3d1848cb2c0c5082e47ecff6ab3499ab81cd6f0e2f64a751c8502a7720c5d`, bundle `9bfea6fa4ae0ee62c5bddc31a1fd5358b3881b57d4234b56bc77f158709532bb`; 373 activos/16 módulos. Modelo `29501f83441b8567e514663be8c1574b9ddd748dce07eb72c56f09fa39e18a52`.
- Archivo inicial 2.505.456 bytes, preparado el 9 de diciembre, conservando las fechas antiguas de las fuentes. Se inicializará en R2 al acceder el propietario; los tests no se presentan como una confirmación de ese primer guardado real.

## Decisiones y límites

Almacenamiento: archivos comprimidos en el R2 ya existente, sin cambiar bindings, secretos, permisos o cuentas. Endpoint de lectura/escritura solo propietario. Un fingerprint conservador de módulos distingue versiones. No se altera ningún peso ni score.

Captura inicial preparada; sin historia retrospectiva. Una sola captura aún no dibuja evolución entre fechas. Si R2 falla, se informa y quedan hasta cuatro capturas en memoria para reintentar sin cerrar la pestaña; no se afirma persistencia hasta confirmación. [Contrato completo](../../docs/HISTORY.md).

El entorno no ofrece infraestructura CUA (`capabilities: []`): sin prueba visual de navegador o móvil. La comprobación de interfaz descrita es VM/DOM, no layout.

## Resultado y relevo

Implementación, autocontrol y entrega terminados: PR #114 integrado con CI completo correcto, main GitHub `1345421d8ac3363fa4472faf5c4d09742da3c55e`; v60 publicada y HTTP verificado. El primer acceso de producción con identidad del propietario inicializará R2; la credencial técnica de Sites carece de esa identidad y no debe usarse para simularla.


## Publicación comprobada · 9 de diciembre de 2026

- Fuente nativa y remoto verificado `6b0d034f048b8e912855e98440387232d9b4149d`. **v60**, despliegue `appgdep_6b19a0853a3c819190afca5d385f3eed` succeeded; entorno revisión 1. URL: https://grada-futbol-analitica.ivanmatema2.chatgpt.site
- Worker y bundle coinciden con los hashes del autocontrol. HTML y CSS exactos, nuevo histórico y fingerprint empaquetados; sin placeholder pendiente.
- HTTP con credencial técnica sin identidad: tres rutas de histórico 401, dos rutas de captura interna/generada 404; actualización de fuentes 401. No se suplantó la identidad del propietario ni se escribió en su R2 mediante esa credencial.
- 34 capturas y cuatro informes originales intactos; 48 rutas retiradas 400/404. No se descargaron jugadores ni partidos ni se modificaron las SQLite.
- Privacidad posterior: custom, política revisión 3, solo un propietario, sin editores/grupos/visitantes externos. Sin cambios en secretos ni bindings.
- La primera captura existe en el Worker publicado y su archivo de despliegue; su inicialización en el R2 de producción requiere el primer acceso con la cuenta del propietario y es automática. Persistencia/guardado reales del propietario aún no observados desde estas herramientas. Esto no se presenta como un fallo ni como una escritura ya confirmada.
- Cierre documental posterior: sin cambios en los activos; no se vuelve a publicar un Worker idéntico.
