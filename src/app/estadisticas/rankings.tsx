import { createFileRoute } from '@tanstack/react-router';
import {
  ArchiveView,
  archiveHead,
  archiveSearch,
} from '@/components/ArchiveView';

export const Route = createFileRoute('/estadisticas/rankings')({
  validateSearch: archiveSearch,
  loader: () => new Date().toISOString(),
  head: ({ match }) => archiveHead('rankings', !!match.search.fecha),
  component: Page,
});
function Page() {
  const { fecha } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <ArchiveView
      mode="rankings"
      fecha={fecha}
      loadedAt={Route.useLoaderData()}
      onChange={(date) =>
        void navigate({
          search: (prev) => ({ ...prev, fecha: date || undefined }),
          replace: true,
          resetScroll: false,
        })
      }
    />
  );
}
