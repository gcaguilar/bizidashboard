import type { Locale } from '@/lib/i18n/locales';

export type DashboardRedistributionCopy = {
  title: string;
  subtitle: (days: number | string) => string;
  loading: string;
  updating: string;
  loadError: string;
  loginToDownload: (fallback: string) => string;
  loginTitle: string;
  downloadCsv: string;
  filters: {
    districtLabel: string;
    allDistricts: string;
    districtAria: string;
    daysLabel: string;
    daysAria: string;
    daysOption: (days: number | string, needsAccount: boolean) => string;
    requiresAccount: string;
  };
  tabs: {
    stations: (count: number | string) => string;
    transfers: (count: number | string) => string;
    kpis: string;
    methodology: string;
    listLabel: string;
  };
  estimates: {
    badge: string;
    title: string;
    body: string;
    compactBody: string;
    points: readonly string[];
    compactTitle: string;
  };
  risk: {
    classificationReasons: string;
    actionReasons: string;
    prediction: string;
    riskEmpty1h: string;
    riskFull1h: string;
    riskEmpty3h: string;
    riskFull3h: string;
    selfCorrection: string;
    recovery: string;
    confidence: string;
    network: string;
    nearbyStations: string;
    urgencyAdjustment: string;
    minutes: string;
    noRecovery: string;
  };
  empty: {
    transfers: string;
    table: string;
  };
  methodology: {
    title: string;
    intro: string;
    sections: readonly { title: string; body: string }[];
    limitationsTitle: string;
    limitations: readonly string[];
    permissionsTitle: string;
    permissions: readonly string[];
  };
};

