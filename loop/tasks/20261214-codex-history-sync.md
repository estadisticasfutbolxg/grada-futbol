# Sincronización de capturas y evolución

- Estado: `review`
- Responsable: Codex
- Revisor: autocontrol
- Rama: fix/20261214-history-sync
- Base: cce9592c58f2f2a6b8a4e90d74a612f3efaae1e2

Los registros de producción del 13 de diciembre muestran cancelaciones por esperas entre peticiones de capturas compartidas y descargas. El Worker sirve la captura comprimida desde R2 con el flujo de la petición que la solicitó y reutiliza únicamente decodificaciones ya resueltas de los archivos publicados. Un reintento de sincronización guarda la captura histórica pendiente de la sesión cuando recupera la cobertura. Evolución muestra la fecha de la última captura guardada.

Validación prevista con pruebas de concurrencia, reintento, histórico y suite completa. Integración por PR y publicación privada. La primera captura posterior a la corrección usará la fecha real del guardado.
