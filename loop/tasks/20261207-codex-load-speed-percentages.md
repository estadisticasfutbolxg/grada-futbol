# 20261207-codex-load-speed-percentages · Carga paralela y porcentajes del score

- Estado: `review`
- Responsable: Codex
- Revisor: autocontrol, sin aprobación humana registrada
- Rama: `perf/source-combination`
- Base nativa: `99990c811357e8cc1ec6e6477b0deab9a1c020bf`
- Base GitHub: `62b91be978af70b9c3ae596c292f4f6ed835cb66`
- PR: pendiente
- Entrega: merge y publicación privada

## Resultado

Carga inicial y reintentos de hasta seis ligas simultáneas, antes tres: máximo doce solicitudes de fuentes. El servidor conserva dos descompresiones simultáneas, cachés acotadas, validación y recuperación. Sin cambios en fuentes, datos, scores o mínimos; el ajuste posterior del pool de fichas se detalla abajo. No se ocultan ligas para acelerar. Mejora esperable cuando domina la espera de red; no reduce el volumen total transferido ni garantiza un tiempo en dispositivos reales.

Prueba del controlador con 17 ligas y espera simulada fija de 40 ms: 243 ms con tres ligas simultáneas frente a 122 ms con seis, mismo resultado de 17 ligas. No es una medición de Internet. Perfil local inicial: combinación ~3 s, agregación ~1 s y scores ~0,6 s; se descartó una microoptimización de nombres por falta de mejora reproducible.

Por petición posterior, Con score/Sin score muestran debajo el porcentaje sobre los jugadores seleccionados, con un decimal y suma visible 100 %. Sin jugadores aparece —. Score válido cero cuenta. No cambia el mínimo ni la población.

## Validación

52 archivos Node y ESLint correctos. Pruebas existentes ampliadas: límite de carga y recuperación 16→17, actualización excluyente, porcentajes según selección, ceros y estado vacío. Validación VM/DOM del Worker final correcta: 17 competiciones/34 capturas, máximo 12 solicitudes, referencia 6.537 jugadores, porcentajes sobre selección con suma 100 %, quince onces/165 plazas y ficha de jugador; sin QA visual disponible. Sin descargas ni modificaciones de jugadores, partidos o bases.


## Aclaración del usuario: actualización de fichas

El usuario se refiere especialmente al botón de actualizar, no a la carga inicial. Se amplía el pool de fichas FotMob de dos a tres lotes concurrentes después de comprobar un primer lote. Cada lote sigue limitado a seis fichas por los límites de subpeticiones del Worker; hasta dieciocho fichas en vuelo por liga. Servidor: tres consultas por lote, caché/TTL, deduplicación, autenticación, pausa por 401/403/429 y respaldo individual de tres intactos. Se preservan orden, ceros, progreso y datos previos ante fallo. La prueba del pool ahora comprueba tres peticiones superpuestas.

Prueba tras calentamiento: 96 fichas, 16 peticiones, 15 ms simulados por respuesta: 141 ms con dos lotes frente a 96 ms con tres; misma cobertura, sin nueva descarga de proveedores. Los 52 archivos Node y ESLint pasan con el pool de tres.
