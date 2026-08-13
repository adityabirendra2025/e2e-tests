import { test, expect } from '../../fixtures/test';
import { HrPage } from '../../pages/HrPage';
import { api } from '../../fixtures/api';

test('hiring a teacher into a subject already taught by someone else still converts them to JOINED', async ({ page }) => {
  const subjects = await api.listSubjects();
  const subject = subjects[0];
  if (!subject) throw new Error('No subjects in the tenant — check seed data.');
  const teachers = await api.listTeachers();
  const otherTeacher = teachers[0];
  if (!otherTeacher) throw new Error('No JOINED teacher in the tenant — check seed data.');

  // "Subject already assigned to another teacher" — the reproduction condition from the bug report.
  await api.setSubjectTeachers(subject.id, [otherTeacher.id]);

  const applicantName = `E2E Repro ${Date.now()}`;
  const application = await api.createRecruitmentApplication({
    position: 'Subject Teacher',
    department: 'Academic',
    applicantName,
    email: `e2e.${Date.now()}@example.com`,
    phone: '9000000002',
    experienceYears: 2,
    qualification: 'M.Sc',
  });
  await api.advanceRecruitmentToOfferSent(application.id);

  const hr = new HrPage(page);
  await hr.goto();
  await hr.openTab('Staff Applications');
  await expect(hr.applicationRow(applicantName)).toBeVisible();

  await hr.hire(applicantName);
  await expect(hr.dialog()).toBeVisible();
  await hr.selectSubjectToTeach(subject.name);
  await hr.fillHireRequiredFields({ joiningDate: api.todayIso(), basicSalary: 40000 });
  await hr.confirmHire();

  // Pre-fix this 500s (Hibernate flush-order bug in setForSubject — delete-then-insert on the
  // same subject/staff pair racing within one transaction) and the dialog stays open with
  // submitError set. Post-fix it converts cleanly.
  await expect(hr.dialog()).toBeHidden({ timeout: 10000 });

  const assignments = await api.listSubjectTeacherAssignments();
  const assignedStaffIds = assignments.filter((a) => a.subjectId === subject.id).map((a) => a.staffId);
  expect(assignedStaffIds).toContain(otherTeacher.id);
  expect(assignedStaffIds).toContain(application.id);
});
