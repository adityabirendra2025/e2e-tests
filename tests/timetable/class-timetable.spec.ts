import { test, expect } from '../../fixtures/test';
import { TimetablePage } from '../../pages/TimetablePage';
import { api } from '../../fixtures/api';

test('adding a timetable slot renders it in the grid and survives a reload', async ({ page }) => {
  const section = await api.findClassSectionByName('Class 1-A');
  const subjects = await api.listSubjects();
  const subject = subjects.find((s) => s.name === 'Mathematics') ?? subjects[0];
  if (!subject) throw new Error('No subjects in the tenant — check seed data.');
  const [period] = await api.listPeriods();
  if (!period) throw new Error('No period definitions in the tenant — check seed data.');
  const rooms = await api.listRooms();
  // Room deletion is a soft-delete — other specs' cleanup leaves deactivated rooms in the
  // tenant, and the app's own room pickers only ever offer active ones. rooms[0] alone isn't
  // reliably active once the tenant has accumulated any of that debris.
  const room = rooms.find((r) => r.isActive) ?? rooms[0];
  const teachers = await api.listTeachers();
  const teacher = teachers[0];

  // Deterministic starting point regardless of what a prior run left behind.
  await api.clearClassTimetable(section.id);

  const timetable = new TimetablePage(page);
  await timetable.goto();
  await timetable.openTopTab('Class Timetable');
  await timetable.selectClass('Class 1-A');

  await timetable.openCell(period.startTime, 'Monday');
  await expect(timetable.slotDialog()).toBeVisible();
  await timetable.fillSlotDialog({ subjectId: subject.id, staffId: teacher?.id, roomId: room?.id });
  await timetable.saveSlotDialog();
  await expect(timetable.slotDialog()).toBeHidden();

  const cell = page.locator('tbody tr', { hasText: period.startTime }).locator('td').nth(1); // Monday
  await expect(cell).toContainText(subject.name);
  if (room) await expect(cell).toContainText(room.roomNumber);

  await page.reload();
  await timetable.openTopTab('Class Timetable');
  await timetable.selectClass('Class 1-A');
  await expect(page.locator('tbody tr', { hasText: period.startTime }).locator('td').nth(1)).toContainText(subject.name);
});
