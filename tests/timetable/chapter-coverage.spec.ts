import { test, expect } from '../../fixtures/test';
import { TimetablePage } from '../../pages/TimetablePage';
import { api } from '../../fixtures/api';

const CHAPTER_TITLE = 'E2E Test Chapter';

test('a chapter coverage entry can be added, edited, and deleted', async ({ page }) => {
  const section = await api.findClassSectionByName('Class 1-A');
  const subjects = await api.listSubjects();
  const subject = subjects.find((s) => s.name === 'Mathematics') ?? subjects[0];
  if (!subject) throw new Error('No subjects in the tenant — check seed data.');
  const unit = await api.ensureSyllabusUnit(subject.id, CHAPTER_TITLE);
  const [period] = await api.listPeriods();
  if (!period) throw new Error('No period definitions in the tenant — check seed data.');

  // Best-effort pre-clean: remove any leftover entry against this chapter from a prior failed run.
  for (const entry of await api.listChapterCoverage(section.id)) {
    if (entry.syllabusUnitId === unit.id) await api.deleteChapterCoverageEntry(entry.id);
  }

  const timetable = new TimetablePage(page);
  await timetable.goto();
  await timetable.openTopTab('Chapter Coverage & Planning');
  await timetable.openCoverageSubTab('Chapter Schedule');

  await timetable.openAddEntryDialog();
  await timetable.fillCoverageEntryDialog({
    classSectionId: section.id,
    subjectId: subject.id,
    syllabusUnitId: unit.id,
    date: api.todayIso(),
    periodId: period.id,
  });
  await timetable.submitCoverageEntry(false);

  const row = timetable.coverageRow(CHAPTER_TITLE);
  await expect(row).toBeVisible();
  await expect(row).toContainText('Planned'); // default status on create

  await row.getByRole('button', { name: 'Edit entry' }).click();
  await timetable.selectInDialog('Status', 'Completed');
  await timetable.submitCoverageEntry(true);
  await expect(row).toContainText('Completed');

  await row.getByRole('button', { name: 'Delete entry' }).click();
  await expect(page.getByRole('dialog')).toContainText('cannot be undone');
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(timetable.coverageRow(CHAPTER_TITLE)).toHaveCount(0);
});
