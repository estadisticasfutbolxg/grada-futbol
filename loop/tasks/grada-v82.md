# GRADA v82 · Fechas de nacimiento y onces por edad

- Estado: `review`
- Responsable: Codex
- Revisor: mantenedor del repositorio
- Rama: codex/grada-sub
- Base: a1cf6be52f25b634880b0be455f06a35ac997696

La categoría exige una edad cumplida inferior al límite el día de consulta en Madrid. El selector conserva el modelo general, filtra los candidatos domésticos y evita comparar el once juvenil con el histórico absoluto. Una plaza sin candidato queda vacante.

Para preparar la compilación privada, ejecutar `python scripts/import_birthdays.py` con las capturas FotMob presentes y después `python scripts/build_worker.py`. Las fechas se verifican por ID de jugador y club o, en las fichas individuales, por ID y nombre exacto. Los archivos de caché y el índice generado quedan fuera de Git. Las altas sin fecha requieren volver a generar el índice.

Validar con las pruebas de JavaScript y Python, ESLint, Ruff y Chromium. Revisar tras el PR de v81.