const ES: DashboardRedistributionCopy = {
  title: 'Redistribución',
  subtitle: (days) => `Diagnóstico operativo de estaciones · ventana ${days} días ·`,
  loading: 'Cargando…',
  updating: 'Actualizando…',
  loadError: 'No se pudo actualizar el informe. Mostramos la última versión disponible.',
  loginToDownload: (fallback) => fallback,
  loginTitle: 'Las exportaciones y las ventanas largas requieren una cuenta',
  downloadCsv: 'Descargar CSV',
  filters: {
    districtLabel: 'Barrio',
    allDistricts: 'Todos los barrios',
    districtAria: 'Filtrar redistribución por barrio',
    daysLabel: 'Ventana',
    daysAria: 'Cambiar ventana temporal del informe',
    daysOption: (days, needsAccount) =>
      `Últimos ${days} días${needsAccount ? ' · requiere cuenta' : ''}`,
    requiresAccount: 'requiere cuenta',
  },
  tabs: {
    stations: (count) => `Estaciones (${count})`,
    transfers: (count) => `Transferencias (${count})`,
    kpis: 'KPIs e impacto',
    methodology: 'Metodología',
    listLabel: 'Secciones del informe de redistribución',
  },
  estimates: {
    badge: 'Estimaciones',
    title: 'Estimaciones para priorizar, no órdenes de servicio',
    body: 'Riesgo a 1 h y 3 h, urgencia, confianza, impacto esperado y transferencias sugeridas son estimaciones estadísticas del modelo. Los usos perdidos o recuperados son proxies, no recuentos oficiales de viajes ni ingresos. Úsalos para revisar y priorizar; no sustituyen una decisión operativa.',
    compactBody:
      'Riesgo, urgencia, confianza, impacto y transferencias son estimaciones para revisión humana, no órdenes de servicio ni recuentos oficiales.',
    compactTitle: 'Lectura estimada',
    points: [
      'Riesgo y confianza: probabilidad estimada con el estado actual y el patrón histórico; no es una certeza.',
      'Transferencias: propuestas con impacto esperado, no una orden de servicio ni un recuento de viajes.',
      'Ventanas: 7, 15, 30 y 60 días cambian el histórico analizado; las ventanas largas requieren cuenta.',
      'Permisos: la descarga CSV de la API y las ventanas de más de 30 días requieren sesión; la exportación local de la tabla queda disponible para revisar.',
    ],
  },
  risk: {
    classificationReasons: 'Razones de clasificación',
    actionReasons: 'Razones de acción',
    prediction: 'Predicción estimada',
    riskEmpty1h: 'Riesgo vacío 1h',
    riskFull1h: 'Riesgo lleno 1h',
    riskEmpty3h: 'Riesgo vacío 3h',
    riskFull3h: 'Riesgo lleno 3h',
    selfCorrection: 'Autocorrección',
    recovery: 'Recuperación',
    confidence: 'Confianza del modelo',
    network: 'Red cercana',
    nearbyStations: 'estaciones en radio 500m',
    urgencyAdjustment: 'Ajuste urgencia',
    minutes: 'min',
    noRecovery: 'sin recuperación estimada',
  },
  empty: {
    transfers:
      'No hay transferencias sugeridas en este momento. Las estaciones están dentro de banda o se autocorrigen.',
    table:
      'No hay estaciones que mostrar con los filtros actuales. Limpia filtros o cambia clasificación y urgencia.',
  },
  methodology: {
    title: 'Cómo se calcula el diagnóstico de redistribución',
    intro:
      'El informe compara la disponibilidad observada con bandas objetivo por tipo de estación y franja horaria. Todo el diagnóstico es una ayuda a la revisión: las recomendaciones son estimaciones, no órdenes de servicio.',
    sections: [
      {
        title: '1. Diagnóstico estructural (clasificación A-F)',
        body: 'Cada estación se clasifica según su comportamiento histórico en la ventana elegida. La clasificación usa ocupación media, porcentaje de tiempo vacía o llena, rotación relativa e inmovilidad. Clases: A Sobrestock, B Déficit, C Saturación puntual, D Vaciado puntual, E Equilibrada y F Revisar dato.',
      },
      {
        title: '2. Tipología inferida y banda objetivo',
        body: 'El tipo de estación (residencial, oficinas, intermodal, turística, ocio o mixta) se infiere de los patrones horarios históricos. Define la banda objetivo: el rango de ocupación aceptable para cada tipo y franja horaria.',
      },
      {
        title: '3. Predicción de riesgo a 1h y 3h (estimación)',
        body: 'Se estima la probabilidad de vaciado o llenado en las próximas 1 y 3 horas mezclando el estado actual con el patrón histórico esperado. La influencia del estado actual decrece con el horizonte y la confianza resume la muestra disponible. Es una probabilidad estimada, no una certeza.',
      },
      {
        title: '4. Red cercana y elasticidad',
        body: 'Antes de urgir una intervención, el sistema evalúa si las estaciones cercanas (radio 500 m) pueden absorber la demanda. Si existen alternativas robustas, la urgencia se reduce hasta un 50%.',
      },
      {
        title: '5. Origen-destino y transferencias sugeridas (estimación)',
        body: 'El algoritmo de matching empareja donantes (exceso) con receptoras (déficit) considerando distancia, urgencia relativa y zona. Cada transferencia incluye número de bicis, ventana horaria sugerida, impacto esperado y coste logístico normalizado. Son propuestas para revisar, no órdenes de servicio.',
      },
      {
        title: '6. Ventanas de análisis y permisos',
        body: 'Puedes analizar ventanas de 7, 15, 30 y 60 días. La API pública permite hasta 30 días sin cuenta; las ventanas de más de 30 días y la descarga CSV de la API requieren sesión. La tabla permite copiar y exportar localmente lo filtrado para revisión.',
      },
    ],
    limitationsTitle: 'Limitaciones',
    limitations: [
      'No hay datos de viajes individuales ni ID de bicicleta.',
      'El clima, los eventos y las obras no se modelan explícitamente (solo a través del patrón histórico).',
      'Las predicciones, urgencias, impactos y transferencias son estimaciones estadísticas, no certezas ni recuentos oficiales.',
      'Los umbrales son configurables y deben calibrarse tras observar resultados reales.',
    ],
    permissionsTitle: 'Exportaciones y permisos',
    permissions: [
      'Descarga CSV de la API: requiere sesión iniciada y conserva el barrio y la ventana activos.',
      'Ventanas de 31 a 90 días: requieren cuenta; la interfaz deshabilita 60 días sin sesión.',
      'Copiar y exportar CSV desde la tabla: usa los datos ya cargados y respeta los filtros de la tabla.',
      'La sesión no cambia los cálculos ni oculta los datos de la tabla.',
    ],
  },
};

