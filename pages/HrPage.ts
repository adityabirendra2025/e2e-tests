import type { Locator, Page } from '@playwright/test';

/**
 * Locators/actions for the HR & Payroll page's Staff Applications tab and the
 * Hire (AddEmployeeDialog) flow. No assertions here — specs do the asserting.
 */
export class HrPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto('/hr-payroll');
  }

  async openTab(label: 'HR & Payroll' | 'Staff Profiles & Appraisals' | 'Attendance' | 'Designations' | 'Staff Applications') {
    await this.page.getByRole('button', { name: label, exact: true }).click();
  }

  applicationRow(applicantName: string): Locator {
    return this.page.locator('tbody tr', { hasText: applicantName });
  }

  async hire(applicantName: string) {
    await this.applicationRow(applicantName).getByRole('button', { name: 'Hire applicant' }).click();
  }

  dialog(): Locator {
    return this.page.getByRole('dialog');
  }

  /** Raw `<label><input type="checkbox"/>{name}</label>` markup (not a shared-ui FormField) — nested locator works here. */
  async selectSubjectToTeach(subjectName: string) {
    await this.dialog().locator('label', { hasText: subjectName }).locator('input[type="checkbox"]').check();
  }

  /**
   * "Joining Date" / "Basic Salary" are shared-ui <FormField>s — FormLabel uses htmlFor/id
   * association, not DOM nesting, so getByLabel() is required (label.locator('input') finds
   * nothing since the input isn't a descendant of the label there).
   */
  async fillHireRequiredFields(input: { joiningDate: string; basicSalary: number }) {
    const dialog = this.dialog();
    await dialog.getByLabel('Joining Date').fill(input.joiningDate);
    await dialog.getByLabel('Basic Salary').fill(String(input.basicSalary));
  }

  async confirmHire() {
    await this.dialog().getByRole('button', { name: 'Confirm & Mark Joined' }).click();
  }

  submitError(): Locator {
    return this.dialog().locator('p.text-destructive');
  }
}
