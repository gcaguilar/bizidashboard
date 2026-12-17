'use client';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { useInstanceConfig } from '@/lib/instance-context';

type CitySwitcherProps = {
  className?: string;
  compact?: boolean;
};

export function CitySwitcher({ className, compact = false }: CitySwitcherProps) {
  const instance = useInstanceConfig();

  return (
    <section aria-label="Ciudad activa en esta instalación" className={className}>
      <Card variant="stat" className="rounded-2xl bg-[var(--secondary)] px-3 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              Ciudad
            </p>
            {!compact ? (
              <p className="text-xs text-[var(--muted)]">
                Esta instalación está operativa para {instance.cityName} y refleja aquí la ciudad disponible.
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              aria-label={`${instance.cityName} activa en esta instalación`}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--primary)] bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-white"
            >
              <span>{instance.cityName}</span>
              <Badge variant="muted" className="rounded-full border-transparent bg-white/18 px-2 py-0.5 text-[10px] font-bold tracking-[0.12em] text-white">
                Activa
              </Badge>
            </div>
          </div>
        </div>
        {!compact ? (
          <p className="mt-2 text-[11px] text-[var(--muted)]">
            {instance.systemName} · {instance.brandName}
          </p>
        ) : null}
      </Card>
    </section>
  );
}
