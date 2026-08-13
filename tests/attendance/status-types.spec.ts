import { test, expect } from '../../fixtures/test';
import { AttendancePage } from '../../pages/AttendancePage';
import { api } from '../../fixtures/api';

const NAME = 'E2E On Duty';
const ID = 'E2E_ON_DUTY'; // matches the backend's slugify(name) — see AttendanceStatusTypeServiceImpl

test('a custom status type can be added, used, and deleted, while Present/Absent stay protected', async ({ page }) => {
  // Best-effort pre-clean so this is deterministic across re-runs regardless of how a prior
  // run ended (including a prior run that failed partway through).
  await api.deleteAttendanceStatusType(ID).catch(() => {});

  const attendance = new AttendancePage(page);
  await attendance.goto();
  await attendance.openTab('Settings');

  await page.getByRole('button', { name: 'Add Status Type' }).click();
  const dialog = attendance.confirmDialog();
  await dialog.getByLabel('Name').fill(NAME);
  await dialog.getByRole('button', { name: 'Add Status Type' }).click();

  const settingsRow = page.locator('tbody tr', { hasText: NAME });
  await expect(settingsRow).toBeVisible();

  // It should now be selectable on Mark Attendance too — same status-type list, fetched fresh.
  await attendance.openTab('Mark Attendance');
  await attendance.selectClass('Class 1-A');
  const firstRow = page.locator('tbody tr').first();
  const editBtn = firstRow.getByRole('button', { name: /^Edit .+'s attendance$/ });
  if (await editBtn.count()) await editBtn.click();
  await expect(firstRow.getByRole('button', { name: NAME, exact: true })).toBeVisible();

  // Delete it again — confirm dialog, then gone from the table.
  await attendance.openTab('Settings');
  await page.getByRole('button', { name: `Delete ${NAME}` }).click();
  await expect(attendance.confirmDialog()).toContainText('Delete status type');
  await attendance.confirmDialog().getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(settingsRow).toHaveCount(0);

  // Present/Absent are the isDefault-protected pair — no delete control at all.
  await expect(page.getByRole('button', { name: 'Delete Present' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete Absent' })).toHaveCount(0);
});
