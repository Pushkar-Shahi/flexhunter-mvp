import { useCallback, useEffect, useState } from 'react';

const DISMISSED_KEY = 'flexhunter_install_dismissed';

const isInstalledApp = () =>
  Boolean(window.matchMedia?.('(display-mode: standalone)').matches) || window.navigator.standalone === true;

// iPhone and iPad have no install button; people add it from the Share sheet.
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent);

const wasDismissed = () => {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch (error) {
    return false;
  }
};

// What to show about installing: 'install' (a button), 'ios' (a how-to), or null (nothing).
export function useInstallPrompt() {
  const [browserOffer, setBrowserOffer] = useState(null);
  const [installed, setInstalled] = useState(isInstalledApp);
  const [dismissed, setDismissed] = useState(wasDismissed);

  useEffect(() => {
    const onOffer = (event) => {
      event.preventDefault(); // use our own button instead of the browser's mini bar
      setBrowserOffer(event);
    };
    const onInstalled = () => {
      setBrowserOffer(null);
      setInstalled(true);
    };
    window.addEventListener('beforeinstallprompt', onOffer);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onOffer);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    if (!browserOffer) return;
    setBrowserOffer(null); // a browser's offer can only be used once
    await browserOffer.prompt();
  }, [browserOffer]);

  const dismiss = useCallback(() => {
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch (error) {
      // Not being able to remember is fine; it just shows again next visit.
    }
    setDismissed(true);
  }, []);

  let offer = null;
  if (!installed && !dismissed) offer = browserOffer ? 'install' : isIos() ? 'ios' : null;
  return { offer, install, dismiss };
}
