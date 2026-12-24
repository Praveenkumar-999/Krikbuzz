import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { Toaster } from 'sonner';
import { AppProvider, useApp } from '@/contexts/AppContext';
import { Navbar } from '@/components/Navbar';
import { AuthModal } from '@/components/AuthModal';
import { FloatingVoiceWidget } from '@/components/FloatingVoiceWidget';
import { StadiumBackdrop } from '@/components/StadiumBackdrop';
import { PlayerBioModal } from '@/components/PlayerBioModal';
import { ScrollBallNavigator } from '@/components/ScrollBallNavigator';
import { CricketCursorFX } from '@/components/CricketCursorFX';
import { HomePage } from '@/pages/HomePage';
import { MatchCentrePage } from '@/pages/MatchCentrePage';
import { IntelligencePage } from '@/pages/IntelligencePage';
import { AskMatchPage } from '@/pages/AskMatchPage';
import { PredictorPage } from '@/pages/PredictorPage';
import { StadiumPage } from '@/pages/StadiumPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { VoicePage } from '@/pages/VoicePage';
import { ProfilePage } from '@/pages/ProfilePage';
import { AdminPage } from '@/pages/AdminPage';
import { EvaluationPage } from '@/pages/EvaluationPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2500,
      retry: 1,
    },
  },
});

function AppShell() {
  const { silentMode, effectTheme, selectedPlayer, closePlayerBio } = useApp();

  return (
    <MotionConfig reducedMotion={silentMode ? 'always' : 'user'}>
      <div
        data-fx={effectTheme}
        className={`min-h-screen text-[#F5F7FA] relative isolate ${silentMode ? 'silent-mode' : ''}`}
      >
        <StadiumBackdrop />
        <ScrollBallNavigator />
        <CricketCursorFX />
        <Navbar />
        <main>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/match/:id" element={<MatchCentrePage />} />
            <Route path="/intelligence" element={<IntelligencePage />} />
            <Route path="/ask" element={<AskMatchPage />} />
            <Route path="/predictor" element={<PredictorPage />} />
            <Route path="/stadium" element={<StadiumPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/voice" element={<VoicePage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/evaluation" element={<EvaluationPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <FloatingVoiceWidget />
        <AuthModal />
        <PlayerBioModal player={selectedPlayer} onClose={closePlayerBio} />
        <Toaster theme="dark" richColors position="top-right" />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </AppProvider>
    </QueryClientProvider>
  );
}
