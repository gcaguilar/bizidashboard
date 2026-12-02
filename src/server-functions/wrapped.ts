import { createServerFn } from '@tanstack/react-start';
import { logger } from '@/lib/logger';
import { buildSampleWrappedPayload } from '@/lib/wrapped/sample';
import {
  buildUnavailableWrappedPayload,
  getWrappedPayload,
} from '@/lib/wrapped/source.server';
import type { WrappedPayload } from '@/lib/wrapped/types';

/**
 * Carga la experiencia completa. Degrada a un payload vacío antes que
 * fabricar cifras: la narrativa se adapta a lo que realmente hay disponible.
 */
export const getWrappedPageData = createServerFn({ method: 'GET' }).handler(
  async (): Promise<WrappedPayload> => {
    if (process.env.WRAPPED_SAMPLE_DATA === 'true') {
      return buildSampleWrappedPayload();
    }

    try {
      return await getWrappedPayload();
    } catch (error) {
      logger.warn('wrapped.payload_unavailable', {
        error: error instanceof Error ? error.message : String(error),
      });
      return buildUnavailableWrappedPayload();
    }
  }
);
