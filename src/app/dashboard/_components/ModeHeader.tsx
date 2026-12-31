'use client';

import { Button } from '@/components/ui/button';
import type { DashboardViewMode } from '@/lib/dashboard-modes';
import { useT } from '@/lib/i18n/use-locale';
import { getDashboardCopy } from './dashboard-copy';

type ModeHeaderProps = {
  activeMode: DashboardViewMode;
  onChangeMode: (mode: DashboardViewMode) => void;
};

const MODE_IDS: DashboardViewMode[] = ['overview', 'operations', 'research', 'data'];

export function ModeHeader({ activeMode, onChangeMode }: ModeHeaderProps) {
  const { locale } = useT();
  const copy = getDashboardCopy(locale).modes;

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--card)]/90 px-2 py-2 shadow-[var(--shadow-soft)]">
      <div className="flex items-center gap-2">
        <p className="hidden shrink-0 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)] md:block">
          {copy.label}
        </p>
        <div
          className="grid min-w-0 flex-1 grid-cols-4 gap-1"
          role="tablist"
          aria-label={copy.tablist}
        >
          {MODE_IDS.map((modeId) => {
            const mode = copy.options[modeId];
            const isActive = activeMode === modeId;
            return (
              <Button
                key={modeId}
                type="button"
                variant={isActive ? 'default' : 'outline'}
                size="sm"
                role="tab"
                aria-selected={isActive}
                title={mode.description}
                onClick={() => onChangeMode(modeId)}
                className={`min-h-10 justify-center rounded-lg px-2 py-1.5 text-xs ${
                  isActive
                    ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]'
                    : 'text-[var(--foreground)] hover:border-[var(--primary)]/35'
                }`}
              >
                <span className="truncate">{mode.label}</span>
              </Button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
