import { useEffect, useRef } from 'react';
import { mergeSent } from '../lib/handoff';

export const HELPER_SOURCE = 'flexhunter-helper';
export const APP_SOURCE = 'flexhunter-app';

/**
 * Listens for confirmed applications posted by the FlexHunter extension content script
 * on the same window and origin, persists them, and acknowledges receipt.
 */
export function useExtensionHandoff(setApplications, showToast) {
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  useEffect(() => {
    const onMessage = (event) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || data.source !== HELPER_SOURCE || data.type !== 'sent' || !Array.isArray(data.items)) return;

      const validIds = data.items
        .filter((item) => item && item.id && item.title && item.company)
        .map((item) => item.id);
      if (validIds.length === 0) return;

      let addedCount = 0;
      setApplications((current) => {
        const merged = mergeSent(current, data.items);
        addedCount = Math.max(0, merged.length - current.length);
        localStorage.setItem('flexhunter_exact_apps', JSON.stringify(merged));
        return merged;
      });

      window.postMessage({ source: APP_SOURCE, type: 'received', ids: validIds }, window.location.origin);
      if (addedCount > 0 && showToastRef.current) {
        showToastRef.current(
          addedCount === 1
            ? 'Added 1 confirmed application from FlexHunter extension.'
            : `Added ${addedCount} confirmed applications from FlexHunter extension.`
        );
      }
    };

    window.addEventListener('message', onMessage);
    window.postMessage({ source: APP_SOURCE, type: 'ready' }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, [setApplications]);
}
