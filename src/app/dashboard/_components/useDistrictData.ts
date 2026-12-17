'use client';

import { useMemo } from 'react';
import { getDistrictNameProperty, type DistrictCollection } from '@/lib/districts';

export function useDistrictMap(
  districts: DistrictCollection | null
): Map<string, string> | null {
  return useMemo(() => {
    if (!districts) return null;

    const map = new Map<string, string>();

    for (const feature of districts.features) {
      const props = feature.properties;
      const districtName = props?.[getDistrictNameProperty()] ?? props?.distrito;
      if (typeof districtName === 'string' && districtName.length > 0) {
        const featureId = String(feature.id ?? districtName);
        map.set(featureId, districtName);
      }
    }

    return map;
  }, [districts]);
}
