import { Suspense, lazy } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { LoadingScreen } from '@/components/LoadingScreen';
import { isDevLabsEnabled } from '@/dev/devGuard';
import { PortfolioLayout } from '@/portfolio/layout/PortfolioLayout';
import { AboutPage } from '@/portfolio/pages/AboutPage';
import { ContactPage } from '@/portfolio/pages/ContactPage';
import { ExperiencePage } from '@/portfolio/pages/ExperiencePage';
import { HomePage } from '@/portfolio/pages/HomePage';
import { InteractiveHomePage } from '@/portfolio/pages/InteractiveHomePage';
import { ProjectsPage } from '@/portfolio/pages/ProjectsPage';

const AnimationLabPage = lazy(() => import('@/dev/AnimationLabPage'));
const CharacterLabPage = lazy(() => import('@/dev/CharacterLabPage'));
const EnvironmentLabPage = lazy(() => import('@/dev/EnvironmentLabPage'));
const SceneLabPage = lazy(() => import('@/dev/SceneLabPage'));
const MindspaceLabPage = lazy(() => import('@/dev/MindspaceLabPage'));

function NotFoundView() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Page Not Found</h1>
      <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
        The requested route could not be found on this portfolio site.
      </p>
      <Link
        to="/"
        className="mt-4 inline-flex rounded-md bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-[var(--color-accent-contrast)]"
      >
        Return Home
      </Link>
    </div>
  );
}

export function AppRoutes() {
  const showDevLabs = isDevLabsEnabled();

  return (
    <Routes>
      <Route path="/" element={<InteractiveHomePage />} />

      <Route element={<PortfolioLayout />}>
        <Route path="/portfolio" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/experience" element={<ExperiencePage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/contact" element={<ContactPage />} />
      </Route>

      {showDevLabs ? (
        <>
          <Route
            path="/dev/animation-lab"
            element={
              <Suspense fallback={<LoadingScreen label="Loading animation lab…" />}>
                <AnimationLabPage />
              </Suspense>
            }
          />

          <Route
            path="/dev/character-lab"
            element={
              <Suspense fallback={<LoadingScreen label="Loading character lab…" />}>
                <CharacterLabPage />
              </Suspense>
            }
          />

          <Route
            path="/dev/environment-lab"
            element={
              <Suspense fallback={<LoadingScreen label="Loading environment lab…" />}>
                <EnvironmentLabPage />
              </Suspense>
            }
          />

          <Route
            path="/dev/mindspace"
            element={
              <Suspense fallback={<LoadingScreen label="Loading Mindspace lab…" />}>
                <MindspaceLabPage />
              </Suspense>
            }
          />

          <Route
            path="/dev/scene-lab"
            element={
              <Suspense fallback={<LoadingScreen label="Loading integrated scene…" />}>
                <SceneLabPage />
              </Suspense>
            }
          />
        </>
      ) : null}

      <Route path="*" element={<NotFoundView />} />
    </Routes>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
