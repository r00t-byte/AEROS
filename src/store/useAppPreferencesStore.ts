import { create } from 'zustand';

export type BookmarkItem = {
  id: string;
  label: string;
  path: string;
  createdAt: number;
};

export type FavoriteFlight = {
  flightId: string;
  airlineName: string;
  origin: string;
  destination: string;
  status: string;
  addedAt: number;
};

type AppPreferencesStore = {
  bookmarks: BookmarkItem[];
  favoriteFlights: FavoriteFlight[];
  toggleBookmark: (label: string, path: string) => void;
  removeBookmark: (id: string) => void;
  toggleFavoriteFlight: (flight: Omit<FavoriteFlight, 'addedAt'>) => void;
  removeFavoriteFlight: (flightId: string) => void;
  isBookmarked: (path: string) => boolean;
  isFavoriteFlight: (flightId: string) => boolean;
};

export const useAppPreferencesStore = create<AppPreferencesStore>((set, get) => ({
  bookmarks: [],
  favoriteFlights: [],

  toggleBookmark: (label, path) => {
    const { bookmarks } = get();
    const existing = bookmarks.find((bookmark) => bookmark.path === path);

    if (existing) {
      set({ bookmarks: bookmarks.filter((bookmark) => bookmark.path !== path) });
      return;
    }

    const newBookmark: BookmarkItem = {
      id: `bookmark-${Date.now()}`,
      label,
      path,
      createdAt: Date.now(),
    };

    set({ bookmarks: [...bookmarks, newBookmark] });
  },

  removeBookmark: (id) => {
    set((state) => ({ bookmarks: state.bookmarks.filter((bookmark) => bookmark.id !== id) }));
  },

  toggleFavoriteFlight: (flight) => {
    const { favoriteFlights } = get();
    const existing = favoriteFlights.find((favorite) => favorite.flightId === flight.flightId);

    if (existing) {
      set({ favoriteFlights: favoriteFlights.filter((favorite) => favorite.flightId !== flight.flightId) });
      return;
    }

    set({
      favoriteFlights: [
        ...favoriteFlights,
        {
          ...flight,
          addedAt: Date.now(),
        },
      ],
    });
  },

  removeFavoriteFlight: (flightId) => {
    set((state) => ({ favoriteFlights: state.favoriteFlights.filter((favorite) => favorite.flightId !== flightId) }));
  },

  isBookmarked: (path) => get().bookmarks.some((bookmark) => bookmark.path === path),

  isFavoriteFlight: (flightId) => get().favoriteFlights.some((favorite) => favorite.flightId === flightId),
}));