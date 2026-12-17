import { ChevronLeft, ChevronRight, Bookmark, Star } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { appFullName, appName, appSubtitle } from '@/constants/app';
import { navigationItems } from '@/constants/navigation';
import { useUiStore } from '@/store/useUiStore';
import { useAppPreferencesStore } from '@/store/useAppPreferencesStore';
import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';
import aerosLogo from '../../../docs/logo.png';

export function Sidebar() {
  const sidebarCollapsed = useUiStore((state) => state.sidebarCollapsed);
  const mobileSidebarOpen = useUiStore((state) => state.mobileSidebarOpen);
  const closeMobileSidebar = useUiStore((state) => state.closeMobileSidebar);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);

  const bookmarks = useAppPreferencesStore((state) => state.bookmarks);
  const removeBookmark = useAppPreferencesStore((state) => state.removeBookmark);

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-50 flex w-72 -translate-x-full flex-col overflow-x-hidden border-r border-white/[0.08] bg-app-surface/90 backdrop-blur-2xl transition-all duration-300 ease-out lg:translate-x-0',
        mobileSidebarOpen ? 'translate-x-0' : '',
        sidebarCollapsed ? 'lg:w-24' : 'lg:w-72',
      )}
    >
      {/* Brand Header */}
      <div
        className={cn(
          'flex min-h-[64px] items-center border-b border-white/[0.08] py-3',
          sidebarCollapsed ? 'justify-between px-4 sm:px-5 lg:justify-center lg:gap-1.5 lg:px-2' : 'justify-between px-4 sm:px-5',
        )}
      >
        <div
          className={cn(
            'flex items-center overflow-hidden',
            sidebarCollapsed ? 'gap-3 lg:gap-0' : 'min-w-0 flex-1 gap-3',
          )}
          title={appFullName}
        >
          <img
            src={aerosLogo}
            alt="AEROS Logo"
            className={cn(
              'flex-shrink-0 object-contain mix-blend-screen transition-all duration-200',
              sidebarCollapsed ? 'h-10 w-10 lg:h-8 lg:w-8' : 'h-10 w-10',
            )}
          />
          {!sidebarCollapsed ? (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
                {appName}
              </p>
              <p className="truncate text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">
                {appSubtitle}
              </p>
            </div>
          ) : null}
        </div>

        {/* Collapse toggle button */}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn(
            'hidden lg:inline-flex flex-shrink-0 !px-0 !py-0 text-slate-400 hover:text-white',
            sidebarCollapsed ? 'h-7 w-7' : 'h-8 w-8',
          )}
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="lg:hidden h-8 w-8 flex-shrink-0 !px-0 !py-0"
          onClick={closeMobileSidebar}
          aria-label="Close navigation"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
      </div>

      {/* Main Navigation Items */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto overflow-x-hidden px-3 py-4 scrollbar-thin">
        {!sidebarCollapsed ? (
          <div className="px-3 pb-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-500">
              Operations Modules
            </span>
          </div>
        ) : null}
        {navigationItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={closeMobileSidebar}
              title={sidebarCollapsed ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive
                    ? 'bg-gradient-to-r from-sky-500/15 to-transparent text-white ring-1 ring-sky-500/30'
                    : 'text-slate-300 hover:bg-white/[0.05] hover:text-white',
                  sidebarCollapsed && 'lg:justify-center lg:gap-0 lg:px-2',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {/* Active glowing indicator pill */}
                  {isActive && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.8)]" />
                  )}

                  <span
                    className={cn(
                      'flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border transition-all duration-200',
                      isActive
                        ? 'border-sky-400/40 bg-sky-500/20 text-sky-300 shadow-neon-blue'
                        : 'border-white/[0.08] bg-white/[0.03] text-slate-400 group-hover:border-white/20 group-hover:text-slate-200',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>

                  {!sidebarCollapsed ? (
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{item.label}</span>
                      <span className="block truncate text-[11px] font-normal text-slate-400">
                        {item.description}
                      </span>
                    </span>
                  ) : null}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bookmarks Section */}
      {bookmarks.length > 0 ? (
        <div className="border-t border-white/[0.08] px-3 py-3">
          <div
            className={cn(
              'flex items-center gap-2 px-3 pb-2',
              sidebarCollapsed && 'lg:justify-center lg:gap-0 lg:px-0',
            )}
          >
            <Bookmark className="h-3.5 w-3.5 text-sky-400" />
            {!sidebarCollapsed ? (
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400">
                Pinned ({bookmarks.length})
              </p>
            ) : null}
          </div>
          <div className="space-y-1">
            {bookmarks.slice(0, 4).map((bookmark) => (
              <div key={bookmark.id} className="group flex items-center gap-2">
                <NavLink
                  to={bookmark.path}
                  onClick={closeMobileSidebar}
                  title={sidebarCollapsed ? bookmark.label : undefined}
                  className={cn(
                    'flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white',
                    sidebarCollapsed && 'lg:justify-center lg:gap-0 lg:px-2',
                  )}
                >
                  <Star className="h-3.5 w-3.5 flex-shrink-0 fill-amber-400/20 text-amber-400" />
                  {!sidebarCollapsed ? <span className="block truncate">{bookmark.label}</span> : null}
                </NavLink>
                {!sidebarCollapsed ? (
                  <button
                    type="button"
                    onClick={() => removeBookmark(bookmark.id)}
                    className="rounded p-1 text-slate-500 opacity-0 transition-opacity hover:bg-white/10 hover:text-rose-400 group-hover:opacity-100 cursor-pointer"
                    aria-label={`Remove bookmark for ${bookmark.label}`}
                  >
                    <ChevronRight className="h-3 w-3" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </aside>
  );
}
