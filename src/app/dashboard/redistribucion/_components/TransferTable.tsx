'use client';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { TransferRecommendation } from '@/types/rebalancing';
import { useT } from '@/lib/i18n/use-locale';
import { getDashboardRedistributionCopy } from './dashboard-redistribution-copy';

type Props = { transfers: TransferRecommendation[] };

export function TransferTable({ transfers }: Props) {
  const { locale } = useT();
  const copy = getDashboardRedistributionCopy(locale);

  if (transfers.length === 0) {
    return (
      <Card className="p-8 text-center text-sm text-[var(--muted)]">
        {copy.empty.transfers}
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {transfers.map((t, i) => (
        <Card
          key={i}
          className="p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            {/* Transfer arrow */}
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span className="text-[var(--warning)]">{t.originStationName}</span>
              <span className="text-[var(--muted)]">→</span>
              <span className="text-[var(--primary)]">{t.destinationStationName}</span>
            </div>

            {/* Bikes to move */}
            <Badge className="rounded-full bg-[var(--primary)] px-3 py-1 text-sm font-bold normal-case tracking-normal text-white">
              {t.bikesToMove} bicis
            </Badge>
          </div>

          {/* Time window */}
          <p className="mt-2 text-xs text-[var(--muted)]">
            Ventana horaria: <strong>{t.timeWindow.start}–{t.timeWindow.end}</strong> ·{' '}
            Confianza: {Math.round(t.confidence * 100)}%
          </p>

          {/* Impact */}
          <div className="mt-3 flex flex-wrap gap-4 text-xs">
            <div>
              <span className="text-[var(--muted)]">Vaciados evitados </span>
              <strong className="text-[var(--success)]">
                {t.expectedImpact.emptiesAvoided.toFixed(1)}h
              </strong>
            </div>
            <div>
              <span className="text-[var(--muted)]">Llenos evitados </span>
              <strong className="text-[var(--success)]">
                {t.expectedImpact.fullsAvoided.toFixed(1)}h
              </strong>
            </div>
            <div>
              <span className="text-[var(--muted)]">Usos recuperados </span>
              <strong className="text-[var(--primary)]">
                ~{t.expectedImpact.usesRecovered.toFixed(0)}
              </strong>
            </div>
            <div>
              <span className="text-[var(--muted)]">Score logístico </span>
              <strong>{Math.round(t.expectedImpact.costScore * 100)}%</strong>
            </div>
          </div>

          {/* Reasons */}
          <Accordion className="mt-3">
            <AccordionItem value={`transfer-reasons-${i}`}>
              <AccordionTrigger className="px-0 py-0 text-xs text-[var(--primary)]">
                Por qué se recomienda esta transferencia
              </AccordionTrigger>
              <AccordionContent className="mt-2 border-t-0 px-0 py-0">
                <ul className="space-y-1 text-xs text-[var(--muted)]">
                  {t.reasons.map((r, j) => (
                    <li key={j} className="flex gap-1">
                      <span className="shrink-0 text-[var(--primary)]">›</span>
                      {r}
                    </li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </Card>
      ))}
    </div>
  );
}
