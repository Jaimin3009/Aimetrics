import { test, expect } from '@playwright/test';

test.describe('Sensitivity Lab planner', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('onboarding-skip').click();
    await page.getByTestId('menu-trigger').click();
    await page.getByTestId('menu-link-sensitivity-lab').click();
  });

  test('opens on Quick plan with four candidate spinbuttons', async ({ page }) => {
    for (let n = 1; n <= 4; n++) {
      await expect(page.getByRole('spinbutton', { name: `Candidate ${n}` })).toBeVisible();
    }
  });

  test('Standard and Full presets show five and eight candidates', async ({ page }) => {
    await page.getByRole('button', { name: 'Standard' }).click();
    for (let n = 1; n <= 5; n++) {
      await expect(page.getByRole('spinbutton', { name: `Candidate ${n}` })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Full' }).click();
    for (let n = 1; n <= 8; n++) {
      await expect(page.getByRole('spinbutton', { name: `Candidate ${n}` })).toBeVisible();
    }
  });

  test('add and remove candidate', async ({ page }) => {
    await page.getByRole('button', { name: 'Add candidate' }).click();
    await expect(page.getByRole('spinbutton', { name: 'Candidate 5' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove candidate 1' }).click();
    await expect(page.getByRole('spinbutton', { name: /^Candidate [0-9]+$/ })).toHaveCount(4);
  });

  test('blind preview shows eight integer Setting chips', async ({ page }) => {
    await expect(page.getByRole('checkbox', { name: 'Blind mode' })).toBeChecked();
    await page.getByRole('button', { name: 'Preview schedule' }).click();
    const schedule = page.getByTestId('lab-schedule');
    await expect(schedule).toBeVisible();
    let total = 0;
    for (const letter of ['A', 'B', 'C', 'D']) {
      total += await schedule.getByText(`Setting ${letter}`, { exact: true }).count();
    }
    expect(total).toBe(8);
    await expect(schedule).not.toHaveText(/\d\.\d/);
  });

  test('edit plan returns to the editor', async ({ page }) => {
    await page.getByRole('button', { name: 'Preview schedule' }).click();
    await expect(page.getByTestId('lab-schedule')).toBeVisible();
    await page.getByRole('button', { name: 'Edit plan' }).click();
    await expect(page.getByTestId('lab-schedule')).toBeHidden();
    await expect(page.getByRole('spinbutton', { name: 'Candidate 1' })).toBeVisible();
  });

  test('unblinded preview shows first candidate with two decimals', async ({ page }) => {
    await page.getByRole('checkbox', { name: 'Blind mode' }).uncheck();
    const value = Number(
      await page.getByRole('spinbutton', { name: 'Candidate 1' }).inputValue()
    ).toFixed(2);
    await page.getByRole('button', { name: 'Preview schedule' }).click();
    await expect(page.getByTestId('lab-schedule')).toHaveText(
      new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    );
  });

  test('duplicating a candidate disables preview with an alert', async ({ page }) => {
    const preview = page.getByRole('button', { name: 'Preview schedule' });
    await expect(preview).toBeEnabled();
    const candidate1Value = await page
      .getByRole('spinbutton', { name: 'Candidate 1' })
      .inputValue();
    await page.getByRole('spinbutton', { name: 'Candidate 2' }).fill(candidate1Value);
    await expect(preview).toBeDisabled();
    await expect(page.getByRole('alert')).toBeVisible();
  });

  test('changing Flick weight to 19 disables preview with an alert', async ({ page }) => {
    const preview = page.getByRole('button', { name: 'Preview schedule' });
    const flick = page.getByRole('spinbutton', { name: 'Flick weight' });
    await expect(flick).toHaveValue('20');
    await flick.fill('19');
    await expect(preview).toBeDisabled();
    await expect(page.getByRole('alert')).toBeVisible();
  });
});
