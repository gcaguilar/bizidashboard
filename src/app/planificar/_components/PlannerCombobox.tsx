'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { formatInteger } from '@/lib/format';
import type { Locale } from '@/lib/i18n/locales';
import type { PlannerSuggestion } from './planner-model';
import type { PlannerTranslator } from './planner-copy';

type PlannerComboboxProps = {
  label: string;
  field: 'origin' | 'destination';
  value: string;
  placeholder: string;
  suggestions: PlannerSuggestion[];
  locale: Locale;
  t: PlannerTranslator;
  busy?: boolean;
  disabled?: boolean;
  ariaDescribedBy?: string;
  emptyMessage?: string;
  onValueChange: (value: string) => void;
  onSelectSuggestion: (suggestion: PlannerSuggestion) => void;
};

function suggestionKey(suggestion: PlannerSuggestion): string {
  return suggestion.kind === 'station'
    ? `station:${suggestion.station.id}`
    : `destination:${suggestion.destination.slug}`;
}

export function PlannerCombobox({
  label,
  field,
  value,
  placeholder,
  suggestions,
  locale,
  t,
  busy = false,
  disabled = false,
  ariaDescribedBy,
  emptyMessage,
  onValueChange,
  onSelectSuggestion,
}: PlannerComboboxProps) {
  const rawId = useId();
  const idPrefix = `planner-${field}-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const inputId = `${idPrefix}-input`;
  const listboxId = `${idPrefix}-listbox`;
  const optionId = (index: number) => `${idPrefix}-option-${index}`;

  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastSelectedRef = useRef<{ key: string; time: number } | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current);
      }
    };
  }, []);

  const activeIndex =
    selectedIndex >= 0 && selectedIndex < suggestions.length
      ? selectedIndex
      : -1;
  const hasQuery = value.trim().length >= 2;
  const dropdownVisible =
    isOpen &&
    !disabled &&
    (suggestions.length > 0 || (hasQuery && (busy || Boolean(emptyMessage))));

  const selectSuggestion = (suggestion: PlannerSuggestion) => {
    const key = suggestionKey(suggestion);
    const now = Date.now();
    if (
      lastSelectedRef.current &&
      lastSelectedRef.current.key === key &&
      now - lastSelectedRef.current.time < 400
    ) {
      return;
    }
    lastSelectedRef.current = { key, time: now };
    onSelectSuggestion(suggestion);
    setIsOpen(false);
    setSelectedIndex(-1);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      if (dropdownVisible) {
        event.preventDefault();
        setIsOpen(false);
        setSelectedIndex(-1);
      }
      return;
    }

    if (event.key === 'Tab') {
      setIsOpen(false);
      setSelectedIndex(-1);
      return;
    }

    if (!dropdownVisible || suggestions.length === 0) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelectedIndex(activeIndex < suggestions.length - 1 ? activeIndex + 1 : 0);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelectedIndex(activeIndex > 0 ? activeIndex - 1 : suggestions.length - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setSelectedIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setSelectedIndex(suggestions.length - 1);
    } else if (
      event.key === 'Enter' &&
      activeIndex >= 0
    ) {
      event.preventDefault();
      selectSuggestion(suggestions[activeIndex]);
    }
  };

  const activeOptionId =
    dropdownVisible && activeIndex >= 0 ? optionId(activeIndex) : undefined;

  return (
    <div className="min-w-0">
      <label
        htmlFor={inputId}
        className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          type="text"
          role="combobox"
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          aria-autocomplete="list"
          aria-haspopup="listbox"
          aria-expanded={dropdownVisible}
          aria-controls={dropdownVisible ? listboxId : undefined}
          aria-activedescendant={activeOptionId}
          aria-describedby={ariaDescribedBy}
          aria-busy={busy || undefined}
          onChange={(event) => {
            onValueChange(event.target.value);
            setSelectedIndex(-1);
            setIsOpen(true);
          }}
          onFocus={() => {
            if (blurTimerRef.current) {
              clearTimeout(blurTimerRef.current);
            }
            setIsOpen(true);
          }}
          onBlur={() => {
            blurTimerRef.current = setTimeout(() => {
              setIsOpen(false);
              setSelectedIndex(-1);
            }, 150);
          }}
          onKeyDown={handleKeyDown}
          className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm text-[var(--foreground)] outline-none placeholder:text-[var(--muted)] focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40 disabled:cursor-not-allowed disabled:opacity-70"
        />
        {dropdownVisible ? (
          <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-72 touch-pan-y overflow-auto overscroll-contain rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-lg">
            {suggestions.length > 0 ? (
              <ul
                id={listboxId}
                role="listbox"
                aria-label={t('planner.suggestions.aria', { field: label })}
                className="m-0 list-none p-0"
              >
                {suggestions.map((suggestion, index) => {
                  const isStation = suggestion.kind === 'station';
                  const title = isStation
                    ? suggestion.station.name
                    : suggestion.destination.name;
                  const meta = isStation
                    ? t('planner.suggestion.stationMeta', {
                        bikes: formatInteger(
                          suggestion.station.bikesAvailable,
                          locale,
                        ),
                        anchors: formatInteger(
                          suggestion.station.anchorsFree,
                          locale,
                        ),
                      })
                    : suggestion.destination.districtName
                      ? t('planner.suggestion.destinationMetaDistrict', {
                          category: suggestion.destination.categoryLabel,
                          district: suggestion.destination.districtName,
                        })
                      : t('planner.suggestion.destinationMeta', {
                          category: suggestion.destination.categoryLabel,
                        });
                  return (
                    <li
                      key={suggestionKey(suggestion)}
                      id={optionId(index)}
                      role="option"
                      aria-selected={index === activeIndex}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        selectSuggestion(suggestion);
                      }}
                      onClick={() => selectSuggestion(suggestion)}
                      onMouseEnter={() => setSelectedIndex(index)}
                      className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm transition-colors ${
                        index === activeIndex
                          ? 'bg-[var(--primary)]/10 text-[var(--primary)]'
                          : 'text-[var(--foreground)] hover:bg-[var(--secondary)]'
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{title}</span>
                        <span className="block truncate text-xs text-[var(--muted)]">
                          {meta}
                        </span>
                      </span>
                      <span className="ui-chip shrink-0 !px-2 !py-0.5 !text-[10px]">
                        {isStation
                          ? t('planner.suggestion.station')
                          : t('planner.suggestion.destination')}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p
                id={listboxId}
                role="status"
                className="m-0 px-3 py-2 text-xs text-[var(--muted)]"
              >
                {busy ? t('planner.suggestions.loading') : emptyMessage}
              </p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
