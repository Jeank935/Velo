import React, { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/AppShell';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import type { ModuleId } from '@/shared/contracts';
import { isModulePermitted } from '@/shared/rbac/roles';
import { useAuthStore } from '@/stores/useAuthStore';
import { useRbacPolicyStore } from '@/stores/useRbacPolicyStore';

const LoginPage = React.lazy(() => import('@/features/iam-access/LoginPage'));
const OverviewPage = React.lazy(() => import('@/features/overview/OverviewPage'));
const DataIntegrationPage = React.lazy(() => import('@/features/data-integration/DataIntegrationPage'));
const CommercialAnalyticsPage = React.lazy(
  () => import('@/features/commercial-analytics/CommercialAnalyticsPage')
);
const MapViewerPage = React.lazy(() => import('@/features/map-viewer/MapViewerPage'));
const TerritorialIntelPage = React.lazy(
  () => import('@/features/territorial-intel/TerritorialIntelPage')
);
const DecisionSupportPage = React.lazy(
  () => import('@/features/decision-support/DecisionSupportPage')
);
const AccessPage = React.lazy(() => import('@/features/iam-access/AccessPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

useAuthStore.subscribe((state, previous) => {
  if (state.session !== previous.session) queryClient.clear();
});
window.addEventListener('session-expired', () => useAuthStore.getState().logout());

function RequireAuth({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RequireModule({
  moduleId,
  children,
}: {
  moduleId: ModuleId;
  children: React.ReactNode;
}) {
  const role = useAuthStore((s) => s.session?.role ?? 'invitado');
  const overrideViews = useRbacPolicyStore((s) => s.viewsByRole[role]);
  if (!isModulePermitted(role, moduleId, overrideViews)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function LoginRedirectWrapper() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return (
    <Suspense fallback={<LoadingSkeleton label="Cargando acceso..." />}>
      <LoginPage />
    </Suspense>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginRedirectWrapper />} />

          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route
              path="/"
              element={
                <Suspense fallback={<LoadingSkeleton />}>
                  <RequireModule moduleId="home">
                    <OverviewPage />
                  </RequireModule>
                </Suspense>
              }
            />
            <Route
              path="/integracion"
              element={
                <Suspense fallback={<LoadingSkeleton />}>
                  <RequireModule moduleId="m4">
                    <DataIntegrationPage />
                  </RequireModule>
                </Suspense>
              }
            />
            <Route
              path="/comercial"
              element={
                <Suspense fallback={<LoadingSkeleton />}>
                  <RequireModule moduleId="m3">
                    <CommercialAnalyticsPage />
                  </RequireModule>
                </Suspense>
              }
            />
            <Route
              path="/mapa"
              element={
                <Suspense fallback={<LoadingSkeleton />}>
                  <RequireModule moduleId="m2">
                    <MapViewerPage />
                  </RequireModule>
                </Suspense>
              }
            />
            <Route
              path="/territorial"
              element={
                <Suspense fallback={<LoadingSkeleton />}>
                  <RequireModule moduleId="m1">
                    <TerritorialIntelPage />
                  </RequireModule>
                </Suspense>
              }
            />
            <Route
              path="/decisiones"
              element={
                <Suspense fallback={<LoadingSkeleton />}>
                  <RequireModule moduleId="m5">
                    <DecisionSupportPage />
                  </RequireModule>
                </Suspense>
              }
            />
            <Route
              path="/acceso"
              element={
                <Suspense fallback={<LoadingSkeleton />}>
                  <RequireModule moduleId="m6">
                    <AccessPage />
                  </RequireModule>
                </Suspense>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
