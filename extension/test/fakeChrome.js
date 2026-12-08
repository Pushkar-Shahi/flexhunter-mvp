// An in-memory stand-in for the parts of `chrome` the extension uses.
import { vi } from 'vitest';

function event() {
  const listeners = new Set();
  return {
    addListener: vi.fn((fn) => listeners.add(fn)),
    removeListener: vi.fn((fn) => listeners.delete(fn)),
    emit: (...args) => [...listeners].map((fn) => fn(...args))
  };
}

function area(name, changed, quota = Infinity) {
  const data = new Map();
  const fits = (items) => JSON.stringify([...new Map([...data, ...Object.entries(items)])]).length <= quota;
  const names = (keys) => (typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys));
  return {
    get: vi.fn(async (keys) => {
      const wanted = keys == null ? [...data.keys()] : names(keys);
      return Object.fromEntries(wanted.filter((k) => data.has(k)).map((k) => [k, structuredClone(data.get(k))]));
    }),
    set: vi.fn(async (items) => {
      if (!fits(items)) throw new Error('Session storage quota bytes exceeded. Values were not stored.');
      const changes = {};
      for (const [key, value] of Object.entries(items)) {
        changes[key] = { oldValue: data.get(key), newValue: structuredClone(value) };
        data.set(key, structuredClone(value));
      }
      changed(changes, name);
    }),
    remove: vi.fn(async (keys) => {
      const changes = {};
      for (const key of names(keys)) {
        if (!data.has(key)) continue;
        changes[key] = { oldValue: data.get(key) };
        data.delete(key);
      }
      changed(changes, name);
    }),
    clear: vi.fn(async () => data.clear())
  };
}

export function fakeChrome({ sessionQuota } = {}) {
  const onChanged = event();
  const changed = (changes, name) => onChanged.emit(changes, name);
  return {
    storage: { local: area('local', changed), session: area('session', changed, sessionQuota), onChanged },
    sidePanel: { setOptions: vi.fn(async () => {}), open: vi.fn(async () => {}) },
    scripting: { executeScript: vi.fn(async () => []) },
    tabs: { sendMessage: vi.fn(), create: vi.fn(async () => ({})), onRemoved: event() },
    runtime: {
      getURL: vi.fn((path) => `chrome-extension://test/${path}`),
      openOptionsPage: vi.fn(async () => {}),
      onMessage: event()
    },
    permissions: { request: vi.fn(async () => true) },
    action: { onClicked: event() }
  };
}
