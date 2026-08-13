import { test, expect } from '../../fixtures/test';
import { TimetablePage } from '../../pages/TimetablePage';
import { api } from '../../fixtures/api';

test('booking the same teacher twice at the same day/period is rejected inline', async ({ page, consoleGuard }) => {
  const classA = await api.findClassSectionByName('Class 1-A');
  const classB = await api.findClassSectionByName('Class 1-B');
  const subjects = await api.listSubjects();
  const subject = subjects[0];
  if (!subject) throw new Error('No subjects in the tenant — check seed data.');
  const [period] = await api.listPeriods();
  if (!period) throw new Error('No period definitions in the tenant — check seed data.');
  const [teacher] = await api.listTeachers();
  if (!teacher) throw new Error('No JOINED teacher in the tenant — check admission-service seed data.');

  await api.clearClassTimetable(classA.id);
  await api.clearClassTimetable(classB.id);

  // Book the teacher into class A directly via API — the UI-driven part of this test is about
  // observing the *rejection*, not re-proving the happy path (that's class-timetable.spec.ts).
  await api.upsertTimetableSlot({
    classSectionId: classA.id,
    day: 'MON',
    periodId: period.id,
    subjectId: subject.id,
    staffId: teacher.id,
  });

  const timetable = new TimetablePage(page);
  await timetable.goto();
  await timetable.openTopTab('Class Timetable');
  await timetable.selectClass('Class 1-B');

  await timetable.openCell(period.startTime, 'Monday');
  await timetable.fillSlotDialog({ subjectId: subject.id, staffId: teacher.id });
  // The browser logs the resulting 409 as a console error regardless of the app handling it
  // gracefully (which is exactly what this test is about to assert) — that's expected here, not
  // a defect, so it shouldn't trip the same guard a genuinely unhandled failure would.
  consoleGuard.allowed = true;
  await timetable.saveSlotDialog();

  // Rejected — dialog stays open with the backend's conflict message, not silently saved.
  await expect(timetable.slotDialog()).toBeVisible();
  await expect(timetable.slotDialogError()).toContainText('already teaching');

  await timetable.closeSlotDialog();
  const cellB = page.locator('tbody tr', { hasText: period.startTime }).locator('td').nth(1); // Monday
  await expect(cellB).not.toContainText(subject.name);
});
