import { useEffect, useState } from 'react';

// Chrome/Edge fire `beforeinstallprompt` when the site can be installed as an app (PWA).
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallResult = 'prompted' | 'manual-ios' | 'manual';

export function useInstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const install = async (): Promise<InstallResult> => {
    if (deferred) {
      await deferred.prompt();
      setDeferred(null);
      return 'prompted';
    }
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    return isIos ? 'manual-ios' : 'manual';
  };

  return { install };
}
