import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useUiStore } from '@/store/useUiStore';
import { useAppPreferencesStore } from '@/store/useAppPreferencesStore';
import { navigationItems } from '@/constants/navigation';

export const SHORTCUT_DEFINITIONS = [
  { keys: 'Ctrl / Cmd + K', description: 'Open command palette' },
  { keys: 'G then D', description: 'Go to Dashboard' },
  { keys: 'G then F', description: 'Go to Flights' },
  { keys: 'G then P', description: 'Go to Passengers' },
  { keys: 'G then S', description: 'Go to Security' },
  { keys: 'G then M', description: 'Go to Maintenance' },
  { keys: 'G then R', description: 'Go to Retail' },
  { keys: 'G then O', description: 'Go to Modules' },
  { keys: 'G then T', description: 'Go to Settings' },
  { keys: '/', description: 'Toggle sidebar' },
  { keys: 'B', description: 'Bookmark current page' },
  { keys: '?', description: 'Open keyboard shortcuts' },
  { keys: 'Esc', description: 'Close dialogs / overlays' },
];

const KEY_CODES: Record<string, string> = {
  KeyD: '/dashboard',
  KeyF: '/flights',
  KeyP: '/passengers',
  KeyS: '/security',
  KeyM: '/maintenance',
  KeyR: '/retail',
  KeyO: '/modules',
  KeyT: '/settings',
};

export function useKeyboardShortcuts() {
  const navigate = useNavigate();
  const location = useLocation();

  const toggleCommandPalette = useUiStore((state) => state.toggleCommandPalette);
  const toggleShortcutsDialog = useUiStore((state) => state.toggleShortcutsDialog);
  const closeCommandPalette = useUiStore((state) => state.closeCommandPalette);
  const closeShortcutsDialog = useUiStore((state) => state.closeShortcutsDialog);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);

  const toggleBookmark = useAppPreferencesStore((state) => state.toggleBookmark);

  useEffect(() => {
    let pendingG: string | null = null;
    let gTimeout: number | null = null;

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      // Command palette: Ctrl/Cmd + K
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        toggleCommandPalette();
        return;
      }

      // Escape: close panels
      if (event.key === 'Escape') {
        const { commandPaletteOpen, shortcutsDialogOpen } = useUiStore.getState();
        if (commandPaletteOpen) {
          closeCommandPalette();
          return;
        }
        if (shortcutsDialogOpen) {
          closeShortcutsDialog();
          return;
        }
      }

      // Skip shortcuts while typing unless it's a modifier combo
      if (isTyping) {
        return;
      }

      // '?' opens shortcuts
      if (event.key === '?') {
        event.preventDefault();
        toggleShortcutsDialog();
        return;
      }

      // '/' toggles sidebar
      if (event.key === '/') {
        event.preventDefault();
        toggleSidebar();
        return;
      }

      // 'g' then key navigates
      if (event.key.toLowerCase() === 'g') {
        event.preventDefault();
        pendingG = 'g';
        if (gTimeout) window.clearTimeout(gTimeout);
        gTimeout = window.setTimeout(() => {
          pendingG = null;
        }, 1200);
        return;
      }

      if (pendingG === 'g') {
        const route = KEY_CODES[event.code];
        if (route) {
          event.preventDefault();
          pendingG = null;
          if (gTimeout) window.clearTimeout(gTimeout);
          closeCommandPalette();
          navigate(route);
        }
        return;
      }

      // 'b' toggles bookmark for the current page
      if (event.key.toLowerCase() === 'b' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const currentItem = navigationItems.find((item) => item.path === location.pathname);
        if (currentItem) {
          event.preventDefault();
          toggleBookmark(currentItem.label, currentItem.path);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (gTimeout) window.clearTimeout(gTimeout);
    };
  }, [closeCommandPalette, closeShortcutsDialog, location.pathname, navigate, toggleBookmark, toggleCommandPalette, toggleShortcutsDialog, toggleSidebar]);
}