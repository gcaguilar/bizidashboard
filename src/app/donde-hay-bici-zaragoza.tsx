import { createFileRoute, redirect } from '@tanstack/react-router';
import { appRoutes } from '@/lib/routes';

export const Route = createFileRoute('/donde-hay-bici-zaragoza')({
  loader: () => { throw redirect({ to: appRoutes.dondeHayBici(), replace: true, statusCode: 308 }); },
});
