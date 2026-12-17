import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Sidebar } from '@/components/layout/Sidebar';
import { Navbar } from '@/components/layout/Navbar';
import { cn } from '@/utils/cn';
import { useUiStore } from '@/store/useUiStore';

type LayoutProps = {
  children: ReactNode;
};

export function Layout({ children }: LayoutProps) {
  const sidebarCollapsed = useUiStore((state) => state.sidebarCollapsed);
  const mobileSidebarOpen = useUiStore((state) => state.mobileSidebarOpen);
  const closeMobileSidebar = useUiStore((state) => state.closeMobileSidebar);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-app-background text-slate-100 selection:bg-brand-blue/30 selection:text-white">
      {/* Mobile sidebar overlay with frosted glass */}
      {mobileSidebarOpen ? (
        <motion.button
          type="button"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          aria-label="Close navigation overlay"
          className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm lg:hidden cursor-pointer"
          onClick={closeMobileSidebar}
        />
      ) : null}

      {/* Futuristic aero ambient background light emitters */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -left-20 top-10 h-[450px] w-[450px] rounded-full bg-sky-500/10 blur-[130px] animate-pulse-subtle" />
        <div className="absolute right-0 top-20 h-[500px] w-[500px] rounded-full bg-emerald-500/[0.07] blur-[150px] animate-pulse-subtle" />
        <div className="absolute left-1/3 bottom-0 h-[600px] w-[600px] rounded-full bg-indigo-500/[0.05] blur-[160px]" />
        
        {/* Subtle decorative grid mesh overlay */}
        <div 
          className="absolute inset-0 opacity-[0.015]" 
          style={{ 
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.7) 1px, transparent 0)', 
            backgroundSize: '24px 24px' 
          }} 
        />
      </div>

      <Sidebar />

      <div
        className={cn(
          'relative z-10 flex min-h-screen min-w-0 flex-col transition-[padding] duration-300 ease-out',
          sidebarCollapsed ? 'lg:pl-24' : 'lg:pl-72',
        )}
      >
        <Navbar />

        <motion.main
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7"
        >
          <div className="mx-auto flex w-full max-w-[1720px] flex-col gap-6">
            {children}
          </div>
        </motion.main>
      </div>
    </div>
  );
}
