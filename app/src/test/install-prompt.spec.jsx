import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useInstallPrompt } from '../hooks/useInstallPrompt';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const realAgent = navigator.userAgent;

const setInstalled = (matches) => {
  window.matchMedia = vi.fn().mockReturnValue({ matches });
};
const setAgent = (value) => Object.defineProperty(navigator, 'userAgent', { value, configurable: true });

// What Chrome and Edge send when the app can be installed.
const browserOffersInstall = () => {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  event.prompt = vi.fn().mockResolvedValue(undefined);
  event.userChoice = Promise.resolve({ outcome: 'accepted' });
  act(() => { window.dispatchEvent(event); });
  return event;
};

describe('install prompt', () => {
  beforeEach(() => {
    localStorage.clear();
    setInstalled(false);
  });
  afterEach(() => setAgent(realAgent));

  it('offers nothing until the browser says the app can be installed', () => {
    const { result } = renderHook(() => useInstallPrompt());
    expect(result.current.offer).toBeNull();
    browserOffersInstall();
    expect(result.current.offer).toBe('install');
  });

  it('hands the install question to the browser and hides the offer', async () => {
    const { result } = renderHook(() => useInstallPrompt());
    const event = browserOffersInstall();
    await act(async () => { await result.current.install(); });
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(result.current.offer).toBeNull();
  });

  it('stays hidden after the student dismisses it, including on the next visit', () => {
    const first = renderHook(() => useInstallPrompt());
    browserOffersInstall();
    act(() => first.result.current.dismiss());
    expect(first.result.current.offer).toBeNull();
    first.unmount();

    const next = renderHook(() => useInstallPrompt());
    browserOffersInstall();
    expect(next.result.current.offer).toBeNull();
  });

  it('shows how to add it on an iPhone, where Safari has no install button', () => {
    setAgent(IPHONE);
    const { result } = renderHook(() => useInstallPrompt());
    expect(result.current.offer).toBe('ios');
  });

  it('offers nothing when it is already open as an installed app', () => {
    setInstalled(true);
    setAgent(IPHONE);
    const { result } = renderHook(() => useInstallPrompt());
    browserOffersInstall();
    expect(result.current.offer).toBeNull();
  });

  it('stops offering once the browser reports it was installed', () => {
    const { result } = renderHook(() => useInstallPrompt());
    browserOffersInstall();
    act(() => { window.dispatchEvent(new Event('appinstalled')); });
    expect(result.current.offer).toBeNull();
  });
});
