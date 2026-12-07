# 20261207-codex-ideal-nationality · Nacionalidad en los onces ideales

- Estado: `review`
- Responsable: Codex
- Revisor: subagente técnico; sin aprobación humana registrada
- Rama: `feat/ideal-nationality`
- Base nativa sincronizada: `e3d37508387f71e3e0e5ce9961549c6fe3bbaf0a`
- Base GitHub: `78f1291bb981cfe7caac290d83ffa216baba4757`
- Issue: no creado
- PR: pendiente
- Entrega: merge y publicación, manteniendo el Site privado

## Objetivo y alcance

Mostrar la nacionalidad junto al club en los onces ideales de liga, global y club: bandera y nombre del país en la tarjeta, y columna en el detalle de jugadores. Reutilizar el país deportivo FotMob verificado y los componentes existentes; conservar `—` sin excluir a jugadores cuando no hay dato válido. No cambia la selección, formación, score, estadísticas o permisos.

Codex modifica `dist/nations.js`, `dist/ideal.js`, CSS, documentación y pruebas existentes. El subagente `league_position_review` revisa datos y diff sin editar. El dibujo compartido de Selecciones mantiene su presentación habitual.

## Aceptación

- [x] Nacionalidad verificada junto al club en tarjetas y tabla, con score primero.
- [x] Ausentes o identidad incompatible mantienen `—`, sin alterar el once.
- [x] Texto legible y adaptable; club y acceso a ficha conservados.
- [ ] Pruebas/revisión, PR/merge y despliegue privado verificados.

## Evidencia y resultado

Auditoría previa de capturas reales: las 165 plazas de los quince onces de liga/global tienen nacionalidad FotMob verificada. Sin nuevas descargas de jugadores ni partidos. Implementada la opción de presentación solo en Onces ideales. Revisión cruzada sin bloqueantes; sin QA visual de navegador disponible. Pruebas: 52 archivos Node, incluidos ocho casos de dominio/render de Onces ideales (uno nuevo con país válido, inválido y sin respaldo desde otra ficha canónica), y suites de navegación, Selecciones y nacionalidad; ESLint, documentación y diff correctos. No se modifican las capturas, bases, asignador, pesos o scores. Validación VM/DOM del Worker exacto correcta: quince onces, 165 plazas con país, once de Real Madrid, navegación a la ficha y presentación habitual de Selecciones; referencia de 6.537 jugadores y 34 capturas, máximo seis consultas simultáneas. Worker SHA256 `7a5f69be6db34f3ea2074fb56f8797ae724bd1e3a26256baa7a074c715946883`; bundle `fdb444c9667b4320d566e1fd8a4b488c61435e2c53780a67ab93535815a55e7d`, gzip 120.379 bytes.
