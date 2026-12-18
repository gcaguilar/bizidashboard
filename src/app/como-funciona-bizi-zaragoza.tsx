import { createFileRoute, redirect } from '@tanstack/react-router';
import { appRoutes } from '@/lib/routes';

export const Route = createFileRoute('/como-funciona-bizi-zaragoza')({
  loader: () => { throw redirect({ to: appRoutes.comoFuncionaBizi(), replace: true, statusCode: 308 }); },
});
