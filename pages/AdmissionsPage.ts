import type { Locator, Page } from '@playwright/test';

/**
 * Locators/actions for the Admissions feature (student admission wizard).
 * No assertions here — specs do the asserting.
 *
 * Fields here are all built from shared-ui's <Form>/<FormField>/<FormLabel>/<FormControl> —
 * FormLabel uses `htmlFor`/`id` association, not DOM nesting (input is a *sibling* of the
 * label, inside the same FormItem), so `label.locator('input')` finds nothing. getByLabel()
 * resolves the `for`/`id` link correctly and is what every locator below uses instead.
 */
export class AdmissionsPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto('/admissions');
  }

  async openNewAdmissionDialog() {
    await this.page.getByRole('button', { name: 'New Admission', exact: true }).click();
  }

  dialog() {
    return this.page.getByRole('dialog');
  }

  /**
   * Steps through the wizard to the "Academic & Fees" step (index 3), where Academic Year lives.
   * Fills the minimum required fields each step's validation needs to let "Next" proceed —
   * student name/DOB on step 0, and a primary contact (name+phone) on step 1's cross-field refine.
   */
  async goToAcademicStep() {
    const dialog = this.dialog();
    await dialog.getByLabel('First name').fill('E2E');
    await dialog.getByLabel('Last name').fill('Applicant');
    await dialog.getByLabel('Date of birth').fill('2015-01-01');
    await dialog.getByRole('button', { name: 'Next', exact: true }).click();

    // Primary contact defaults to FATHER — the Father section's Name/Phone satisfy the refine.
    await dialog.getByLabel('Name').first().fill('E2E Father');
    await dialog.getByLabel('Phone').first().fill('9000000000');
    await dialog.getByRole('button', { name: 'Next', exact: true }).click();

    await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  }

  academicYearSelect(): Locator {
    return this.dialog().getByLabel('Academic year');
  }

  async academicYearOptionLabels(): Promise<string[]> {
    const options = this.academicYearSelect().locator('option');
    const count = await options.count();
    const labels: string[] = [];
    for (let i = 0; i < count; i++) {
      labels.push((await options.nth(i).textContent())?.trim() ?? '');
    }
    return labels.filter((label) => label && label !== 'Select an academic year');
  }

  async closeDialog() {
    await this.page.keyboard.press('Escape');
  }
}
