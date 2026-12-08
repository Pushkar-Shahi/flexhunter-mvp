// Everything the helper keeps lives in the extension's own storage, in this browser.
import { normalizeFacts } from './facts';

const KEY = { profile: 'flexhunter.profile', settings: 'flexhunter.settings', cv: 'flexhunter.cv', sent: 'flexhunter.sent' };
const BACKUP = 'flexhunter-helper';
const local = (api = globalThis.chrome) => api.storage.local;

const emptyExtras = () => ({ expectedPay: '', startDate: '', hoursPerWeek: '', workPermission: '' });
export const emptyProfile = () => ({ facts: normalizeFacts({}), extras: emptyExtras() });
export const defaultSettings = () => ({
  ai: { kind: 'none', model: 'claude-opus-5-5', baseUrl: '', key: '' },
  layout: 'clean',
  instructions: ''
});

const asProfile = (saved) => ({ facts: normalizeFacts(saved?.facts), extras: { ...emptyExtras(), ...saved?.extras } });
const asSettings = (saved) => ({ ...defaultSettings(), ...saved, ai: { ...defaultSettings().ai, ...saved?.ai } });

export async function loadAll() {
  const data = await local().get(Object.values(KEY));
  return {
    profile: asProfile(data[KEY.profile]),
    settings: asSettings(data[KEY.settings]),
    cv: data[KEY.cv] ?? null,
    sent: data[KEY.sent] ?? []
  };
}

export const saveProfile = (profile) => local().set({ [KEY.profile]: asProfile(profile) });
export const saveSettings = (settings) => local().set({ [KEY.settings]: asSettings(settings) });
export const saveCv = (cv) => (cv ? local().set({ [KEY.cv]: cv }) : local().remove(KEY.cv));

export async function addSent(item) {
  const { sent } = await loadAll();
  if (!sent.some((other) => other.id === item.id)) await local().set({ [KEY.sent]: [...sent, item] });
}

// The website's script uses only these two, so it never loads the key, the facts or the CV.
export const loadSent = async (api) => (await local(api).get(KEY.sent))[KEY.sent] ?? [];

export async function removeSent(ids, api) {
  const sent = await loadSent(api);
  await local(api).set({ [KEY.sent]: sent.filter((item) => !ids.includes(item.id)) });
}

export async function clearAll() {
  await local().clear();
  await globalThis.chrome.storage.session.clear();
}

export async function makeBackup() {
  const { profile, settings, cv } = await loadAll();
  return JSON.stringify({ app: BACKUP, version: 1, profile, settings: { ...settings, ai: { ...settings.ai, key: '' } }, cv }, null, 2);
}

export async function restoreBackup(text) {
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    // Reported below with every other file that is not a backup.
  }
  if (data?.app !== BACKUP) throw new Error('This is not a FlexHunter helper backup.');
  const current = (await loadAll()).settings.ai;
  const settings = asSettings(data.settings);
  // A backup must not be able to point the key saved here at a different service.
  const sameService = settings.ai.kind === current.kind && settings.ai.baseUrl === current.baseUrl;
  await saveProfile(data.profile);
  await saveSettings({ ...settings, ai: { ...settings.ai, key: sameService ? current.key : '' } });
  await saveCv(data.cv ?? null);
}
