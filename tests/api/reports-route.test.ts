import { serverHandlers } from '@tests/helpers/route-handlers';
import { buildMonthlyReportFixture } from '@tests/helpers/monthly-report-fixture';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const {
  buildMonthlyReportMock,
  isClosedReportMonthMock,
  getStoredMonthlyReportPdfMock,
  storeMonthlyReportPdfMock,
  renderMonthlyReportPagePdfMock,
} = vi.hoisted(() => ({
  buildMonthlyReportMock: vi.fn(),
  isClosedReportMonthMock: vi.fn(),
  getStoredMonthlyReportPdfMock: vi.fn(),
  storeMonthlyReportPdfMock: vi.fn(),
  renderMonthlyReportPagePdfMock: vi.fn(),
}));

vi.mock('@/lib/monthly-report', () => ({
  buildMonthlyReport: buildMonthlyReportMock,
  isClosedReportMonth: isClosedReportMonthMock,
}));

vi.mock('@/lib/monthly-report-pdf-store', () => ({
  getStoredMonthlyReportPdf: getStoredMonthlyReportPdfMock,
  storeMonthlyReportPdf: storeMonthlyReportPdfMock,
}));

vi.mock('@/lib/monthly-report-page-pdf', () => ({
  renderMonthlyReportPagePdf: renderMonthlyReportPagePdfMock,
}));

import { Route } from '@/app/api/reports/index';

const handler = serverHandlers(Route).GET!
const STORED_PDF = new Uint8Array(Buffer.from('%PDF-stored'))

import { uncached } from '@/lib/cache/transient';

