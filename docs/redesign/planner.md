# Planificador `/planificar` — Entrega 6

Fecha: 2026-12-31. Trabajo sobre `main`, sin commits y sin builds globales.
Referencia de contratos: `docs/redesign/data-contracts.md` y
`docs/redesign/design-system.md`.

## Auditoría previa

Estado encontrado en `src/app/planificar.tsx` y `src/lib/trip-planner.ts`:

- Todo el estado era local y solo existía el submit clásico: no había
  intercambio de origen/destino, ni búsqueda/sugerencias, ni `validateSearch`
  para `?destino=slug`.
- La ficha de destino ya generaba `destinationPlannerPath(slug)` con
  `?destino=slug`, pero el planificador lo ignoraba.
- La geocodificación llamaba directamente a Nominatim público (`fetch` sin
  `Accept-Language`, con `countrycodes=es`) y no usaba el catálogo de destinos
  de la ciudad.
- Las estaciones se cargaban solo al enviar; no había sugerencias de estaciones
  mientras se escribía. La disponibilidad no se acompañaba de fecha ni aviso de
  frescura.
- Las alternativas eran texto plano sin enlace a la ficha ni estado visible, y
  el límite por extremo era de dos alternativas.
- El copy estaba fijo en español dentro del componente, aunque los tokens de
  color ya eran compatibles con claro/oscuro. No había instrumentación del
  flujo pese a figurar como pendiente en el mapa de analítica.
- No existían pruebas propias de la ruta ni documentación de la entrega.

## Cambios realizados

Archivos exclusivos del planificador:

- `src/app/planificar.tsx`: ruta con `validateSearch` para `destino`,
  `buildSeoHead` conservando canonical `/planificar` y título/descripción SEO,
  `PlannerClient` con `key` para refrescar la precarga al cambiar de destino.
- `src/app/planificar/_components/planner-model.ts`: lógica pura de catálogo,
  validación de slug, sugerencias, resolución de texto, intercambio y frescura.
- `src/app/planificar/_components/planner-copy.ts`: diccionario propio es/en
  (sin tocar el registro global de mensajes) y formato de distancia a pie.
- `src/app/planificar/_components/planner-geocoding.ts`: geocodificación
  puntual Nominatim y geolocalización con errores tipados.
- `src/app/planificar/_components/PlannerCombobox.tsx`: combobox accesible de
  sugerencias.
- `src/app/planificar/_components/PlannerClient.tsx`: formulario, resultados,
  tarjetas de estación, alternativas y notas.
- `src/lib/trip-planner.ts`: filtro de disponibilidad finita y opción
  `alternativesLimit` (por defecto se conservan las 2 alternativas históricas;
  el planificador pide 3). Ignora coordenadas fuera de rango.

Comportamiento:

1. **Intercambio origen/destino**: botón nativo con `aria-label`, conserva
   textos y puntos ya resueltos; si el origen usaba la ubicación actual, pasa al
   destino como punto conocido y desactiva el modo ubicación.
2. **Búsqueda y sugerencias**: al escribir 2+ caracteres se combinan estaciones
   reales de `/api/stations` y destinos publicados del catálogo localizado de
   la ciudad. El combobox implementa `role="combobox"`, `aria-expanded`,
   `aria-controls`, `aria-activedescendant`, flechas, Inicio/Fin, Enter, Escape
   y Tab. Seleccionar una estación completa el punto y emite `entity_select`
   (sin `navigation_click` ni navegación); no abre la ficha. El texto de ayuda
   explica que elegir una sugerencia no inicia una navegación real.
3. **Destinos del catálogo por ciudad**: `listLocalizedDestinations(locale)`
   queda gateado por `isGrowthCity()` (Zaragoza devuelve los 5 publicados; otras
   ciudades devuelven `[]`). Se ofrecen como sugerencias y como chips de acceso
   rápido, y `?destino=slug` solo se precarga si es el slug canónico exacto de
   un destino publicado de la ciudad. Slugs con mayúsculas, alias, barras o
   desconocidos se ignoran sin romper la página.
4. **Disponibilidad real y alternativas**: los resultados usan los valores
   reales de la última muestra de cada estación, muestran la fecha de registro
   y marcan `stale` si la muestra supera 10 minutos (mismo umbral que destinos),
   sin presentar cifras viejas como «ahora». Si no hay estaciones se muestra
   estado vacío explícito. Las alternativas (hasta 3 por extremo) enlazan a la
   ficha de la estación y muestran distancia, estado y bicis/huecos.
5. **Privacidad y analítica**: nunca se envían direcciones, coordenadas, IDs ni
   nombres de estación a analítica. Las llamadas a `trackEvent` usan solo
   `workflow_*`, `operation_error`, `form_validation_error` y `entity_select`
   con tokens cortos (`plan_form`, `planner`, `geocode`, `stations`,
   `origin`...). La geocodificación Nominatim solo se consulta al enviar (o al
   pedir ubicación), no mientras se escribe.
6. **Conservación**: se mantiene la URL `/planificar`, el canonical y la
   indexabilidad SEO, los tokens de tema claro/oscuro (sin hex nuevos), el
   enlace a Biciradar/estado vía la página, el idioma es/en mediante el
   diccionario exclusivo, la lectura de ciudad/sistema desde la instancia y los
   enlaces rastreados a fichas de estación. Las notas dejan claro que los
   tiempos son estimaciones en línea recta y no una ruta o navegación real.

## Pruebas y comprobaciones

Pruebas propias añadidas:

- `tests/planner-model.test.ts`: validación de slug, aislamiento por ciudad,
  sugerencias con acentos, resolución exacta/ambigua, intercambio, frescura,
  disponibilidad no finita y alternativas.
- `tests/planner-ui.test.tsx`: precarga válida/inválida, combobox de teclado,
  selección sin navegación ni nombre en analítica, intercambio, resultados con
  disponibilidad y alternativas enlazadas, estado `stale`, geocodificación solo
  al enviar sin filtrar direcciones a analítica, fallo de estaciones y copy en
  inglés.

Comandos ejecutados (sin build global):

```bash
bunx vitest run tests/planner-model.test.ts tests/planner-ui.test.tsx tests/trip-planner.test.ts
bunx oxlint src/app/planificar.tsx src/app/planificar/_components src/lib/trip-planner.ts
bunx tsc --noEmit --pretty false
```

Resultado: 25 pruebas superadas (9 + 9 + 7), lint sin salida en los archivos
del planificador y TypeScript sin errores en los archivos tocados. El
`tsc --noEmit` global mantiene errores ajenos en `src/app/estadisticas/horarios.tsx`
y `src/app/estadisticas/evolucion/_components/EvolutionClient.tsx`, fuera del
alcance de esta entrega.

## Limitaciones y siguientes pasos

- La geocodificación sigue yendo directamente al Nominatim público porque el
  proxy `/api/geo/search` exige firma móvil y queda fuera del alcance de solo
  planificador. Conviene moverla a un proxy servidor con `NOMINATIM_BASE_URL` y
  caché/rate limit compartidos en una entrega transversal.
- `/planificar` no está en `TRANSLATED_ROUTE_PATTERNS`; el componente y su
  diccionario ya responden en inglés si reciben locale `en`, pero no se han
  cambiado las rutas traducidas compartidas para no salir del alcance.
- No hay ruta real ni geometría de calles: la distancia sigue siendo Haversine
  con margen de rodeo, tal como se explica en la propia página.
- La disponibilidad depende de la frescura de `/api/stations`; sin esa respuesta
  se degrada a error/estado vacío y nunca a ceros inventados.
