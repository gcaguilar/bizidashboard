# Rediseño de interiores

Referencia local: `fc39ac73`. La versión desplegada puede diferir. Conservar la portada, las URL, las fórmulas, los identificadores internos y los datos de cada instancia. No desplegar.

| Entrega | Alcance | Comprobación funcional |
|---|---|---|
| 1 · P0 | Inventario, capturas, componentes compartidos, navegación y estadísticas | Teclado, sección activa, enlaces sin ambigüedad, fechas de observación |
| 2 · P1 | Directorio y ficha de estación | Filtrar, guardar, volver, distinguir número e ID, alternativas y previsión |
| 3 · P1 | Barrios y destinos | Comparar periodos equivalentes, localizar estación, llegar o salir |
| 4 · P1 | Descubrimientos y acontecimientos | Diversidad, cobertura y periodos, cronología, eventos futuros |
| 5 · P1 | Informes y prensa | Mes cerrado o provisional, anclas, citas, exportaciones |
| 6 · P2 | Comparador, horarios, evolución, mapa, planificación y redistribución | Preselección, fechas compartidas, privacidad, conservación de controles |
| 7 · P2/P3 | API, metodología, contenido secundario y errores | Ejemplos, definiciones enlazables, navegación y contenido legal intacto |

## Integración

Partir del inventario y los componentes comunes. Separar agentes por propietario de archivos. Comprobar dashboard y comparador en navegador antes de editarlos. Probar cada entrega por separado y registrar las limitaciones sin confundir datos de QA con observaciones reales.

En cada entrega revisar español e inglés, claro y oscuro, teclado, enlaces, canonical, HTML inicial, estados vacío/parcial/error, consultas y carga diferida. Capturar antes y después a 360×800, 390×844, 768×1024, 1440×900 y 1920×1080. Contrastar rendimiento con el mismo entorno. Verificar tipos, lint, pruebas, compilación y navegador.
