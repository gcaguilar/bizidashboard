import { createFileRoute, redirect } from '@tanstack/react-router';
import { appRoutes } from '@/lib/routes';

export const Route = createFileRoute('/que-app-usar-bici-publica')({
  loader: () => { throw redirect({ to: appRoutes.faq(), replace: true, statusCode: 308 }); },
});
