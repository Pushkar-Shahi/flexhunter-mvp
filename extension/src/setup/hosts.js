import { LOCAL_URL } from '../lib/ai';

// A Chrome site permission covers a whole host; it cannot name a port.
export function hostPattern(baseUrl) {
  const { protocol, hostname } = new URL(baseUrl || LOCAL_URL);
  return `${protocol}//${hostname}/*`;
}
