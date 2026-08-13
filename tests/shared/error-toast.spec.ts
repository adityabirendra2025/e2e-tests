import { test, expect } from '../../fixtures/test';
import { ClassesPage } from '../../pages/ClassesPage';
import { api } from '../../fixtures/api';

test('a 4xx backend error surfaces as an error toast with the backend\'s message', async ({ page, consoleGuard }) => {
  // This deliberately provokes a 409 from master-data-service — the network error it logs to the
  // console is expected, not a genuine unhandled failure. See fixtures/test.ts.
  consoleGuard.allowed = true;

  const roomNumber = `E2D-${Date.now().toString(36)}`;
  const existing = await api.createRoom({ roomNumber, name: 'E2E Original Room', capacity: 20, type: 'CLASSROOM' });

  try {
    const classes = new ClassesPage(page);
    await classes.goto();
    await classes.openManageTab();
    await classes.openSubTab('Rooms');
    await classes.openAddRoomDialog();
    await expect(classes.dialog()).toBeVisible();

    await classes.fillRoomForm({ roomNumber, name: 'E2E Duplicate Room', capacity: 25 });
    await classes.submitRoomForm();

    // CSS locator, not getByRole('alert') — Radix's Dialog marks everything outside its own
    // portal aria-hidden while open (this toast fires with the Create Room dialog still open,
    // since the failed submit intentionally leaves it open to fix), which correctly excludes it
    // from role-based queries even though it's visually on screen. Real screen-reader users hit
    // the same limitation; out of scope for this fix.
    const toast = page.locator('[data-testid="toast"][data-variant="error"]').filter({ hasText: 'already exists' });
    await expect(toast).toBeVisible({ timeout: 10000 });
    await expect(toast).toContainText(roomNumber);

    await classes.closeDialog();
  } finally {
    await api.deleteRoom(existing.id);
  }
});
