import { test, expect } from '../../fixtures/test';
import { ClassesPage } from '../../pages/ClassesPage';
import { api } from '../../fixtures/api';

test('promoting the secondary teacher to primary clears the secondary slot instead of auto-picking someone else', async ({
  page,
}) => {
  const stamp = Date.now();
  const primary = await api.createAndJoinTeacher(`E2E Primary ${stamp}`);
  const secondary = await api.createAndJoinTeacher(`E2E Secondary ${stamp}`);
  const academicYears = await api.listAcademicYears();
  const year = academicYears.find((y) => y.status === 'CURRENT') ?? academicYears[0];
  if (!year) throw new Error('No academic year in the tenant — check seed data.');

  const className = `E2ESec${stamp}`;
  const section = await api.createClassSection({
    className,
    section: 'A',
    academicYearId: year.id,
    capacity: 30,
    classTeacherId: primary.id,
  });
  await api.setClassSectionCoTeacher(section.id, secondary.id);

  try {
    const classes = new ClassesPage(page);
    await classes.goto();
    await classes.openManageTab();
    await classes.openSubTab('Assign Class Teacher');

    const row = classes.assignRow(className, 'A');
    await expect(row).toBeVisible();

    // Promote the current secondary teacher to primary.
    await classes.assignPrimaryTeacher(row, secondary.id);

    // Expected: the secondary slot is cleared and offers "Add second teacher" again — not a
    // <select> silently pointing at some other teacher because its bound value (still the old
    // secondary's id) no longer matches any <option> once that id becomes unavailable as a choice.
    await expect(row.getByRole('button', { name: 'Add second teacher' })).toBeVisible({ timeout: 10000 });

    const coTeachers = await api.listClassSectionCoTeachers();
    const stillSet = coTeachers.find((c) => c.classSectionId === section.id);
    expect(stillSet, 'Co-teacher should be cleared server-side, not just visually').toBeUndefined();
  } finally {
    await api.deleteClassSection(section.id);
  }
});
