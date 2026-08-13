import { test, expect } from '../../fixtures/test';
import { AttendancePage } from '../../pages/AttendancePage';

/**
 * Regression test for a UTC-vs-local-timezone bug: every "today" calculation in the attendance
 * feature used to go through `Date#toISOString().slice(0, 10)`, which is UTC. In any timezone
 * ahead of UTC (IST is UTC+5:30), the UTC calendar day is still yesterday for the first ~5.5
 * hours of the local day — so "today" silently computed as yesterday between local midnight and
 * ~05:30. Fixed in apps/admin/src/shared/lib/dateIso.ts (local getFullYear/getMonth/getDate).
 *
 * The bug only reproduces in that narrow real-world window, so a test relying on the actual
 * wall clock only catches it by luck of timing (which is exactly how it was first found here).
 * Faking the browser's timezone and clock makes the repro deterministic regardless of when the
 * suite runs.
 */
test.use({ timezoneId: 'Asia/Kolkata' });

test('Mark Attendance shows the correct local date just after local midnight IST', async ({ page }) => {
  // 00:30 IST on Aug 15 is 18:30 UTC on Aug 14 — the exact window where the old UTC-based
  // helpers would have reported "today" as Aug 14 instead of Aug 15.
  await page.clock.setFixedTime(new Date('2026-08-15T00:30:00+05:30'));

  const attendance = new AttendancePage(page);
  await attendance.goto();
  await attendance.openTab('Mark Attendance');

  await expect(page.getByText('Aug 15, 2026 (today)', { exact: true })).toBeVisible();
  await expect(page.getByText('Aug 14, 2026 (today)', { exact: true })).toHaveCount(0);
});
