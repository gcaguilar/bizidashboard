# Validación

Bun 1.4.5, Node 22, Prisma generado localmente. Compilación con bun run build, lint con bun run lint y tsc --noEmit correctos. PostgreSQL efímero con las migraciones existentes, Redis local y copia del JSON público sellado de noviembre en MonthlyReportSnapshot. Ninguna escritura en la web pública.

La segunda ejecución completa de Vitest con cuatro workers dio 2536 aprobadas, nueve omitidas y siete fallos en paralelo con la compilación. Se repitieron los siete archivos en serie con --testTimeout=25000 y pasaron sus 44 pruebas. Tras ampliar la regresión del 2 de noviembre y añadir el cambio de hora, se repitieron ocho archivos (52 pruebas aprobadas). No son totales acumulables. El primer pase también detectó conflictos de contrato de caché, hidratación, enlaces y colores, corregidos y cubiertos en la repetición.

## Chromium

Primer viewport de producción antes de la intervención y de la compilación local con informe de noviembre. Formato WebP para limitar el peso. Mediciones puntuales a 800 ms de load, sin extrapolarlas a latencias de producción. La primera visita local de 390 px incluye arranque en frío y reintentos de Redis. En la matriz de tamaños se probó la degradación sin Redis y en la prueba final de descargas se activó Redis. No había catálogo caliente de descubrimientos en local. El coste real dependerá del contenido. Ver audit.md para el método.

| Ancho | Antes | Después | Altura antes → después (px) | load local claro (ms) |
|---:|---|---|---|---:|
|390|[Antes](before-390.webp)|[Después](after-390.webp)|14054 → 5211|9270|
|768|[Antes](before-768.webp)|[Después](after-768.webp)|10070 → 4960|1414|
|1440|[Antes](before-1440.webp)|[Después](after-1440.webp)|9810 → 3125|775|

- HTTP 200 a 360, 390, 768, 1440 y 1920 px, temas claro y oscuro y sin JS. Ancho de documento igual al viewport. Contacto dentro de la primera pantalla (borde inferior a 408 px en 360). Primer Tab enfoca un enlace.
- De 548 controles DOM y 18 botones de copia a 67 y dos. 108 solicitudes frente a 107. Sin JS, 102 solicitudes locales y cifras renderizadas. Las copias y exportaciones del gráfico necesitan JS.
- Verificadas las dos copias con Chromium (fecha y URL presentes), contacto, redirección de fecha con ciudad, #archivo, #rankings, #acontecimientos, #contacto, especiales, noindex de fecha y mes, y filtros de ranking. El salto de #contacto a #descubrimientos fue navegación en el documento sin respuesta de red.
- Seis gráficos, 18 descargas. Se comprobaron ancho de 2000 px de cada PNG, parseo XML de SVG y filas de CSV. ZIP íntegro y descargas PDF, CSV y JSON del informe. Se obtuvo el PDF alternativo del proyecto porque el ejecutable interno de Playwright para el PDF principal no estaba instalado. No se validó el diseño de ese PDF principal.
- Sin histórico local completo ni catálogo real precargado en Redis. No se certifica el orden final de historias en producción ni se cotejaron rankings completos, las fuentes externas de cada evento o el recorrido integral de teclado. No se enviaron datos a sistemas de analítica para validar recepción. La verificación de anomalías se basa en los valores públicos de ambas fichas y en pruebas unitarias, sin acceso a las filas privadas de producción.
