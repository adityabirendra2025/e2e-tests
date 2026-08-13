import { test, expect } from '../../fixtures/test';

/**
 * Every admin route, driven table-style. Each entry just needs to prove the
 * page actually rendered (a page-specific heading) with no console errors —
 * the console-error guard in fixtures/test.ts does the real work. Cheap, and
 * catches broad breakage (a bad import, a crashed lazy chunk, a thrown
 * selector) across the whole app in one pass.
 */
const routes: { path: string; heading: string }[] = [
  { path: '/', heading: 'School Dashboard' },
  { path: '/students', heading: 'Student Management' },
  { path: '/classes', heading: 'Class Management' },
  { path: '/master-data', heading: 'Master Data Management' },
  { path: '/admissions', heading: 'Admission Management' },
  { path: '/hr-payroll', heading: 'HR & Payroll' },
  { path: '/subjects', heading: 'Subjects' },
  { path: '/timetable', heading: 'Timetable Management' },
  { path: '/attendance', heading: 'Attendance' },
  { path: '/exams', heading: 'Exams & Results' },
  { path: '/user-guide', heading: 'User Guide' },
];

for (const { path, heading } of routes) {
  test(`${path || '/'} renders cleanly`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
  });
}
