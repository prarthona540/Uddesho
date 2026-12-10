import { Suspense, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { I18nProvider } from './i18n/useI18n';
import { ThemeProvider } from './contexts/ThemeContext';
import { RoleGuard, RoleProvider, useRole } from './contexts/RoleContext';
import { SplashScreen } from './components/SplashScreen';
import { LearnerLayout } from './layouts/LearnerLayout';
import { ExpertLayout } from './layouts/ExpertLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { PhasePlaceholder } from './pages/PhasePlaceholder';
import { CareerQuizPage } from './pages/CareerQuizPage';
import { CareerDashboardPage } from './pages/CareerDashboardPage';
import { CareerRoadmapPage } from './pages/CareerRoadmapPage';
import { BarriersPlaybookPage } from './pages/BarriersPlaybookPage';
import { SignInPage } from './pages/SignInPage';
import { getRoleLandingPath } from './lib/auth';
import { useI18n } from './i18n/useI18n';

function RoleLandingRedirect() {
  const { user, authLoading } = useRole();
  const { t } = useI18n();
  if (authLoading) return <main className="cp-card mx-auto mt-8 max-w-xl p-6 text-center" aria-live="polite" aria-busy="true">{t('authCheckingSession')}</main>;
  if (!user) return <Navigate to="/sign-in" state={{ from: '/app' }} replace />;
  return <Navigate to={getRoleLandingPath(user.role)} replace />;
}

function AppRoutes() {
  return (
    <Suspense fallback={<div className="p-6 text-center font-bold">...</div>}>
      <Routes>
        <Route path="/" element={<RoleLandingRedirect />} />
        <Route path="/sign-in" element={<SignInPage />} />

        {/* User (Learner) interface */}
        <Route
          path="/app"
          element={
            <RoleGuard allowedRole="user">
              <LearnerLayout />
            </RoleGuard>
          }
        >
          <Route index element={<CareerDashboardPage />} />
          <Route path="quiz" element={<CareerQuizPage />} />
          <Route path="path" element={<CareerRoadmapPage />} />
          <Route path="barriers" element={<BarriersPlaybookPage />} />
          <Route path="gps" element={<PhasePlaceholder titleKey="navGps" roleLabelKey="roleLearner" />} />
          <Route path="passport" element={<PhasePlaceholder titleKey="navPassport" roleLabelKey="roleLearner" />} />
          <Route path="projects" element={<PhasePlaceholder titleKey="navProjects" roleLabelKey="roleLearner" />} />
          <Route path="shield" element={<PhasePlaceholder titleKey="navShield" roleLabelKey="roleLearner" />} />
          <Route path="tracker" element={<PhasePlaceholder titleKey="navTracker" roleLabelKey="roleLearner" />} />
          <Route path="cv" element={<PhasePlaceholder titleKey="navCv" roleLabelKey="roleLearner" />} />
          <Route path="map" element={<PhasePlaceholder titleKey="navMap" roleLabelKey="roleLearner" />} />
          <Route path="mentor" element={<PhasePlaceholder titleKey="navMentor" roleLabelKey="roleLearner" />} />
          <Route path="my-data" element={<PhasePlaceholder titleKey="navMyData" roleLabelKey="roleLearner" />} />
          <Route path="about" element={<PhasePlaceholder titleKey="navAbout" roleLabelKey="roleLearner" />} />
          <Route path="privacy" element={<PhasePlaceholder titleKey="navPrivacy" roleLabelKey="roleLearner" />} />
        </Route>

        {/* Expert interface */}
        <Route
          path="/expert"
          element={
            <RoleGuard allowedRole="expert">
              <ExpertLayout />
            </RoleGuard>
          }
        >
          <Route index element={<PhasePlaceholder titleKey="expShared" roleLabelKey="roleExpert" />} />
          <Route path="queue" element={<PhasePlaceholder titleKey="expQueue" roleLabelKey="roleExpert" />} />
          <Route path="history" element={<PhasePlaceholder titleKey="expHistory" roleLabelKey="roleExpert" />} />
        </Route>

        {/* Admin interface */}
        <Route
          path="/admin"
          element={
            <RoleGuard allowedRole="admin">
              <AdminLayout />
            </RoleGuard>
          }
        >
          <Route index element={<PhasePlaceholder titleKey="admExperts" roleLabelKey="roleAdmin" />} />
          <Route path="moderation" element={<PhasePlaceholder titleKey="admModeration" roleLabelKey="roleAdmin" />} />
          <Route path="catalogue" element={<PhasePlaceholder titleKey="admCatalogue" roleLabelKey="roleAdmin" />} />
          <Route path="stats" element={<PhasePlaceholder titleKey="admStats" roleLabelKey="roleAdmin" />} />
          <Route path="audit" element={<PhasePlaceholder titleKey="admAudit" roleLabelKey="roleAdmin" />} />
          <Route path="flags" element={<PhasePlaceholder titleKey="admFlags" roleLabelKey="roleAdmin" />} />
        </Route>

        <Route path="*" element={<Navigate to="/app" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  const [splashDone, setSplashDone] = useState(false);

  return (
    <ThemeProvider>
      <I18nProvider>
        <RoleProvider>
          <BrowserRouter>
            {!splashDone && <SplashScreen onDone={() => setSplashDone(true)} />}
            <AppRoutes />
          </BrowserRouter>
        </RoleProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
