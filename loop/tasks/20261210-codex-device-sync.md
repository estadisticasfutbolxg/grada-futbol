# 20261210-codex-device-sync · Capturas compartidas entre dispositivos

- Estado: `review`
- Responsable: Codex
- Revisor: autocontrol
- Rama: `fix/20261210-device-data-sync`
- Base nativa: `0d7387ade160cc15980211edf7eb69cea9808a87`, sincronizada el 10 de diciembre
- Objetivo: móvil y escritorio cargan las mismas capturas privadas

## Alcance y plan

Separar persistencia compartida del respaldo IndexedDB. Guardar capturas completas ESPN/FotMob por competición en R2 privado, migrar copias locales al cargar, preservar procedencia y muestras con selectCapture, proteger escrituras concurrentes y comunicar fallos de sincronización. Validar API y dos clientes, crear PR e integrar/publicar manteniendo el acceso exclusivo del propietario. Archivos compartidos: app, empaquetador, módulos sync/captures, pruebas y documentación. Sin nuevos proveedores ni métricas ni cambios del score. No se leen los navegadores del usuario.

## Aceptación

- [x] Dos clientes con cachés distintas convergen al estado compartido sin sobrescribir capturas nuevas con antiguas.
- [x] Se conservan fichas enriquecidas, campos y fechas; datos y scores no se inventan.
- [x] Solo propietario y mismo origen pueden escribir; límites y concurrencia comprobados.
- [x] Fallos conservan respaldo local con aviso; histórico no se guarda desde datos sin sincronizar.
- [ ] Pruebas, autocontrol, GitHub y publicación privada verificadas.

## Evidencia y límites

58 archivos Node correctos; ESLint, documentación, diff y compilación Python correctos. Ocho casos de sincronización: dos dispositivos convergen, copia antigua no revierte nuevas, carga igual no sube de nuevo, campos verificados/ceros conservan muestras, escritores concurrentes conservan la fuente más reciente, autorización/origen/tamaño/liga validados, fallos conservan datos y reintento, compresión gzip privada. Pruebas de aplicación para dispositivo sin caché con descargas publicadas fallidas y respaldo local sin conexión. Fixtures aisladas; ningún dato ficticio servido.

VM/DOM de la versión empaquetada: 17 competiciones/34 capturas reales, 6.537 jugadores de referencia y 7.907 entidades históricas. 17 capturas compartidas más referencia/histórico en R2 simulado, score de España coherente con Selecciones y sin variaciones con iguales datos. Pesos y fichero del modelo intactos. Sin navegador disponible ni acceso a los datos del navegador del usuario; la migración real requiere abrir el dispositivo que contiene los datos locales. Sin nuevas descargas de jugadores ni partidos ni cambios en SQLite/capturas publicadas.

## Resultado pendiente

Código y autocontrol completados; falta registrar PR, CI, merge y despliegue privado. La migración se realiza automáticamente al abrir, sin nuevas consultas a proveedores. Las pestañas ya abiertas requieren recargar o reintentar para recibir cambios de otro dispositivo; no se promete sincronización en tiempo real.
