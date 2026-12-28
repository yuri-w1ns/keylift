import { AnimatePresence, motion } from 'framer-motion';
import React, { useEffect, useState } from 'react';
import { W1nsEgg } from './eggs/W1nsEgg';
import { takeLanguageHandoff } from './lib/siteLanguage';
import { AuthModal } from './components/AuthModal';
import { BootLoader } from './components/BootLoader';
import { CurriculumView } from './components/CurriculumView';
import { DailyDone } from './components/DailyDone';
import { DiagnosticView } from './components/DiagnosticView';
import { EnglishView } from './components/EnglishView';
import { Header } from './components/Header';
import { ProfileModal } from './components/ProfileModal';
import { ProfileView } from './components/ProfileView';
import { TypingStage } from './components/TypingStage';
import { WelcomeWizard } from './components/WelcomeWizard';
import { AppProvider, useApp } from './store/AppContext';

const ViewShell: React.FC = () => {
  const {
    profiles,
    activeProfile,
    activeView,
    activeLesson,
    showBootLoader,
    showOnboarding,
    daily,
    finishBootLoader,
    createProfile,
    updateProfile,
    deleteProfile,
    clearActiveProfileHistory,
    cloudUser,
    settings,
    switchLanguage,
  } = useApp();

  const [profileModal, setProfileModal] = useState<'create' | 'edit' | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const modalOpen = showBootLoader || showOnboarding || profileModal !== null || authModalOpen || Boolean(daily?.finished);

  // Whoever switched the landing to another language gets lessons in it
  const trainingLang = activeProfile.language;
  useEffect(() => {
    const lang = takeLanguageHandoff();
    if (lang && lang !== trainingLang) switchLanguage(lang);
  }, [switchLanguage, trainingLang]);

  return (
    <div className="app-shell">
      <AnimatePresence>
        {showBootLoader && <BootLoader onComplete={finishBootLoader} />}
      </AnimatePresence>

      <Header
        onOpenNewProfile={() => setProfileModal('create')}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      <p className="touch-notice">
        Keylift учит печатать на обычной клавиатуре. Открой его на компьютере или подключи клавиатуру.
      </p>

      <main className="app-main">
        <AnimatePresence mode="wait">
          {activeView === 'train' && (
            <motion.div
              key="view-train"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
            >
              <TypingStage key={activeLesson.id} lesson={activeLesson} disableCapture={modalOpen} />
            </motion.div>
          )}

          {activeView === 'levels' && (
            <motion.div
              key="view-levels"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <CurriculumView />
            </motion.div>
          )}

          {activeView === 'english' && (
            <motion.div
              key="view-english"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
            >
              <EnglishView disableCapture={modalOpen} />
            </motion.div>
          )}

          {activeView === 'diagnostic' && (
            <motion.div
              key="view-diagnostic"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <DiagnosticView />
            </motion.div>
          )}

          {activeView === 'profile' && (
            <motion.div
              key="view-profile"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <ProfileView
                onOpenNewProfile={() => setProfileModal('create')}
                onOpenEditProfile={() => setProfileModal('edit')}
                onOpenAuth={() => setAuthModalOpen(true)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {!showBootLoader && showOnboarding && <WelcomeWizard />}
      </AnimatePresence>

      <AnimatePresence>{daily?.finished && <DailyDone />}</AnimatePresence>

      <AnimatePresence>
        {profileModal === 'create' && (
          <ProfileModal
            mode="create"
            onSave={(input) => createProfile(input)}
            onClose={() => setProfileModal(null)}
          />
        )}
        {profileModal === 'edit' && (
          <ProfileModal
            mode="edit"
            initialProfile={activeProfile}
            canDelete={profiles.length > 1}
            isCloudSignedIn={Boolean(cloudUser)}
            onSave={(input) => updateProfile(activeProfile.id, input)}
            onDelete={() => deleteProfile(activeProfile.id)}
            onResetHistory={clearActiveProfileHistory}
            onClose={() => setProfileModal(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {authModalOpen && <AuthModal onClose={() => setAuthModalOpen(false)} />}
      </AnimatePresence>

      {/* Only where letters are not training input */}
      {!modalOpen && (activeView === 'levels' || activeView === 'profile') && (
        <W1nsEgg lang="ru" autoplay={settings.soundProfile !== 'off'} />
      )}
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <ViewShell />
    </AppProvider>
  );
}

export default App;
