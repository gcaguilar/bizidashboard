import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
import { ReportDistricts } from '@/app/informes/_components/ReportDistricts';
import { ReportProblems } from '@/app/informes/_components/ReportProblems';
import { ReportRedistribution } from '@/app/informes/_components/ReportRedistribution';
import { buildMonthlyReportFixture } from './helpers/monthly-report-fixture';

describe('monthly report availability copy', () => {
  it('separates empty stations (no bikes) from full stations (no anchors)', () => {
    const report = buildMonthlyReportFixture();

    const districts = renderToStaticMarkup(<ReportDistricts report={report} />);
    expect(districts).toContain('estaciones vacías (sin bicis) o llenas (sin huecos)');
    expect(districts).toContain('24% vacías (sin bicis) · 20% llenas (sin huecos)');

    const problems = renderToStaticMarkup(<ReportProblems report={report} />);
    expect(problems).toContain('estaciones vacías (sin bicis) o llenas (sin huecos)');
    expect(problems).toContain('40 h vacía (sin bicis) · 30 h llena (sin huecos)');
    expect(problems).toContain('vacía (sin bicis) 1.5 h · llena (sin huecos) 45 min');

    const redistribution = renderToStaticMarkup(<ReportRedistribution report={report} />);
    expect(redistribution).toContain('7% vacías (sin bicis) y 5% llenas (sin huecos)');
  });
});
