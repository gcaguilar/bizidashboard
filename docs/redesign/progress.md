# Seguimiento del rediseño

| Entrega | Estado | Pendiente |
|---|---|---|
| 1 | Completada | [Componentes comunes](design-system.md), [navegación](navigation.md) y [estadísticas](stats.md); [auditoría inicial](browser-before.md) y [posterior](browser-after.md) |
| 2 | Completada | [Ficha](station-detail.md): ID 270 → Nº 22. [Directorio](stations-directory.md): filtros, persistencia y comparación validados en Chromium. La calle no figura en la muestra |
| 3 | Completada | [Barrios](districts.md) con mapa y carga compactos; [destinos](destinations.md) con mapa local y enlaces solo a barrios publicados. [Recorridos](journeys.md) comprobados |
| 4 | Completada | [Acontecimientos](events.md) y [descubrimientos](insights.md). La fecha se conserva al abrir evolución desde un evento |
| 5 | Completada | [Informes](reports.md) sin consulta extra y con payload compacto; [prensa](press.md) con SSR ligero y carga diferida |
| 6 | Completada | [Horarios y evolución](time.md), [planificador](planner.md), [redistribución pública](redistribution.md), [comparador](compare.md) y [mapa y diagnóstico](dashboard.md). Corregidos los 500 con parámetros numéricos |
| 7 | Completada | [Metodología](methodology.md), [desarrolladores](developers.md) y [páginas secundarias](secondary.md), incluida la [hidratación de Sobre y Prensa](hydration-about-prensa.md) |

Inventario de código disponible: [rutas](routes.md), [estado inicial](current-state.md) y [contratos de datos](data-contracts.md). Se actualizó el H1 esperado por la prueba de humo para la portada de referencia.

Las evidencias de navegador, los resultados de pruebas y las limitaciones se registran por entrega. No hay despliegue autorizado.

La auditoría de navegación confirmó que la redistribución pública y el diagnóstico avanzado son páginas diferentes. Se usará `/estadisticas/redistribucion` en el menú, manteniendo el acceso al análisis avanzado desde esa página.

El buscador y el menú comparten visibilidad por instancia. 94 pruebas dirigidas de navegación y búsqueda superadas. Primera verificación cruzada: 62 pruebas superadas y una expectativa sobre la etiqueta del archivo de informes corregida posteriormente.

La primera compilación detectó que los enlaces de barrios en eventos importaban dependencias exclusivas del servidor. Se extrajo la función pura de generación de slugs a `src/lib/district-slug.ts`.

Primera suite global: 2.345 pruebas correctas, 9 omitidas y 3 fallidas. Dos límites de tiempo pasaron en ejecución aislada y se corrigió la frase de desarrolladores que disparaba la otra comprobación. Pendiente nueva ejecución global.

Segunda compilación correcta; 212 archivos cliente revisados sin runtime de Prisma. Segunda suite global con 3 trabajadores y límite de 15 s: 2.406 pruebas superadas y 9 omitidas. TypeScript y lint sin errores.

La [auditoría inicial](browser-before.md) abarca 350 capturas. Las imágenes y JSON se conservan localmente fuera de Git en `docs/redesign/before/` y `docs/redesign/after-comparar/`. Comparador: 10 capturas sin desbordamientos ni errores; transferencia adicional de 262.593 bytes. Se corrigieron la [hidratación en Sobre y Prensa](hydration-about-prensa.md) y la redirección de `/barrios` al directorio canónico.

## Cierre de la integración

- Suite global final: 380 archivos y 2.531 pruebas superadas; 9 omitidas.
- TypeScript, lint, `git diff --check` y compilación de producción correctos.
- 209 archivos cliente revisados sin runtime de Prisma.
- Las evidencias de navegador usan PGlite y el seed QA; no constituyen una validación con observaciones de producción.
- Cambios pendientes de commit; no se ha desplegado.
