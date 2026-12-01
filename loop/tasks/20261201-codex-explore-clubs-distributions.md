# Comparadores, onces de club y distribuciones

- Estado: `review`
- Responsable: Codex
- Revisión: autocontrol, sin revisión humana independiente
- Rama: `feat/ideal-clubs-alphabetical`
- Base nativa: `684da54f7526e6ec6a1924634e56f6bf3b115fef`
- Base GitHub: `c22bb851314278d2914021363893913d3500b3dd`

## Alcance autorizado

Orden alfabético español de selectores del comparador, equipos y ligas de onces. Segundo selector de club en onces ideales, manteniendo identidad, candidatos domésticos, siete formaciones coherentes, media simple y score canónico. Texto visible más sencillo, con detalles técnicos desplegables. Al abrir un equipo desde un ranking de línea, mostrar miembros exactos, scores, minutos, pesos y pendientes, y poder abrir las fichas. Sección Distribuciones: histogramas de scores por competición y nube de jugadores en dos ejes elegibles, con perfil y selección de ligas, percentiles y apertura por teclado/clic. Sin nuevas descargas, cambios de pesos, fórmulas, muestras ni fuentes. Publicación privada y GitHub autorizados.

## Verificación prevista

Orden sin mutar datos ni selección. XI de club sin jugadores ajenos y caché por modelo/club, invalidada al actualizar. Motivos de once incompleto explícitos; cero score válido. Distribuciones con suma de intervalos correcta, score1 en último intervalo y exclusión de ausentes sin imputar. Puntos usan ejes y percentiles del modelo existente, no recuentos incompatibles. Ledger de ranking usa el mismo conjunto que calcula la cifra. Pruebas proporcionales, lint, Worker exacto, PR/CI/merge y Sites privado.

## Implementación

Orden español por nombre en opciones del comparador, equipos y ligas de onces. Selector independiente de club con cálculo bajo demanda por ID y caché del modelo; mantiene ranking de ligas y limpia clubes inválidos al cambiar ámbito. Ledger visible en fichas de equipos de rankings usando exactamente `unitSummary` o `squad`; incluye pendientes y fichas individuales sin abrir dos diálogos. Score primero y tres decimales. Ayudas de comparación en desplegable, textos visibles más cortos; glosario técnico conservado.

Nuevo módulo distributions.js sin dependencias externas: diez intervalos de frecuencia relativa, score medio y recuento por competición, pares de percentiles existentes del modelo por perfil y ejes. Filtros reutilizan referencia global y selección de competiciones; cero válido, ausentes excluidos, puntos superpuestos indicados y clic/Enter/Espacio abren ficha. [Criterios](../../docs/DISTRIBUTIONS.md), [clubes](../../docs/IDEAL.md).

## Comprobaciones

48 archivos Node y28 pruebas Python correctos; ESLint, Ruff, documentación y diff correctos. Incluye nombres acentuados y selección persistente, onces de club por ID/caché/modelo nuevo, pendientes sin ceros, ledger de delantera con únicamente delanteros y apertura de ficha sin un segundo diálogo, histogramas con límites0/1 y suma de recuentos, pares de percentiles con cero, ausentes, vacío, filtro y clic/Enter. El empaquetador valida e incluye el módulo nuevo; declarada su variable global de solo lectura en ESLint. Sin descargas ni modificaciones de jugadores/partidos, bases, pesos, perfiles o fórmulas. Sin QA visual disponible.
