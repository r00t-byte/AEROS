import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CornerDownLeft,
  Keyboard,
  LayoutDashboard,
  Plane,
  Search,
  Users,
  ShieldCheck,
  Wrench,
  ShoppingBag,
  Bookmark,
  Command,
  X,
  Boxes,
} from 'lucide-react';
import { useUiStore } from '@/store/useUiStore';
import { useAppPreferencesStore } from '@/store/useAppPreferencesStore';
import { useToastStore } from '@/store/useToastStore';
import { navigationItems } from '@/constants/navigation';
import { cn } from '@/utils/cn';

type CommandGroup = {
  id: string;
  label: string;
  items: CommandItem[];
};

type CommandItem = {
  id: string;
  label: string;
  description?: string;
  icon: typeof Search;
  keywords?: string[];
  shortcut?: string;
  action: () => void;
};

const actionIcons: Record<string, typeof Search> = {
  dashboard: LayoutDashboard,
  flights: Plane,
  passengers: Users,
  security: ShieldCheck,
  maintenance: Wrench,
  retail: ShoppingBag,
  modules: Boxes,
  bookmark: Bookmark,
  shortcuts: Keyboard,
};

export function CommandPalette() {
  const navigate = useNavigate();
  const isOpen = useUiStore((state) => state.commandPaletteOpen);
  const closeCommandPalette = useUiStore((state) => state.closeCommandPalette);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const openShortcutsDialog = useUiStore((state) => state.openShortcutsDialog);
  const bookmarks = useAppPreferencesStore((state) => state.bookmarks);
  const toggleBookmark = useAppPreferencesStore((state) => state.toggleBookmark);
  const { pushToast } = useToastStore.getState();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 15);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeCommandPalette();
        return;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeCommandPalette]);

  const groups = useMemo<CommandGroup[]>(() => {
    const navigationGroup: CommandGroup = {
      id: 'navigation',
      label: 'Operations Modules',
      items: navigationItems.map((item) => ({
        id: item.path,
        label: item.label,
        description: item.description,
        icon: item.icon,
        keywords: [item.label, item.description],
        shortcut: item.path,
        action: () => {
          closeCommandPalette();
          navigate(item.path);
        },
      })),
    };

    const actionsGroup: CommandGroup = {
      id: 'actions',
      label: 'Control Actions',
      items: [
        {
          id: 'toggle-sidebar',
          label: 'Toggle Navigation Sidebar',
          description: 'Expand or collapse the primary dispatch menu',
          icon: actionIcons.dashboard,
          keywords: ['sidebar', 'collapse', 'expand', 'navigation'],
          shortcut: '/',
          action: () => {
            toggleSidebar();
            closeCommandPalette();
          },
        },
        {
          id: 'open-shortcuts',
          label: 'Keyboard Shortcuts Cheat-sheet',
          description: 'View accelerated keybindings',
          icon: actionIcons.shortcuts,
          keywords: ['shortcuts', 'keys', 'keyboard', 'help'],
          shortcut: '?',
          action: () => {
            closeCommandPalette();
            window.setTimeout(() => openShortcutsDialog(), 120);
          },
        },
      ],
    };

    const bookmarkGroup: CommandGroup = {
      id: 'bookmarks',
      label: 'Pinned Bookmarks',
      items: bookmarks.map((bookmark) => ({
        id: `bookmark-${bookmark.id}`,
        label: bookmark.label,
        description: `Navigate to or remove ${bookmark.path}`,
        icon: actionIcons.bookmark,
        keywords: [bookmark.label, bookmark.path, 'bookmark'],
        action: () => {
          toggleBookmark(bookmark.label, bookmark.path);
          pushToast({
            title: 'Bookmark updated',
            description: `${bookmark.label} was modified in bookmarks.`,
            tone: 'info',
          });
        },
      })),
    };

    return [navigationGroup, actionsGroup, ...(bookmarkGroup.items.length > 0 ? [bookmarkGroup] : [])];
  }, [bookmarks, closeCommandPalette, navigate, openShortcutsDialog, pushToast, toggleBookmark, toggleSidebar]);

  const filteredGroups = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return groups;

    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          const haystack = [item.label, item.description ?? '', ...(item.keywords ?? [])].join(' ').toLowerCase();
          return haystack.includes(normalized);
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [groups, query]);

  const flatItems = useMemo(() => filteredGroups.flatMap((group) => group.items), [filteredGroups]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % Math.max(flatItems.length, 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => (current - 1 + Math.max(flatItems.length, 1)) % Math.max(flatItems.length, 1));
    } else if (event.key === 'Enter' && flatItems[activeIndex]) {
      event.preventDefault();
      flatItems[activeIndex].action();
    }
  };

  let itemCount = 0;

  return (
    <AnimatePresence>
      {isOpen ? (
        <>
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] bg-slate-950/80 backdrop-blur-md cursor-pointer"
            onClick={closeCommandPalette}
            aria-label="Close command palette overlay"
          />
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="fixed inset-x-4 top-[12%] z-[95] mx-auto w-full max-w-xl overflow-hidden rounded-2xl border border-white/[0.12] bg-app-surface/95 shadow-glass backdrop-blur-2xl sm:inset-x-auto sm:left-1/2 sm:w-[34rem] sm:-translate-x-1/2"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
          >
            {/* Input Header */}
            <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
              <Command className="h-4 w-4 text-sky-400" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleKeyDown}
                className="w-full bg-transparent text-sm sm:text-base text-white placeholder:text-slate-500 focus:outline-none"
                placeholder="Type a command or search modules..."
                aria-label="Search commands"
              />
              <kbd className="hidden rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[11px] font-mono text-slate-400 sm:block">
                ESC
              </kbd>
            </div>

            {/* Results List */}
            <div className="max-h-[360px] overflow-y-auto p-2 scrollbar-thin">
              {filteredGroups.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
                  <Search className="h-6 w-6 text-slate-500" />
                  <p className="text-sm font-semibold text-white">No command match</p>
                  <p className="text-xs text-slate-400">Search with flight IDs, gate numbers, or operations modules.</p>
                </div>
              ) : (
                filteredGroups.map((group) => (
                  <div key={group.id} className="mb-2">
                    <p className="px-3 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">
                      {group.label}
                    </p>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = itemCount === activeIndex;
                      itemCount += 1;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => item.action()}
                          onMouseEnter={() => setActiveIndex(itemCount - 1)}
                          className={cn(
                            'group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer',
                            isActive
                              ? 'bg-sky-500/15 text-white ring-1 ring-sky-500/30'
                              : 'text-slate-300 hover:bg-white/[0.04] hover:text-white',
                          )}
                        >
                          <span
                            className={cn(
                              'inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border transition-colors',
                              isActive
                                ? 'border-sky-400/40 bg-sky-500/20 text-sky-300 shadow-neon-blue'
                                : 'border-white/[0.08] bg-white/[0.02] text-slate-400',
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs sm:text-sm font-medium">{item.label}</span>
                            {item.description ? (
                              <span className="block truncate text-[11px] text-slate-400">{item.description}</span>
                            ) : null}
                          </span>
                          <span className="flex flex-shrink-0 items-center gap-1.5 text-slate-500">
                            {item.shortcut ? (
                              <kbd className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px]">
                                {item.shortcut}
                              </kbd>
                            ) : null}
                            {isActive ? <CornerDownLeft className="h-3.5 w-3.5 text-sky-400" /> : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            {/* Footer Bar */}
            <div className="flex items-center justify-between border-t border-white/[0.08] px-4 py-2.5 text-xs text-slate-400">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <kbd className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-mono">↑↓</kbd> Navigate
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-mono">↵</kbd> Select
                </span>
              </div>
              <button
                type="button"
                onClick={closeCommandPalette}
                className="text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );
}