describe('GET /api/reports', () => {
  beforeEach(() => {
    buildMonthlyReportMock.mockReset();
    buildMonthlyReportMock.mockResolvedValue(buildMonthlyReportFixture());
    isClosedReportMonthMock.mockReset();
    isClosedReportMonthMock.mockReturnValue(true);
    getStoredMonthlyReportPdfMock.mockReset();
    getStoredMonthlyReportPdfMock.mockResolvedValue(STORED_PDF);
    storeMonthlyReportPdfMock.mockReset();
    storeMonthlyReportPdfMock.mockResolvedValue(undefined);
    renderMonthlyReportPagePdfMock.mockReset();
    renderMonthlyReportPagePdfMock.mockResolvedValue(
      new Uint8Array(Buffer.from('%PDF-rendered'))
    );
  });

  it('returns the report payload as json with cache headers', async () => {
    const response = await handler({
      request: new Request('http://localhost/api/reports?month=2026-03'),
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('application/json');
    expect(response.headers.get('cache-control')).toContain('max-age=300');
    expect(payload.monthKey).toBe('2026-03');
    expect(buildMonthlyReportMock).toHaveBeenCalledWith('2026-03', expect.any(String));
  });

  it('exports the whole report as one csv document', async () => {
    const response = await handler({
      request: new Request('http://localhost/api/reports?month=2026-03&format=csv'),
    });
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('csv');
    expect(response.headers.get('Content-Disposition')).toContain('informe-2026-03.csv');
    expect(body).toContain('"Resumen"');
    expect(body).toContain('"Barrios"');
    expect(body).toContain('"Picos anómalos"');
    expect(body).toContain('"Delicias"');
  });

  it('exports a single section when section is given', async () => {
    const response = await handler({
      request: new Request(
        'http://localhost/api/reports?month=2026-03&format=csv&section=barrios'
      ),
    });
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Disposition')).toContain('informe-2026-03-barrios.csv');
    expect(body).toContain('"Barrios"');
    expect(body).toContain('"Delicias"');
    expect(body).not.toContain('"Resumen"');
  });

  it('uses the stored PDF during a concurrent rebuild without caching the response', async () => {
    buildMonthlyReportMock.mockResolvedValueOnce(uncached(buildMonthlyReportFixture()));
    const response = await handler({
      request: new Request('http://localhost/api/reports?month=2026-03&format=pdf'),
    });
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(STORED_PDF);
    expect(renderMonthlyReportPagePdfMock).not.toHaveBeenCalled();
  });

  it('serves the stored pdf when the month is sealed', async () => {
    const response = await handler({
      request: new Request('http://localhost/api/reports?month=2026-03&format=pdf'),
    });
    const bytes = new Uint8Array(await response.arrayBuffer());

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('application/pdf');
    expect(response.headers.get('Content-Disposition')).toContain('informe-2026-03.pdf');
    expect(response.headers.get('X-Report-Pdf')).toBe('page');
    expect(bytes).toEqual(STORED_PDF);
    expect(renderMonthlyReportPagePdfMock).not.toHaveBeenCalled();
  });

  it('renders and stores the pdf when it does not exist yet', async () => {
    getStoredMonthlyReportPdfMock.mockResolvedValue(null);

    const response = await handler({
      request: new Request('http://localhost/api/reports?month=2026-03&format=pdf'),
    });
    const bytes = new Uint8Array(await response.arrayBuffer());

    expect(String.fromCharCode(...bytes.slice(0, 5))).toBe('%PDF-');
    expect(response.headers.get('X-Report-Pdf')).toBe('page');
    expect(renderMonthlyReportPagePdfMock).toHaveBeenCalledWith('2026-03');
    expect(storeMonthlyReportPdfMock).toHaveBeenCalledWith(
      '2026-03',
      expect.any(Uint8Array)
    );
  });

  it('falls back to the table pdf if the page render fails', async () => {
    getStoredMonthlyReportPdfMock.mockResolvedValue(null);
    renderMonthlyReportPagePdfMock.mockRejectedValue(new Error('browser unavailable'));

    const response = await handler({
      request: new Request('http://localhost/api/reports?month=2026-03&format=pdf'),
    });
    const bytes = new Uint8Array(await response.arrayBuffer());

    expect(response.status).toBe(200);
    expect(String.fromCharCode(...bytes.slice(0, 5))).toBe('%PDF-');
    expect(response.headers.get('X-Report-Pdf')).toBe('table');
    expect(storeMonthlyReportPdfMock).not.toHaveBeenCalled();
  });

  it('rejects an invalid month', async () => {
    const response = await handler({
      request: new Request('http://localhost/api/reports?month=2026-13'),
    });
    const payload = await response.json();

    expect(response.status).toBe(400);
    expect(payload.error).toContain('Invalid month');
    expect(buildMonthlyReportMock).not.toHaveBeenCalled();
  });

  it('rejects an unknown section', async () => {
    const response = await handler({
      request: new Request(
        'http://localhost/api/reports?month=2026-03&format=csv&section=no-existe'
      ),
    });
    const payload = await response.json();

    expect(response.status).toBe(400);
    expect(payload.error).toContain('Unknown section');
    expect(buildMonthlyReportMock).not.toHaveBeenCalled();
  });

  it('rejects an unsupported locale without building the report', async () => {
    const response = await handler({
      request: new Request('http://localhost/api/reports?month=2026-03&locale=fr'),
    });
    const payload = await response.json();

    expect(response.status).toBe(400);
    expect(payload.error).toContain('Invalid locale');
    expect(buildMonthlyReportMock).not.toHaveBeenCalled();
  });

  it('exports the JSON payload in English when locale=en', async () => {
    const response = await handler({
      request: new Request('http://localhost/api/reports?month=2026-03&locale=en'),
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get('vary')).toContain('X-Report-Locale');
    expect(payload.summary).toBe('Original summary not translated into English.');
    expect(payload.coverage.label).toBe('incomplete period');
    expect(payload.comparison.periodLabel).toBe('same days of the previous month');
    expect(payload.balance.headline).toBe(
      'Usage grew by 5% compared with February 2026.'
    );
  });

  it('exports CSV titles, headers, labels and filename in English', async () => {
    const response = await handler({
      request: new Request(
        'http://localhost/api/reports?month=2026-03&format=csv&locale=en'
      ),
    });
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Disposition')).toContain('report-2026-03.csv');
    expect(response.headers.get('vary')).toContain('X-Report-Locale');
    expect(body).toContain('"Summary"');
    expect(body).toContain('"metric","value"');
    expect(body).toContain('"Districts"');
    expect(body).toContain('"Most active"');
    expect(body).toContain('"Holiday (Local holiday)"');
    expect(body).not.toContain('"Resumen"');
    expect(body).not.toContain('"Barrios"');
  });

  it('exports a single English section with an English filename', async () => {
    const response = await handler({
      request: new Request(
        'http://localhost/api/reports?month=2026-03&format=csv&locale=en&section=barrios'
      ),
    });
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Disposition')).toContain(
      'report-2026-03-barrios.csv'
    );
    expect(body).toContain('"Districts"');
    expect(body).toContain('"ranking","district"');
    expect(body).not.toContain('"Summary"');
  });

  it('accepts the explicit X-Report-Locale header for direct exports', async () => {
    const response = await handler({
      request: new Request('http://localhost/api/reports?month=2026-03&format=csv', {
        headers: { 'X-Report-Locale': 'en' },
      }),
    });
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Disposition')).toContain('report-2026-03.csv');
    expect(body).toContain('"Summary"');
  });

  it('renders the English page for an English PDF without reading the Spanish stored PDF', async () => {
    const response = await handler({
      request: new Request(
        'http://localhost/api/reports?month=2026-03&format=pdf&locale=en'
      ),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Disposition')).toContain('report-2026-03.pdf');
    expect(getStoredMonthlyReportPdfMock).not.toHaveBeenCalled();
    expect(renderMonthlyReportPagePdfMock).toHaveBeenCalledWith('2026-03', undefined, 'en');
    expect(storeMonthlyReportPdfMock).not.toHaveBeenCalled();
  });

  it('falls back to the localized table PDF in English when page rendering fails', async () => {
    renderMonthlyReportPagePdfMock.mockRejectedValue(new Error('browser unavailable'));

    const response = await handler({
      request: new Request(
        'http://localhost/api/reports?month=2026-04&format=pdf&locale=en'
      ),
    });
    const content = Buffer.from(await response.arrayBuffer()).toString('latin1');

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Disposition')).toContain('report-2026-04.pdf');
    expect(response.headers.get('X-Report-Pdf')).toBe('table');
    expect(content).toContain('Monthly report for');
    expect(content).toContain('Executive summary');
    expect(content).not.toContain('Resumen ejecutivo');
  });
});
