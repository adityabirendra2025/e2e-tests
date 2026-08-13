import { test as base, expect } from '@playwright/test';

/**
 * Known-benign console noise. Every entry here should be added deliberately,
 * with a comment saying *why* it's safe to ignore — this list is not a
 * dumping ground for suppressing real findings. Empty until something
 * concrete earns a place here.
 *
 * Note this can't distinguish "an HTTP error the app already handles
 * gracefully" from "a genuine unhandled failure" by message text alone —
 * both log as the same generic "Failed to load resource: the server
 * responded with a status of NNN ()". A test that deliberately provokes an
 * error response (e.g. asserting a 409 conflict is rejected) should call
 * `consoleGuard.allowed = true` instead of adding a pattern here — that
 * keeps the exemption scoped to the one test that actually expects it,
 * rather than silencing that status code suite-wide.
 */
const ALLOWLIST: RegExp[] = [];

function isAllowed(message: string): boolean {
  return ALLOWLIST.some((pattern) => pattern.test(message));
}

interface ConsoleGuard {
  allowed: boolean;
}

/**
 * Extended `test` that fails automatically if the page logs a console error
 * or an uncaught exception during the test — the same "console errors: none"
 * check every manual verification this session ended with, made automatic.
 */
export const test = base.extend<{ consoleGuard: ConsoleGuard }>({
  consoleGuard: async ({}, use) => {
    await use({ allowed: false });
  },

  page: async ({ page, consoleGuard }, use) => {
    const errors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error' && !isAllowed(msg.text())) errors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      if (!isAllowed(err.message)) errors.push(`pageerror: ${err.message}`);
    });

    await use(page);

    if (!consoleGuard.allowed) {
      expect(errors, `Unexpected console errors:\n${errors.join('\n')}`).toEqual([]);
    }
  },
});

export { expect };
