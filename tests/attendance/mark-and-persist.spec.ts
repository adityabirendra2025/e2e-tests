import { test, expect } from '../../fixtures/test';
import { AttendancePage } from '../../pages/AttendancePage';

/**
 * Proves attendance is server-backed, not the old localStorage mock: mark a
 * student, save, reload the page (clearing localStorage first so a stale
 * blob can't produce a false pass), and confirm the mark survived.
 *
 * Uses AttendancePage.setAndSaveStatus(), which picks whichever save path the
 * row's current state calls for — the per-row pencil/confirm flow if it's
 * already locked, or the whole-roster Save Attendance button if it's still
 * open. That deliberate choice (see the method's own doc comment) is what
 * makes this spec safely re-runnable on the same day regardless of what a
 * prior run left behind. The per-row flow itself is asserted in detail in
 * locked-row-edit.spec.ts — this spec only cares that the value persists.
 */
test('marking attendance persists across a reload', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());

  const attendance = new AttendancePage(page);
  await attendance.goto();
  await attendance.openTab('Mark Attendance');
  await attendance.selectClass('Class 1-A');

  // The bulk-upsert save is idempotent, so this doesn't need to detect or toggle any prior
  // state — setting the same target value on a re-run and re-asserting it is just as valid a
  // persistence proof as setting it the first time.
  const target = 'Absent';
  const row = attendance.rowFor('Sneha Reddy');

  await attendance.setAndSaveStatus('Sneha Reddy', target);

  // The row is locked (read-only badge + pencil) once the redux store has the saved record —
  // waiting on that is the save's real completion signal.
  await expect(row.getByRole('button', { name: "Edit Sneha Reddy's attendance" })).toBeVisible();
  await expect(row).toContainText(target);

  await page.reload();
  await attendance.openTab('Mark Attendance');
  await attendance.selectClass('Class 1-A');

  await expect(attendance.rowFor('Sneha Reddy')).toContainText(target);
});
