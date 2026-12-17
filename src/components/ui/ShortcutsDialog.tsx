import { AnimatePresence, motion } from 'framer-motion';
import { Keyboard, X } from 'lucide-react';
import { useUiStore } from '@/store/useUiStore';
import { SHORTCUT_DEFINITIONS } from '@/hooks/useKeyboardShortcuts';

export function ShortcutsDialog() {
  const isOpen = useUiStore((state) => state.shortcutsDialogOpen);
  const closeShortcutsDialog = useUiStore((state) => state.closeShortcutsDialog);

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
            onClick={closeShortcutsDialog}
            aria-label="Close shortcuts overlay"
          />
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="fixed inset-x-4 top-[10%] z-[95] mx-auto w-full max-w-lg overflow-hidden rounded-2xl border border-white/[0.12] bg-app-surface/95 shadow-glass backdrop-blur-2xl sm:left-1/2 sm:w-[30rem] sm:-translate-x-1/2"
            role="dialog"
            aria-modal="true"
            aria-label="Keyboard shortcuts"
          >
            <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-500/10 text-sky-400">
                  <Keyboard className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-white">Keyboard Accelerators</p>
                  <p className="text-[11px] text-slate-400">AEROS key bindings</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeShortcutsDialog}
                className="rounded p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Close shortcuts dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[400px] overflow-y-auto p-4 scrollbar-thin space-y-2">
              {SHORTCUT_DEFINITIONS.map((shortcut) => (
                <div
                  key={shortcut.keys}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5"
                >
                  <p className="text-xs text-slate-200">{shortcut.description}</p>
                  <kbd className="flex-shrink-0 rounded-md border border-sky-400/30 bg-sky-500/10 px-2 py-1 font-mono text-[11px] font-semibold text-sky-300">
                    {shortcut.keys}
                  </kbd>
                </div>
              ))}
            </div>

            <div className="border-t border-white/[0.08] px-5 py-3 text-right">
              <p className="text-[11px] text-slate-400">Press <kbd className="font-mono text-slate-300">ESC</kbd> to exit</p>
            </div>
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );
}
