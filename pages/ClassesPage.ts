import type { Locator, Page } from '@playwright/test';

/**
 * Locators/actions for the Class Management page: the "Classes" view tab plus
 * the "Add/Manage Classes" tab's Rooms / Classes (class list + create) /
 * Assign Class Teacher sub-tabs. No assertions here — specs do the asserting.
 *
 * The top-level tab bar is targeted by position, not label text, since it's
 * ambiguous once inside the manage tab (see subTabBar()).
 */
export class ClassesPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto('/classes');
  }

  private topTabBar(): Locator {
    return this.page.locator('div.border-b.pb-2').first();
  }

  async openManageTab() {
    await this.topTabBar().getByRole('button').nth(1).click();
  }

  /**
   * Scoped to the LAST `div.border-b.pb-2` on the page, not the first — once inside the manage
   * tab there are two such tab bars (the page's own "Classes"/"Add/Manage Classes" bar, plus
   * ManageClassesTab's own Rooms/Classes/Assign Class Teacher bar), and the sub-tab bar renders
   * second in DOM order. An unscoped lookup would collide with the page-level "Classes" tab.
   */
  subTabBar(): Locator {
    return this.page.locator('div.border-b.pb-2').last();
  }

  async openSubTab(label: 'Rooms' | 'Classes' | 'Assign Class Teacher') {
    await this.subTabBar().getByRole('button', { name: label, exact: true }).click();
  }

  async openAddNewClassDialog() {
    await this.page.getByRole('button', { name: 'Add New Class', exact: true }).click();
  }

  dialog(): Locator {
    return this.page.getByRole('dialog');
  }

  // ClassSectionForm's fields are all shared-ui <FormField>s — FormLabel uses htmlFor/id
  // association, not DOM nesting, so getByLabel() is required here (label.locator('input')
  // finds nothing since the input isn't a descendant of the label).
  async fillCreateClassForm(input: { className: string; section: string; capacity?: number }) {
    const dialog = this.dialog();
    await dialog.getByLabel('Class name').fill(input.className);
    await dialog.getByLabel('Section').fill(input.section);
    if (input.capacity !== undefined) {
      await dialog.getByLabel('Capacity').fill(String(input.capacity));
    }
  }

  capacityInput(): Locator {
    return this.dialog().getByLabel('Capacity');
  }

  roomSelect(): Locator {
    return this.dialog().getByLabel('Room');
  }

  classTeacherSelect(): Locator {
    return this.dialog().getByLabel('Class teacher');
  }

  /** Room <option> values are the room number itself (ClassSectionForm.tsx) — select by value directly. */
  async selectRoom(roomNumber: string) {
    await this.roomSelect().selectOption(roomNumber);
  }

  async submitCreateClass() {
    await this.dialog().getByRole('button', { name: /Create class|Saving/ }).click();
  }

  async closeDialog() {
    await this.page.keyboard.press('Escape');
  }

  // ── Rooms sub-tab ────────────────────────────────────────────────────────

  async openAddRoomDialog() {
    await this.page.getByRole('button', { name: 'Add Room', exact: true }).click();
  }

  async fillRoomForm(input: { roomNumber: string; name: string; capacity: number }) {
    const dialog = this.dialog();
    await dialog.getByLabel('Room number').fill(input.roomNumber);
    await dialog.getByLabel('Name').fill(input.name);
    await dialog.getByLabel('Capacity').fill(String(input.capacity));
  }

  async submitRoomForm() {
    await this.dialog().getByRole('button', { name: /Create room|Saving/ }).click();
  }

  /**
   * Class-section deletion is a soft-delete (isActive: false) — prior spec runs leave the
   * tenant with more sections than the table's pageSize, so a freshly created row isn't
   * reliably on page 1. Filters via the sub-tab's own Search box (raw `<label><input/></label>`
   * markup, not a shared-ui FormField — nested locator is correct here).
   */
  async searchClasses(term: string) {
    await this.page.locator('label', { hasText: 'Search' }).locator('input').fill(term);
  }

  /** Row in the Classes sub-tab's table, by display name ("10-A"). */
  classRow(displayName: string): Locator {
    return this.page.locator('tbody tr', { hasText: displayName });
  }

  /** Row in the Assign Class Teacher table — matched by class+section text (e.g. "10" and "A" both present). */
  assignRow(className: string, section: string): Locator {
    return this.page.locator('tbody tr').filter({ hasText: className }).filter({ hasText: section });
  }

  async assignPrimaryTeacher(row: Locator, staffId: number) {
    await row.locator('select').first().selectOption(String(staffId));
  }

  async addSecondTeacher(row: Locator, staffId: number) {
    await row.getByRole('button', { name: 'Add second teacher' }).click();
    await row.locator('select').nth(1).selectOption(String(staffId));
  }

  secondTeacherSelect(row: Locator): Locator {
    return row.locator('select').nth(1);
  }
}
