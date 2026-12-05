import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  // The PDF tests run without a page.
  if (!globalThis.document) return;
  cleanup();
  document.body.innerHTML = '';
});
