import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatedPixelBackdrop } from './components/AnimatedPixelBackdrop';
import { Navbar } from './components/Navbar';
import { PostLoginWelcome } from './components/PostLoginWelcome';
import { RiveMascot } from './components/RiveMascot';
import { SnakeCursor } from './components/SnakeCursor';
import { AuthProvider } from './context/AuthContext';
import { MascotProvider } from './context/MascotContext';
import { ThemeProvider } from './context/ThemeContext';
import { useAuth } from './context/useAuth';
import { useMascot } from './context/useMascot';
import { AssessmentPage } from './pages/AssessmentPage';
import { AuthPage } from './pages/AuthPage';
import { CharacterSelectPage } from './pages/CharacterSelectPage';
import { CommunityPage } from './pages/CommunityPage';
import { CurriculumPage } from './pages/CurriculumPage';
import { EventsPage } from './pages/EventsPage';
import { EvolutionPage } from './pages/EvolutionPage';
import { LandingPage } from './pages/LandingPage';
import { LessonPage } from './pages/LessonPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { PracticePage } from './pages/PracticePage';

function AppShell() {
  const location = useLocation();
  const {
    showPostLoginWelcome,
    welcomeVariant,
    welcomeCourseTitle,
    dismissPostLoginWelcome,
    user,
  } = useAuth();
  const { isLessonActive } = useMascot();
  const hideNavbar =
    location.pathname === '/login' || location.pathname.startsWith('/lesson/');
  const showCornerMascot = !hideNavbar && !showPostLoginWelcome && !isLessonActive;

  return (
    <div className="relative min-h-screen">
      <AnimatedPixelBackdrop />
      <SnakeCursor />
      <div className="relative z-10">
        {!hideNavbar && <Navbar />}
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<CurriculumPage />} />
          <Route path="/learn" element={<CurriculumPage />} />
          <Route path="/character-select" element={<CharacterSelectPage />} />
          <Route path="/assessment" element={<AssessmentPage />} />
          <Route path="/evolution" element={<EvolutionPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/practice" element={<PracticePage />} />
          <Route path="/community" element={<CommunityPage />} />
          <Route path="/blog" element={<CommunityPage />} />
          <Route path="/lesson/:moduleId/:lessonId" element={<LessonPage />} />
          <Route path="/login" element={<AuthPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>

      {showCornerMascot && (
        <div className="fixed right-4 bottom-4 z-30 hidden sm:block">
          <RiveMascot size={74} showSpeechStatus />
        </div>
      )}

      <PostLoginWelcome
        visible={showPostLoginWelcome}
        username={user?.username}
        variant={welcomeVariant}
        courseTitle={welcomeCourseTitle}
        onComplete={dismissPostLoginWelcome}
      />
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <MascotProvider>
            <BrowserRouter>
              <AppShell />
            </BrowserRouter>
          </MascotProvider>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}

export default App;
