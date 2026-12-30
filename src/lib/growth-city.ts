import { getInstanceConfig, type InstanceConfig } from '@/lib/instance-config';

export const GROWTH_CITY_ID = 'zaragoza';

/**
 * Growth surfaces tied to Zaragoza data (pilot destinations, city events and
 * their links) must only be exposed on the Zaragoza instance. Other cities
 * keep their own catalog and navigation without these Zaragoza-only entries.
 */
export function isGrowthCity(
  config: Pick<InstanceConfig, 'id'> = getInstanceConfig(),
): boolean {
  return config.id === GROWTH_CITY_ID;
}
