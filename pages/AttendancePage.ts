import type { Page } from '@playwright/test';

/**
 * Locators/actions for the Attendance feature. No assertions here — specs do
 * the asserting, this just knows how to drive the UI.
 */
export class AttendancePage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto('/attendance');
  }

  async openTab(label: 'Dashboard' | 'Mark Attendance' | 'Weekly' | 'Monthly' | 'Custom Range' | 'Student View' | 'Settings') {
    await this.page.getByRole('button', { name: label, exact: true }).click();
  }

  rowFor(studentName: string) {
    return this.page.locator('tbody tr', { hasText: studentName });
  }

  async isLocked(studentName: string): Promise<boolean> {
    return (await this.rowFor(studentName).getByRole('button', { name: `Edit ${studentName}'s attendance` }).count()) > 0;
  }

  /** Unlocks a locked row and picks a status, without saving. Only valid to call on a locked row. */
  async editStatusFor(studentName: string, status: string) {
    const row = this.rowFor(studentName);
    await row.getByRole('button', { name: `Edit ${studentName}'s attendance` }).click();
    await row.getByRole('button', { name: status, exact: true }).click();
  }

  /** Picks a status on a never-locked row, without saving. Only valid to call on an open row. */
  async selectStatusFor(studentName: string, status: string) {
    await this.rowFor(studentName).getByRole('button', { name: status, exact: true }).click();
  }

  async saveRow(studentName: string) {
    await this.rowFor(studentName).getByRole('button', { name: 'Save', exact: true }).click();
  }

  async saveWholeRoster() {
    await this.page.getByRole('button', { name: 'Save Attendance' }).click();
  }

  confirmDialog() {
    return this.page.getByRole('dialog');
  }

  async confirmUpdate() {
    await this.confirmDialog().getByRole('button', { name: 'Update', exact: true }).click();
  }

  /**
   * Sets a student's status for today and saves it, taking whichever path the row's current
   * state calls for: the per-row pencil/Save/confirm flow if it's already locked, or a plain
   * pick + the page-level Save Attendance button if it's still open. This is the composite a
   * spec should reach for by default — mixing the global Save button with a row that's mid-edit
   * leaves the row visually stuck in edit mode (the global save never clears editingStudentId),
   * so the two lower-level flows above are deliberately not interchangeable.
   */
  async setAndSaveStatus(studentName: string, status: string) {
    if (await this.isLocked(studentName)) {
      await this.editStatusFor(studentName, status);
      const row = this.rowFor(studentName);
      const saveBtn = row.getByRole('button', { name: 'Save', exact: true });
      if (await saveBtn.isEnabled()) {
        await saveBtn.click();
        await this.confirmUpdate();
      } else {
        // Same status re-picked on a re-run — Save is deliberately disabled with nothing to
        // confirm. Back out of edit mode instead of leaving the row stranded open with no way
        // forward, so it ends this call re-locked either way.
        await row.getByRole('button', { name: 'Cancel edit' }).click();
      }
    } else {
      await this.selectStatusFor(studentName, status);
      await this.saveWholeRoster();
    }
  }

  statusBadgeFor(studentName: string) {
    return this.rowFor(studentName).locator('span').first();
  }

  /**
   * NOT getByLabel('Class', { exact: true }) — the <label> wraps the <select>, so its computed
   * accessible name concatenates "Class" with every <option>'s text once they've loaded
   * ("ClassClass 1-AClass 1-B…"), which only matches an exact "Class" query in the brief window
   * before options populate. That's a race, not a fix — this scopes to the label containing
   * "Class" (substring, stable either way) and drills into its child <select> directly.
   */
  async selectClass(displayName: string) {
    await this.page.locator('label', { hasText: 'Class' }).locator('select').selectOption({ label: displayName });
    // Selecting the class (re)triggers fetchAttendanceRecords for that day — whether it fires a
    // fresh request or the class was already the default depends on prior state, so waiting on a
    // specific URL here would sometimes hang. networkidle settles either way and is what actually
    // matters: callers that immediately check isLocked() need the fetch to have landed first, or
    // they'll see the pre-fetch "never marked" state even for a student with a saved record.
    await this.page.waitForLoadState('networkidle');
  }
}
