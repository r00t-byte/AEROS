import { Bell, Bookmark, Menu, Search, ShieldAlert, UserCircle2, Keyboard, CloudSun, Radio } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { airportName, weatherSummary } from '@/constants/app';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useUiStore } from '@/store/useUiStore';
import { useAppPreferencesStore } from '@/store/useAppPreferencesStore';
import { useToastStore } from '@/store/useToastStore';
import { useCurrentTime } from '@/hooks/useCurrentTime';
import { navigationItems } from '@/constants/navigation';
import { cn } from '@/utils/cn';
import aerosLogo from '../../../docs/logo.png';

export function Navbar() {
  const time = useCurrentTime();
  const navigate = useNavigate();
  const location = useLocation();
  const searchQuery = useUiStore((state) => state.searchQuery);
  const setSearchQuery = useUiStore((state) => state.setSearchQuery);
  const openMobileSidebar = useUiStore((state) => state.openMobileSidebar);
  const openCommandPalette = useUiStore((state) => state.openCommandPalette);
  const openShortcutsDialog = useUiStore((state) => state.openShortcutsDialog);

  const bookmarks = useAppPreferencesStore((state) => state.bookmarks);
  const isBookmarked = useAppPreferencesStore((state) => state.isBookmarked);
  const toggleBookmark = useAppPreferencesStore((state) => state.toggleBookmark);
  const { pushToast } = useToastStore.getState();

  const activeItem = navigationItems.find((item) => item.path === location.pathname);
  const currentBookmarked = activeItem ? isBookmarked(activeItem.path) : false;

  const handleBookmarkToggle = () => {
    if (!activeItem) return;

    toggleBookmark(activeItem.label, activeItem.path);
    pushToast({
      title: currentBookmarked ? 'Bookmark removed' : 'Page bookmarked',
      description: currentBookmarked
        ? `${activeItem.label} was removed from bookmarks.`
        : `${activeItem.label} was added to bookmarks.`,
      tone: currentBookmarked ? 'info' : 'success',
    });
  };

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-app-background/85 backdrop-blur-2xl">
      <div className="flex flex-col gap-2.5 px-4 py-3 sm:px-6 lg:px-8">
        {/* Top Control Bar */}
        <div className="flex flex-nowrap items-center justify-between gap-3">
          {/* Airport ID & Mobile Menu */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="lg:hidden h-9 w-9 flex-shrink-0 p-0 text-slate-300"
              onClick={openMobileSidebar}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <img
              src={aerosLogo}
              alt="AEROS Logo"
              className="h-10 w-10 flex-shrink-0 object-contain mix-blend-screen"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                <p className="truncate text-[9px] font-semibold uppercase tracking-[0.26em] text-slate-400">
                  Indira Gandhi International Airport(DEL)
                </p>
              </div>
              <h2
                className="truncate text-sm font-bold text-white sm:text-base tracking-tight"
                title={airportName}
              >
                {airportName}
              </h2>
            </div>
          </div>

          {/* Quick Info Telemetry */}
          <div className="flex flex-shrink-0 flex-nowrap items-center gap-1.5 sm:gap-2">
            {/* Live Clock with telemetry indicator */}
            <div className="hidden md:flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs font-mono text-slate-200 shadow-glass">
              <Radio className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
              <span>{time}</span>
            </div>

            {/* Weather status */}
            <div className="hidden 2xl:flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs text-slate-300 shadow-glass">
              <CloudSun className="h-3.5 w-3.5 text-sky-400" />
              <span>{weatherSummary}</span>
            </div>

            {/* Active page bookmark button */}
            {activeItem ? (
              <Button
                onClick={handleBookmarkToggle}
                type="button"
                variant="ghost"
                size="sm"
                aria-label={currentBookmarked ? 'Remove bookmark' : 'Add bookmark'}
                className="whitespace-nowrap text-xs"
              >
                <Bookmark
                  className={cn(
                    'h-3.5 w-3.5',
                    currentBookmarked && 'fill-sky-400 text-sky-400',
                  )}
                />
                <span className="hidden 2xl:inline">
                  {currentBookmarked ? 'Pinned' : 'Pin'}
                </span>
              </Button>
            ) : null}

            {/* Shortcuts Dialog Trigger */}
            <Button
              onClick={openShortcutsDialog}
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Keyboard shortcuts"
              className="hidden xl:inline-flex text-xs"
            >
              <Keyboard className="h-3.5 w-3.5 text-slate-400" />
            </Button>

            {/* Emergency Alert Button */}
            <Button type="button" variant="danger" size="sm" className="whitespace-nowrap text-xs">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Emergency</span>
            </Button>

            {/* Notifications Pill */}
            <Button type="button" variant="ghost" size="sm" className="relative flex-shrink-0 p-2">
              <Bell className="h-4 w-4 text-slate-300" />
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
            </Button>

            {/* User Profile */}
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="flex flex-shrink-0 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 transition-all hover:bg-white/[0.08] hover:border-white/20 cursor-pointer"
            >
              <UserCircle2 className="h-6 w-6 flex-shrink-0 text-sky-400" />
              <div className="hidden text-left xl:block">
                <p className="text-xs font-semibold text-white leading-none">Admin</p>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-none">User Account</p>
              </div>
            </button>
          </div>
        </div>

        {/* Global Search & Telemetry Status Row */}
        <div className="flex flex-nowrap items-center gap-2.5">
          <button
            type="button"
            onClick={openCommandPalette}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3.5 py-2 text-left transition-all duration-200 hover:border-sky-400/30 hover:bg-white/[0.05] cursor-pointer group"
          >
            <Search className="h-3.5 w-3.5 flex-shrink-0 text-slate-400 group-hover:text-sky-400 transition-colors" />
            <input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onFocus={openCommandPalette}
              className="w-full min-w-0 cursor-pointer bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
              placeholder="Search flight schedules, gates, passengers, work orders... (Press Ctrl + K)"
              aria-label="Search"
              readOnly
            />
          </button>

          <div className="flex flex-shrink-0 flex-nowrap items-center gap-1.5 sm:gap-2">
            <Badge tone="success" dot pulse>
              Live Telemetry
            </Badge>
            <Badge tone="info" className="hidden sm:inline-flex">
              Ready
            </Badge>
            {bookmarks.length > 0 ? (
              <Badge tone="neutral" className="hidden md:inline-flex">
                {bookmarks.length} Pinned
              </Badge>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
