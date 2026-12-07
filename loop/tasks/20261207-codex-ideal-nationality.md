# 20261207-codex-ideal-nationality · Nacionalidad en los onces ideales

- Estado: `done`
- Responsable: Codex
- Revisor: subagente técnico; sin aprobación humana registrada
- Rama: `feat/ideal-nationality`
- Base nativa sincronizada: `e3d37508387f71e3e0e5ce9961549c6fe3bbaf0a`
- Base GitHub: `78f1291bb981cfe7caac290d83ffa216baba4757`
- Issue: no creado
- PR: [#103](https://github.com/estadisticasfutbolxg/grada-futbol/pull/103), integrado con CI correcto
- Entrega: merge y publicación, manteniendo el Site privado

## Objetivo y alcance

Mostrar la nacionalidad junto al club en los onces ideales de liga, global y club: bandera y nombre del país en la tarjeta, y columna en el detalle de jugadores. Reutilizar el país deportivo FotMob verificado y los componentes existentes; conservar `—` sin excluir a jugadores cuando no hay dato válido. No cambia la selección, formación, score, estadísticas o permisos.

Codex modifica `dist/nations.js`, `dist/ideal.js`, CSS, documentación y pruebas existentes. El subagente `league_position_review` revisa datos y diff sin editar. El dibujo compartido de Selecciones mantiene su presentación habitual.

## Aceptación

- [x] Nacionalidad verificada junto al club en tarjetas y tabla, con score primero.
- [x] Ausentes o identidad incompatible mantienen `—`, sin alterar el once.
- [x] Texto legible y adaptable; club y acceso a ficha conservados.
- [x] Pruebas/revisión, PR/merge y despliegue privado verificados.

## Evidencia y resultado

Auditoría previa de capturas reales: las 165 plazas de los quince onces de liga/global tienen nacionalidad FotMob verificada. Sin nuevas descargas de jugadores ni partidos. Implementada la opción de presentación solo en Onces ideales. Revisión cruzada sin bloqueantes; sin QA visual de navegador disponible. Pruebas: 52 archivos Node, incluidos ocho casos de dominio/render de Onces ideales (uno nuevo con país válido, inválido y sin respaldo desde otra ficha canónica), y suites de navegación, Selecciones y nacionalidad; ESLint, documentación y diff correctos. No se modifican las capturas, bases, asignador, pesos o scores. Validación VM/DOM del Worker exacto correcta: quince onces, 165 plazas con país, once de Real Madrid, navegación a la ficha y presentación habitual de Selecciones; referencia de 6.537 jugadores y 34 capturas, máximo seis consultas simultáneas. Worker SHA256 `7a5f69be6db34f3ea2074fb56f8797ae724bd1e3a26256baa7a074c715946883`; bundle `fdb444c9667b4320d566e1fd8a4b488c61435e2c53780a67ab93535815a55e7d`, gzip 120.379 bytes.


## Publicación

Fuente nativa `3064eb7dfd26490491f7f1b3c26003f0b6cc9ebf`, push confirmado. PR GitHub HEAD `0f84b680f8fb9539ec41c40cb8f4bc1d6163d75e`, merge/main verificado `667218ada647b671c9876fe73f59542417c69dc9`. CI correcto, incluidos los 28 tests Python que ejecuta el workflow. **v54**, despliegue `appgdep_6b16b47856a88191afd925a7d1ffbb79` succeeded, artefacto exacto antes verificado en VM/DOM. Site privado del propietario: política revisión 3, sin visitantes, entorno revisión 1 conservado. HTTP posterior correcto: HTML/bundle/CSS exactos, nuevo renderer y estilos de nacionalidad presentes, 34 capturas y cuatro informes intactos, catálogo 14 ligas/236 puestos sin cambios, 48 rutas retiradas con 400/404 y actualización sin identidad con 401. El bearer técnico de comprobación no concede identidad de propietario.

Sin descargas ni modificaciones de jugadores, partidos o bases; es un cambio de presentación con los países ya verificados.
