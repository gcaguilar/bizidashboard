import { PageShell } from '@/components/layout/page-shell';
import { InteriorHeader } from '@/components/layout/interior';
import { PressHistory } from './PressHistory';
import { getInstanceConfig } from '@/lib/instance-config';
import { appRoutes } from '@/lib/routes';
import { buildSeoHead } from '@/lib/seo-head';
import { pressAction } from '@/lib/press-events';

const titles = {
  archive: 'Archivo histórico',
  rankings: 'Rankings',
  special: 'Informes especiales',
};
type Mode = keyof typeof titles;
export function archiveHead(mode: Mode, filtered: boolean) {
  const { cityName, systemName, brandName } = getInstanceConfig();
  return buildSeoHead({
    title:
      titles[mode] + ' de ' + systemName + ' ' + cityName + ' | ' + brandName,
    description:
      mode === 'archive'
        ? 'Consulta el servicio de bicicleta pública de ' +
          cityName +
          ' en una fecha y compara incidencias con días similares.'
        : titles[mode] + ' de la red de ' + cityName,
    path: appRoutes[mode](),
    robots: filtered ? 'noindex, follow' : undefined,
  });
}
export function archiveSearch(search: Record<string, unknown>) {
  const d = search.fecha;
  return {
    fecha:
      typeof d === 'string' &&
      /^\d{4}-\d\d-\d\d$/.test(d) &&
      d >= '1900-01-01' &&
      d <= new Date().toISOString().slice(0, 10) &&
      Number.isFinite(Date.parse(d)) &&
      new Date(d).toISOString().startsWith(d)
        ? d
        : undefined,
  };
}
export function ArchiveView({
  mode,
  fecha,
  loadedAt,
  onChange,
  children,
  monthly,
}: {
  children?: React.ReactNode;
  monthly?: boolean;
  mode: Mode;
  fecha?: string;
  loadedAt: string;
  onChange: (date: string) => void;
}) {
  const { cityName } = getInstanceConfig();
  return (
    <PageShell>
      <InteriorHeader
        title={
          mode === 'archive'
            ? '¿Qué ocurrió en ' + cityName + '?'
            : titles[mode]
        }
        description={
          mode === 'archive'
            ? 'Consulta cómo funcionó la red en una fecha y compárala con otros días similares.'
            : 'Consulta los resultados del año seleccionado.'
        }
        breadcrumbs={[
          { label: 'Inicio', href: '/' },
          { label: 'Analizar' },
          { label: titles[mode] },
        ]}
        actions={
          <>
            <a className="ui-inline-action" href={appRoutes.events()}>
              Acontecimientos
            </a>
            {Object.entries(titles)
              .filter(([key]) => key !== mode)
              .map(([key, title]) => (
                <a
                  className="ui-inline-action"
                  key={key}
                  href={
                    appRoutes[key as Mode]() + (fecha ? '?fecha=' + fecha : '')
                  }
                >
                  {title}
                </a>
              ))}
          </>
        }
      />
      {children}
      {!monthly && (
        <PressHistory
          mode={mode}
          loadedAt={loadedAt}
          picked={fecha ?? ''}
          setPicked={(date) => {
            pressAction('archive_date_selected');
            onChange(date);
          }}
        />
      )}
      <a className="ui-inline-action" href={appRoutes.methodology()}>
        Metodología y cobertura
      </a>
    </PageShell>
  );
}
