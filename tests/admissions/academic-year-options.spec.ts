import { test, expect } from '../../fixtures/test';
import { AdmissionsPage } from '../../pages/AdmissionsPage';
import { api } from '../../fixtures/api';

test('new admission form only offers current/upcoming academic years, never archived ones', async ({ page }) => {
  const academicYears = await api.listAcademicYears();
  const archived = academicYears.filter((y) => y.status === 'ARCHIVED');
  const offerable = academicYears.filter((y) => y.status === 'CURRENT' || y.status === 'UPCOMING');
  if (archived.length === 0) throw new Error('No ARCHIVED academic year in the tenant — check seed data.');
  if (offerable.length === 0) throw new Error('No CURRENT/UPCOMING academic year in the tenant — check seed data.');

  const admissions = new AdmissionsPage(page);
  await admissions.goto();
  await admissions.openNewAdmissionDialog();
  await expect(admissions.dialog()).toBeVisible();
  await admissions.goToAcademicStep();
  await expect(admissions.academicYearSelect()).toBeVisible();

  const optionLabels = await admissions.academicYearOptionLabels();

  for (const year of archived) {
    expect(optionLabels, `Archived year '${year.name}' must not be selectable`).not.toContain(year.name);
  }
  for (const year of offerable) {
    expect(optionLabels, `Current/upcoming year '${year.name}' should be selectable`).toContain(year.name);
  }
});
