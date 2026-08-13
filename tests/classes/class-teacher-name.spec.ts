import { test, expect } from '../../fixtures/test';
import { ClassesPage } from '../../pages/ClassesPage';
import { api } from '../../fixtures/api';

test('the manage-classes sub-tab is labelled "Classes", not "Create Class"', async ({ page }) => {
  const classes = new ClassesPage(page);
  await classes.goto();
  await classes.openManageTab();
  await expect(classes.subTabBar().getByRole('button', { name: 'Classes', exact: true })).toBeVisible();
  await expect(classes.subTabBar().getByRole('button', { name: 'Create Class', exact: true })).toHaveCount(0);
});

test('the Classes list shows the class teacher\'s name, not their raw staff id', async ({ page }) => {
  const teachers = await api.listTeachers();
  const teacher = teachers[0];
  if (!teacher) throw new Error('No JOINED teacher in the tenant — check seed data.');
  const academicYears = await api.listAcademicYears();
  const year = academicYears.find((y) => y.status === 'CURRENT') ?? academicYears[0];
  if (!year) throw new Error('No academic year in the tenant — check seed data.');

  const section = await api.createClassSection({
    className: `E2E-${Date.now()}`,
    section: 'Z',
    academicYearId: year.id,
    capacity: 30,
    classTeacherId: teacher.id,
  });

  try {
    const classes = new ClassesPage(page);
    await classes.goto();
    await classes.openManageTab();
    await classes.openSubTab('Classes');
    await classes.searchClasses(section.className);

    const row = classes.classRow(`${section.className}-${section.section}`);
    await expect(row).toBeVisible();
    // Column order per entities/class-section/columns.tsx: Class, Students, Room, Class Teacher, Status, Actions.
    const teacherCell = row.locator('td').nth(3);
    await expect(teacherCell).toHaveText(teacher.applicantName);
  } finally {
    await api.deleteClassSection(section.id);
  }
});
