import { type ReactNode, useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/services/queryClient';
import { useUiStore } from '@/store/useUiStore';
import { AirportDataBootstrap } from '@/components/providers/AirportDataBootstrap';

type AppProvidersProps = {
  children: ReactNode;
};

function ThemeSync() {
  const theme = useUiStore((state) => state.theme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return null;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSync />
      <AirportDataBootstrap />
      {children}
    </QueryClientProvider>
  );
}