# Archivo
/archivo?fecha=YYYY-MM-DD reutiliza PressHistory y getPressYear. Días UTC cerrados, comparación ±56 días, mismo día semanal con exclusiones del calendario existente. El selector solicita la agenda contextual completa al abrirse. Las coincidencias de la fecha y las exclusiones se necesitan desde la primera consulta. El primer día y una fecha dentro del intervalo se seleccionan por separado. La ficha de Eventos amplía el periodo si existe.

/estadisticas/rankings conserva los umbrales de 30 días y dos incidencias. La consulta mensual enlaza también al informe existente. /informes/especiales conserva los periodos especiales y olas de calor. No se combinan porcentajes de días-estación con horas sin bicicletas.

Las fechas antiguas se resuelven desde Prensa. Los fragmentos se leen en cliente, con enlaces normales para el acceso sin scripts. No se añaden fechas al sitemap.

En /estadisticas/rankings?mes=2026-11&scope=districts&metric=empty se pueden elegir meses cerrados, estaciones o barrios y los indicadores available, empty, full y activity. Se reutilizan las consultas del informe y buildDistrictSummaries, con caché de una hora por ciudad y mes. El CSV mantiene las cuatro medidas. El enlace anual conserva la fecha de referencia.
