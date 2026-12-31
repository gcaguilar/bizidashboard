import { createServerFn } from '@tanstack/react-start';

/**
 * Briefing compacto de prensa. El servicio se importa dinámicamente para que
 * Prisma y las lecturas de caché no entren en el bundle cliente.
 */
export const getPressBriefing = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { loadPressBriefing } = await import('@/lib/press-briefing.server');
    return loadPressBriefing();
  }
);
