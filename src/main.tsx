import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AppProviders } from '@/components/providers/AppProviders';
import { KeyboardShortcutsProvider } from '@/components/providers/KeyboardShortcutsProvider';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { ShortcutsDialog } from '@/components/ui/ShortcutsDialog';
import { Toaster } from '@/components/ui/Toaster';
import App from '@/App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <AppProviders>
      <BrowserRouter>
        <KeyboardShortcutsProvider>
          <App />
          <CommandPalette />
          <ShortcutsDialog />
          <Toaster />
        </KeyboardShortcutsProvider>
      </BrowserRouter>
    </AppProviders>
  </React.StrictMode>,
);