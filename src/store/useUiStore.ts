import { create } from 'zustand';

type ThemeMode = 'dark';

type UiStore = {
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  mobileSidebarOpen: boolean;
  searchQuery: string;
  commandPaletteOpen: boolean;
  shortcutsDialogOpen: boolean;
  setSearchQuery: (value: string) => void;
  toggleSidebar: () => void;
  openMobileSidebar: () => void;
  closeMobileSidebar: () => void;
  openCommandPalette: () => void;
  closeCommandPalette: () => void;
  toggleCommandPalette: () => void;
  openShortcutsDialog: () => void;
  closeShortcutsDialog: () => void;
  toggleShortcutsDialog: () => void;
};

export const useUiStore = create<UiStore>((set) => ({
  theme: 'dark',
  sidebarCollapsed: false,
  mobileSidebarOpen: false,
  searchQuery: '',
  commandPaletteOpen: false,
  shortcutsDialogOpen: false,
  setSearchQuery: (value) => set({ searchQuery: value }),
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  openMobileSidebar: () => set({ mobileSidebarOpen: true }),
  closeMobileSidebar: () => set({ mobileSidebarOpen: false }),
  openCommandPalette: () => set({ commandPaletteOpen: true }),
  closeCommandPalette: () => set({ commandPaletteOpen: false }),
  toggleCommandPalette: () => set((state) => ({ commandPaletteOpen: !state.commandPaletteOpen })),
  openShortcutsDialog: () => set({ shortcutsDialogOpen: true }),
  closeShortcutsDialog: () => set({ shortcutsDialogOpen: false }),
  toggleShortcutsDialog: () => set((state) => ({ shortcutsDialogOpen: !state.shortcutsDialogOpen })),
}));