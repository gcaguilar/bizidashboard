/**
 * Recuperacion de slots vencidos dentro de la ventana de catch-up.
 *
 * La funcion de barrido es pura respecto al reloj y al estado inyectado para
 * que los tests no dependan del proceso ni de SQLite. El ejecutor real marca
 * cada slot como `sent`, `skipped` o `error`; un fallo aislado no impide que
 * los demas slots del mismo barrido se procesen.
 */

import type { SocialConfig } from '@/lib/social/config';
import { getSlotDateKey } from '@/lib/social/data';
import type { StateStore } from '@/lib/social/state';
import { SOCIAL_SLOTS, type SocialSlot } from '@/lib/social/types';

import { shouldRunCatchup } from './shared';

export type SocialCatchupResult = {
  slot: SocialSlot;
  dateKey: string;
  status: 'ran' | 'skipped' | 'failed';
};

export async function runDueCatchupSlots(input: {
  now: Date;
  config: Pick<SocialConfig, 'timezone' | 'catchupMinutes'>;
  state: Pick<StateStore, 'getBySlot'>;
  execute: (slot: SocialSlot, dateKey: string) => Promise<void>;
  slots?: readonly SocialSlot[];
}): Promise<SocialCatchupResult[]> {
  const results: SocialCatchupResult[] = [];

  for (const slot of input.slots ?? SOCIAL_SLOTS) {
    const dateKey = getSlotDateKey(slot, input.now, input.config.timezone);

    try {
      const record = await input.state.getBySlot(dateKey, slot);
      if (
        !shouldRunCatchup({
          slot,
          now: input.now,
          catchupMinutes: input.config.catchupMinutes,
          timezone: input.config.timezone,
          record,
        })
      ) {
        results.push({ slot, dateKey, status: 'skipped' });
        continue;
      }

      try {
        await input.execute(slot, dateKey);
        results.push({ slot, dateKey, status: 'ran' });
      } catch {
        results.push({ slot, dateKey, status: 'failed' });
      }
    } catch {
      results.push({ slot, dateKey, status: 'failed' });
    }
  }

  return results;
}

export type SocialCatchupSweep = {
  stop: () => void;
};

/**
 * Ejecuta `run` cada `intervalMs` sin solapar barridos. Un fallo del barrido se
 * delega en `onError` y no detiene el intervalo; `stop` lo cancela.
 */
export function startCatchupSweep(input: {
  intervalMs: number;
  run: () => Promise<void>;
  onError?: (error: unknown) => void;
}): SocialCatchupSweep {
  let inFlight = false;
  let stopped = false;

  const trigger = () => {
    if (stopped || inFlight) {
      return;
    }

    inFlight = true;
    void Promise.resolve()
      .then(input.run)
      .catch((error) => input.onError?.(error))
      .finally(() => {
        inFlight = false;
      });
  };

  const timer = setInterval(trigger, Math.max(1, input.intervalMs));

  return {
    stop() {
      if (stopped) {
        return;
      }
      stopped = true;
      clearInterval(timer);
    },
  };
}
