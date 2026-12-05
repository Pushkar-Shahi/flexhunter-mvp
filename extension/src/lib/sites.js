// Sites the helper stays off: LinkedIn bars extensions that automate it; Internshala's terms are unread.
const BLOCKED = [['linkedin.com', 'LinkedIn'], ['internshala.com', 'Internshala']];

export function blockedSite(url) {
  let host;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  const hit = BLOCKED.find(([domain]) => host === domain || host.endsWith(`.${domain}`));
  return hit ? hit[1] : null;
}
