import { AnimatePresence } from 'framer-motion';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';

import { AppLayout } from '@/layouts/AppLayout';
import { PageTransition } from '@/components/layout/PageTransition';

import { DashboardPage } from '@/pages/DashboardPage';
import { FlightsPage } from '@/pages/FlightsPage';
import { PassengersPage } from '@/pages/PassengersPage';
import { SecurityGatePage } from '@/pages/SecurityGatePage';
import { MaintenancePage } from '@/pages/MaintenancePage';
import { RetailAnalyticsPage } from '@/pages/RetailAnalyticsPage';
import { ModulePage } from '@/pages/ModulePage';
import { SettingsPage } from '@/pages/SettingsPage';

export default function App() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <Routes location={location} key={location.pathname}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate replace to="/dashboard" />} />

          <Route
            path="dashboard"
            element={
              <PageTransition>
                <DashboardPage />
              </PageTransition>
            }
          />
          <Route
            path="flights"
            element={
              <PageTransition>
                <FlightsPage />
              </PageTransition>
            }
          />
          <Route
            path="passengers"
            element={
              <PageTransition>
                <PassengersPage />
              </PageTransition>
            }
          />
          <Route
            path="security"
            element={
              <PageTransition>
                <SecurityGatePage />
              </PageTransition>
            }
          />
          <Route
            path="maintenance"
            element={
              <PageTransition>
                <MaintenancePage />
              </PageTransition>
            }
          />
          <Route
            path="retail"
            element={
              <PageTransition>
                <RetailAnalyticsPage />
              </PageTransition>
            }
          />
          <Route
            path="modules"
            element={
              <PageTransition>
                <ModulePage title="Modules" description="Module management and extension controls." />
              </PageTransition>
            }
          />
          <Route
            path="settings"
            element={
              <PageTransition>
                <SettingsPage />
              </PageTransition>
            }
          />

          <Route path="*" element={<Navigate replace to="/dashboard" />} />
        </Route>
      </Routes>
    </AnimatePresence>
  );
}
