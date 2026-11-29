import { lazy, Suspense, type ReactNode } from 'react';
import { Route, Routes } from 'react-router';
import { Loading } from './components/Loading';
import { SessionProvider } from './lib/session';
import { Guide } from './pages/Guide';
import { HowItWorks } from './pages/HowItWorks';
import { Landing } from './pages/Landing';
import { NotFound } from './pages/NotFound';
import { Privacy } from './pages/Privacy';

// Signed-in screens load on demand so public pages stay small and fast.
const named = <K extends string>(load: () => Promise<Record<K, () => ReactNode>>, key: K) =>
  lazy(async () => ({ default: (await load())[key] }));
const AppShell = named(() => import('./components/AppShell'), 'AppShell');
const AuthPage = lazy(async () => ({ default: (await import('./pages/AuthPage')).AuthPage }));
const Onboarding = named(() => import('./pages/Onboarding'), 'Onboarding');
const Dashboard = named(() => import('./pages/Dashboard'), 'Dashboard');
const PlanPage = named(() => import('./pages/PlanPage'), 'PlanPage');
const AskPage = named(() => import('./pages/AskPage'), 'AskPage');
const TipsPage = named(() => import('./pages/TipsPage'), 'TipsPage');
const HealthPage = named(() => import('./pages/HealthPage'), 'HealthPage');
const SettingsPage = named(() => import('./pages/SettingsPage'), 'SettingsPage');
const HelpPage = named(() => import('./pages/HelpPage'), 'HelpPage');

export function AppRoutes() {
  return (
    <Suspense fallback={<Loading label="Opening Nivora" />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/guide/winter-smog" element={<Guide />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/app" element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="plan" element={<PlanPage />} />
          <Route path="ask" element={<AskPage />} />
          <Route path="tips" element={<TipsPage />} />
          <Route path="health" element={<HealthPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="help" element={<HelpPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

export function Root() {
  return (
    <SessionProvider>
      <AppRoutes />
    </SessionProvider>
  );
}
