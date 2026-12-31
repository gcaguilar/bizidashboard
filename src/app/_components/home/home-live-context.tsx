'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { StationSnapshot } from '@/lib/api-types';

export type HomeLiveFilter = 'all' | 'bikes' | 'anchors' | 'critical';
export const HOME_FILTER_EVENT = 'home-filter';

export function isHomeLiveFilter(value: unknown): value is HomeLiveFilter {
  return value === 'all' || value === 'bikes' || value === 'anchors' || value === 'critical';
}

export type HomeLiveContextValue = {
  stations: StationSnapshot[];
  filteredStations: StationSnapshot[];
  filter: HomeLiveFilter;
  selectFilter: (filter: HomeLiveFilter, options?: { revealMap?: boolean }) => void;
  isLoading: boolean;
  error: boolean;
  retry: () => void;
  sampleAt: string | null;
  districtNamesByStationId: ReadonlyMap<string, string>;
};

const HomeLiveContext = createContext<HomeLiveContextValue | null>(null);

export function HomeLiveProvider({
  value,
  children,
}: {
  value: HomeLiveContextValue;
  children: ReactNode;
}) {
  return <HomeLiveContext.Provider value={value}>{children}</HomeLiveContext.Provider>;
}

export function useHomeLiveContext(): HomeLiveContextValue | null {
  return useContext(HomeLiveContext);
}