const EN: DashboardRedistributionCopy = {
  title: 'Rebalancing',
  subtitle: (days) => `Operational station diagnosis · ${days}-day window ·`,
  loading: 'Loading…',
  updating: 'Refreshing…',
  loadError: 'Could not refresh the report. Showing the latest available version.',
  loginToDownload: (fallback) => fallback,
  loginTitle: 'Exports and long windows require an account',
  downloadCsv: 'Download CSV',
  filters: {
    districtLabel: 'District',
    allDistricts: 'All districts',
    districtAria: 'Filter rebalancing by district',
    daysLabel: 'Window',
    daysAria: 'Change report time window',
    daysOption: (days, needsAccount) =>
      `Last ${days} days${needsAccount ? ' · account required' : ''}`,
    requiresAccount: 'account required',
  },
  tabs: {
    stations: (count) => `Stations (${count})`,
    transfers: (count) => `Transfers (${count})`,
    kpis: 'KPIs and impact',
    methodology: 'Methodology',
    listLabel: 'Rebalancing report sections',
  },
  estimates: {
    badge: 'Estimates',
    title: 'Estimates to prioritise, not work orders',
    body: '1h and 3h risk, urgency, confidence, expected impact and suggested transfers are statistical estimates from the model. Lost or recovered uses are proxies, not official trip counts or revenue. Use them to review and prioritise; they do not replace an operational decision.',
    compactBody:
      'Risk, urgency, confidence, impact and transfers are estimates for human review, not work orders or official counts.',
    compactTitle: 'Estimated reading',
    points: [
      'Risk and confidence: probability estimated from current status and historical pattern; it is not a certainty.',
      'Transfers: proposals with expected impact, not a work order or trip count.',
      'Windows: 7, 15, 30 and 60 days change the historical sample; long windows require an account.',
      'Permissions: API CSV download and windows over 30 days require a session; local table export remains available for review.',
    ],
  },
  risk: {
    classificationReasons: 'Classification reasons',
    actionReasons: 'Action reasons',
    prediction: 'Estimated prediction',
    riskEmpty1h: 'Empty risk 1h',
    riskFull1h: 'Full risk 1h',
    riskEmpty3h: 'Empty risk 3h',
    riskFull3h: 'Full risk 3h',
    selfCorrection: 'Self-correction',
    recovery: 'Recovery',
    confidence: 'Model confidence',
    network: 'Nearby network',
    nearbyStations: 'stations within 500m',
    urgencyAdjustment: 'Urgency adjustment',
    minutes: 'min',
    noRecovery: 'no estimated recovery',
  },
  empty: {
    transfers:
      'No suggested transfers right now. Stations are within band or self-correcting.',
    table:
      'No stations match the current filters. Clear filters or change classification and urgency.',
  },
  methodology: {
    title: 'How the rebalancing diagnosis is calculated',
    intro:
      'The report compares observed availability with target bands by station type and time band. The whole diagnosis supports review: recommendations are estimates, not work orders.',
    sections: [
      {
        title: '1. Structural diagnosis (A-F classification)',
        body: 'Each station is classified by its historical behaviour in the selected window, using average occupancy, share of time empty or full, relative rotation and immobility. Classes: A Overstock, B Deficit, C Peak saturation, D Peak emptying, E Balanced and F Review data.',
      },
      {
        title: '2. Inferred typology and target band',
        body: 'Station type (residential, offices, intermodal, tourist, leisure or mixed) is inferred from historical hourly patterns. It defines the target band: the acceptable occupancy range for each type and time band.',
      },
      {
        title: '3. 1h and 3h risk prediction (estimate)',
        body: 'The probability of emptying or filling in the next 1 and 3 hours is estimated by blending current status with the expected historical pattern. Current status influence decreases with the horizon, and confidence summarises the available sample. It is an estimated probability, not a certainty.',
      },
      {
        title: '4. Nearby network and elasticity',
        body: 'Before raising urgency, the system checks whether nearby stations (500m radius) can absorb demand. If robust alternatives exist, urgency is reduced by up to 50%.',
      },
      {
        title: '5. Origin-destination and suggested transfers (estimate)',
        body: 'The matching algorithm pairs donors (surplus) with recipients (deficit) considering distance, relative urgency and area. Each transfer includes bikes, suggested time window, expected impact and normalised logistics cost. They are proposals for review, not work orders.',
      },
      {
        title: '6. Analysis windows and permissions',
        body: 'You can analyse 7, 15, 30 and 60-day windows. The public API allows up to 30 days without an account; windows over 30 days and API CSV download require a session. The table can copy and export the filtered rows locally for review.',
      },
    ],
    limitationsTitle: 'Limitations',
    limitations: [
      'There is no individual trip data or bike ID.',
      'Weather, events and roadworks are not explicitly modelled (only through historical patterns).',
      'Predictions, urgency, impacts and transfers are statistical estimates, not certainties or official counts.',
      'Thresholds are configurable and should be calibrated after observing real outcomes.',
    ],
    permissionsTitle: 'Exports and permissions',
    permissions: [
      'API CSV download: requires a signed-in session and keeps the active district and window.',
      'Windows from 31 to 90 days: require an account; the UI disables 60 days without a session.',
      'Copy and export CSV from the table: uses already loaded data and respects table filters.',
      'Signing in does not change calculations or hide table data.',
    ],
  },
};

export function getDashboardRedistributionCopy(locale: Locale): DashboardRedistributionCopy {
  return locale === 'en' ? EN : ES;
}
