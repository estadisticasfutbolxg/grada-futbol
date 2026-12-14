# Coherencia del score entre dispositivos y Evolución

- Estado: `review`
- Responsable: Codex
- Revisor: autocontrol
- Rama: fix/20261214-score-consistency
- Base: 0652a541e7d604189034fed133bbe17181d77f6f

Reproducir el caso Fortuño en portada y Evolución. Usar la referencia de temporada para seleccionar y comparar scores actuales. Distinguirlos de las capturas guardadas. Comprobar cambios remotos al volver a la app. Alcance en app, historial, sincronización, Worker de capturas, estilos y pruebas. Sin modificar el modelo, las fuentes ni los permisos.

Caso verificado en la publicación de referencia con el jugador 1184772 en LaLiga, ligas y conjunto con torneos. La portada y el modelo actual coinciden. El selector y las etiquetas del evolutivo usaban la última captura guardada. Se separan catálogo actual, registros y marcadores, y se comprueban versiones por competición en la vuelta al dispositivo.

Pruebas de cruce del umbral 0,9, valor cero y ausente, dos dispositivos, selección de ligas, consulta privada y conservación del histórico. Suite Node, ESLint, documentación y Worker integrado con 17 competiciones. Sin acceso a las capturas personales de los navegadores. Pendiente de integración por PR y publicación privada.
