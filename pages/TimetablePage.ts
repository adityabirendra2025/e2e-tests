import type { Locator, Page } from '@playwright/test';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Finds a <label>-wrapped control by the START of its label text, not getByLabel's exact/substring
 * matching on the label's full computed accessible name. Two problems that combines a fix for:
 *   1. A <label> wrapping a <select> has its accessible name grow to include every <option>'s text
 *      once they load ("ClassClass 1-AClass 1-B…") — exact:true only matches in the brief window
 *      before options populate, which is a race, not a real match.
 *   2. Plain substring matching (no exact) fixes (1) but re-collides on fields whose names share a
 *      prefix, e.g. "Class" also matching "Next Class Plan" elsewhere in the same dialog.
 * Anchoring to the start of the text solves both: stable regardless of option-loading state, and
 * "Class" no longer matches "Next Class Plan" (which starts with "Next", not "Class").
 */
function labelledControl(scope: Locator, startsWith: string): Locator {
  const escaped = startsWith.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return scope.locator('label').filter({ hasText: new RegExp(`^${escaped}`) }).locator('select, input, textarea');
}

/**
 * Locators/actions for the Timetable feature (Class Timetable + Chapter
 * Coverage & Planning). No assertions here — specs do the asserting.
 */
export class TimetablePage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto('/timetable');
  }

  async openTopTab(label: 'Class Timetable' | 'Chapter Coverage & Planning') {
    await this.page.getByRole('button', { name: label, exact: true }).click();
  }

  async openCoverageSubTab(label: 'Chapter Coverage' | 'Chapter Schedule') {
    await this.page.getByRole('button', { name: label, exact: true }).click();
  }

  async selectClass(displayName: string) {
    await labelledControl(this.page.locator('body'), 'Select Class').selectOption({ label: displayName });
  }

  /** The grid cell button for a given period's start time ("08:00") and day name ("Monday"). */
  async openCell(periodStartTime: string, day: string) {
    const dayIndex = DAYS.indexOf(day);
    if (dayIndex === -1) throw new Error(`Unknown day '${day}' — expected one of ${DAYS.join(', ')}`);
    const row = this.page.locator('tbody tr', { hasText: periodStartTime });
    // +1: the row's first <td> is the Time column, not a day.
    await row.locator('td').nth(dayIndex + 1).locator('button').click();
  }

  slotDialog() {
    return this.page.getByRole('dialog');
  }

  /**
   * Fills the Add/Edit Slot dialog by option value (the ids), not visible label text — room
   * option labels vary by usageType suffix and aren't worth matching fragile-ly when the ids
   * are already known from API setup.
   */
  async fillSlotDialog(input: { subjectId: number; staffId?: number; roomId?: number }) {
    const dialog = this.slotDialog();
    await dialog.locator('select').nth(0).selectOption(String(input.subjectId));
    if (input.staffId) await dialog.locator('select').nth(1).selectOption(String(input.staffId));
    if (input.roomId) await dialog.locator('select').nth(2).selectOption(String(input.roomId));
  }

  async saveSlotDialog() {
    await this.slotDialog().getByRole('button', { name: 'Save Changes' }).click();
  }

  slotDialogError() {
    return this.slotDialog().locator('p.text-destructive');
  }

  async closeSlotDialog() {
    await this.slotDialog().getByRole('button', { name: 'Cancel' }).click();
  }

  // ── Chapter Coverage & Planning — Chapter Schedule sub-tab ─────────────────
  // (AddChapterCoverageEntryDialog wraps each control in a <label> too — same labelledControl()
  // helper as selectClass() above, scoped to the dialog to also avoid the page's own filter bar,
  // which has a same-prefixed "Class" control outside it.)

  async openAddEntryDialog() {
    await this.page.getByRole('button', { name: 'Add Entry' }).click();
  }

  async fillCoverageEntryDialog(input: {
    classSectionId: number;
    subjectId: number;
    syllabusUnitId: number;
    date: string;
    periodId: number;
  }) {
    const dialog = this.slotDialog();
    await labelledControl(dialog, 'Class').selectOption(String(input.classSectionId));
    await labelledControl(dialog, 'Subject').selectOption(String(input.subjectId));
    await labelledControl(dialog, 'Chapter').selectOption(String(input.syllabusUnitId));
    await labelledControl(dialog, 'Date').fill(input.date);
    await labelledControl(dialog, 'Period').selectOption(String(input.periodId));
  }

  async selectInDialog(labelStartsWith: string, optionLabel: string) {
    await labelledControl(this.slotDialog(), labelStartsWith).selectOption({ label: optionLabel });
  }

  async submitCoverageEntry(isEditing: boolean) {
    await this.slotDialog()
      .getByRole('button', { name: isEditing ? 'Save Changes' : 'Add Entry' })
      .click();
  }

  coverageRow(chapterTitle: string) {
    return this.page.locator('tbody tr', { hasText: chapterTitle });
  }
}
