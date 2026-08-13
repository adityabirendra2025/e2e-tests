import { test, expect } from '../../fixtures/test';
import { AttendancePage } from '../../pages/AttendancePage';
import { api } from '../../fixtures/api';

/**
 * The locked-row correction flow built this session: a saved row shows a
 * read-only badge + pencil; the pencil unlocks it; Save stays disabled until
 * the status actually changes; confirming shows the exact "from X to Y"
 * message and re-locks the row with the new value.
 *
 * API-seeds a known status first (rather than relying on whatever a prior
 * spec left behind) so this test deterministically starts from "locked".
 */
test('editing an already-submitted row requires unlock, a real change, and confirmation', async ({ page }) => {
  const section = await api.findClassSectionByName('Class 1-A');
  const [student] = (await api.listStudents()).filter((s) => s.currentClassSectionId === section.id);
  if (!student) throw new Error('Expected at least one student in Class 1-A from the seed data.');
  const studentName = `${student.firstName} ${student.lastName}`;

  await api.bulkUpsertAttendance([
    { studentId: student.id, classSectionId: section.id, date: api.todayIso(), statusTypeId: 'PRESENT' },
  ]);

  const attendance = new AttendancePage(page);
  await attendance.goto();
  await attendance.openTab('Mark Attendance');
  await attendance.selectClass('Class 1-A');

  const row = attendance.rowFor(studentName);
  await expect(row).toContainText('Present');
  await expect(row.getByRole('button', { name: `Edit ${studentName}'s attendance` })).toBeVisible();

  // Unlock, then re-pick the SAME status — Save must stay disabled with nothing to confirm.
  await row.getByRole('button', { name: `Edit ${studentName}'s attendance` }).click();
  await row.getByRole('button', { name: 'Present', exact: true }).click();
  await expect(row.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();

  // Now pick a genuinely different status — Save enables, and confirming shows the exact change.
  await row.getByRole('button', { name: 'Late', exact: true }).click();
  await expect(row.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
  await row.getByRole('button', { name: 'Save', exact: true }).click();

  const dialog = attendance.confirmDialog();
  await expect(dialog).toContainText(`Change ${studentName}'s attendance`);
  await expect(dialog).toContainText('from Present to Late');

  await attendance.confirmUpdate();

  await expect(row).toContainText('Late');
  await expect(row.getByRole('button', { name: `Edit ${studentName}'s attendance` })).toBeVisible();
});
