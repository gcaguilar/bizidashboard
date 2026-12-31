export const DEFAULT_QA_STATIONS_CSV_URL = 'https://datosbizi.com/api/stations?format=csv';

export type QaCsvStation = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  capacity: number;
  bikesAvailable: number;
  anchorsFree: number;
  recordedAt: Date;
};

const REQUIRED_HEADERS = [
  'stationId',
  'stationName',
  'lat',
  'lon',
  'capacity',
  'bikesAvailable',
  'anchorsFree',
  'recordedAt',
] as const;

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field);
      field = '';
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }

  if (quoted) {
    throw new Error('CSV de estaciones inválido: comilla sin cerrar.');
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }
  return rows;
}

function parseInteger(value: string, field: string, rowNumber: number): number {
  const normalized = value.trim();
  if (!/^-?\d+$/.test(normalized)) {
    throw new Error(`Fila ${rowNumber}: ${field} debe ser un entero.`);
  }
  return Number(normalized);
}

function parseNumber(value: string, field: string, rowNumber: number): number {
  const parsed = Number(value.trim());
  if (!Number.isFinite(parsed)) {
    throw new Error(`Fila ${rowNumber}: ${field} debe ser numérico.`);
  }
  return parsed;
}

export function parseQaStationsCsv(text: string): QaCsvStation[] {
  const rows = parseCsvRows(text);
  if (rows.length < 2) {
    throw new Error('CSV de estaciones vacío o sin filas de datos.');
  }

  const headers = rows[0].map((header, index) =>
    (index === 0 ? header.replace(/^\uFEFF/, '') : header).trim()
  );
  const columnIndexes = new Map<string, number>();
  for (const required of REQUIRED_HEADERS) {
    const index = headers.indexOf(required);
    if (index === -1) {
      throw new Error(`CSV de estaciones sin la columna requerida: ${required}.`);
    }
    columnIndexes.set(required, index);
  }

  const stations: QaCsvStation[] = [];
  const seenIds = new Set<string>();
  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex];
    const rowNumber = rowIndex + 1;
    if (row.length !== headers.length) {
      throw new Error(`Fila ${rowNumber}: se esperaban ${headers.length} columnas y hay ${row.length}.`);
    }
    const value = (column: (typeof REQUIRED_HEADERS)[number]): string =>
      row[columnIndexes.get(column) ?? -1] ?? '';

    const id = value('stationId').trim();
    const name = value('stationName').trim();
    if (!id) throw new Error(`Fila ${rowNumber}: stationId vacío.`);
    if (!name) throw new Error(`Fila ${rowNumber}: stationName vacío.`);
    if (seenIds.has(id)) {
      throw new Error(`Fila ${rowNumber}: stationId duplicado (${id}).`);
    }

    const lat = parseNumber(value('lat'), 'lat', rowNumber);
    const lon = parseNumber(value('lon'), 'lon', rowNumber);
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      throw new Error(`Fila ${rowNumber}: coordenadas fuera de rango.`);
    }

    const capacity = parseInteger(value('capacity'), 'capacity', rowNumber);
    const bikesAvailable = parseInteger(
      value('bikesAvailable'),
      'bikesAvailable',
      rowNumber
    );
    const anchorsFree = parseInteger(value('anchorsFree'), 'anchorsFree', rowNumber);
    if (capacity <= 0) {
      throw new Error(`Fila ${rowNumber}: capacity debe ser positiva.`);
    }
    if (bikesAvailable < 0 || bikesAvailable > capacity) {
      throw new Error(`Fila ${rowNumber}: bikesAvailable fuera de capacidad.`);
    }
    if (anchorsFree < 0 || anchorsFree > capacity) {
      throw new Error(`Fila ${rowNumber}: anchorsFree fuera de capacidad.`);
    }

    const recordedAt = new Date(value('recordedAt'));
    if (Number.isNaN(recordedAt.getTime())) {
      throw new Error(`Fila ${rowNumber}: recordedAt inválido.`);
    }

    seenIds.add(id);
    stations.push({ id, name, lat, lon, capacity, bikesAvailable, anchorsFree, recordedAt });
  }

  return stations;
}

export function qaStationsCsvUrl(): string {
  return process.env.QA_STATIONS_CSV_URL?.trim() || DEFAULT_QA_STATIONS_CSV_URL;
}

export async function fetchQaStationsCsv(
  url = qaStationsCsvUrl(),
  fetchImpl: typeof fetch = fetch
): Promise<{ url: string; stations: QaCsvStation[] }> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetchImpl(url, {
        headers: { Accept: 'text/csv' },
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} al descargar ${url}`);
      }
      const text = await response.text();
      return { url, stations: parseQaStationsCsv(text) };
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw new Error(
    `No se pudo descargar el CSV de estaciones de ${url}: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`
  );
}
