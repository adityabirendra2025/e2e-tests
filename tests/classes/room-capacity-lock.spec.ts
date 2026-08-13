import { test, expect } from '../../fixtures/test';
import { ClassesPage } from '../../pages/ClassesPage';
import { api } from '../../fixtures/api';

test('selecting a room in Create Class locks capacity to that room\'s capacity', async ({ page }) => {
  const roomNumber = `E2E-${Date.now()}`;
  const room = await api.createRoom({ roomNumber, name: 'E2E Capacity Room', capacity: 42, type: 'CLASSROOM' });

  try {
    const classes = new ClassesPage(page);
    await classes.goto();
    await classes.openManageTab();
    await classes.openSubTab('Classes');
    await classes.openAddNewClassDialog();
    await expect(classes.dialog()).toBeVisible();

    await classes.fillCreateClassForm({ className: 'E2E Cap', section: 'X', capacity: 10 });
    await classes.selectRoom(roomNumber);

    await expect(classes.capacityInput()).toHaveValue('42');
    await expect(classes.capacityInput()).toBeDisabled();

    await classes.closeDialog();
  } finally {
    await api.deleteRoom(room.id);
  }
});
