import { createContext, useContext, type ReactNode } from 'react';
import {
  getInstanceConfig,
  type PublicInstanceConfig,
} from '@/lib/instance-config';

const InstanceConfigContext = createContext<PublicInstanceConfig | null>(null);

export function InstanceConfigProvider({
  config,
  children,
}: {
  config?: PublicInstanceConfig | null;
  children: ReactNode;
}) {
  return (
    <InstanceConfigContext.Provider value={config ?? null}>
      {children}
    </InstanceConfigContext.Provider>
  );
}

export function useInstanceConfig(): PublicInstanceConfig {
  const context = useContext(InstanceConfigContext);
  return context ?? getInstanceConfig();
}
