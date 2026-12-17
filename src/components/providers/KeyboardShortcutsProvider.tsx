import type { ReactNode } from 'react';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';

type KeyboardShortcutsProviderProps = {
  children: ReactNode;
};

function ShortcutRegistrar() {
  useKeyboardShortcuts();
  return null;
}

export function KeyboardShortcutsProvider({ children }: KeyboardShortcutsProviderProps) {
  return (
    <>
      <ShortcutRegistrar />
      {children}
    </>
  );
}