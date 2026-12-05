// Injected into the page on each icon click; a second injection must do nothing.
import { createPageHandler } from './handler';

if (!globalThis.__flexhunter) {
  globalThis.__flexhunter = true;
  const handle = createPageHandler(document);
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    const answer = handle(message);
    if (answer) reply(answer);
  });
}
