import { createFileRoute, redirect } from '@tanstack/react-router';
import { appRoutes } from '@/lib/routes';

export const Route = createFileRoute('/cuantas-estaciones-tiene-bizi-zaragoza')({
  loader: () => { throw redirect({ to: appRoutes.cuantasEstaciones(), replace: true, statusCode: 308 }); },
});
