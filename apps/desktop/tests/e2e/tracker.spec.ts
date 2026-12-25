import { test, expect } from '@playwright/test';

test.describe('Tracker UI (Stage 2 mock data)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // Dismiss onboarding if present, then open the single circle-reveal menu
    if ((await page.locator('[data-testid="onboarding-skip"]').count()) > 0) {
      await page.getByTestId('onboarding-skip').click();
    }
    await page.getByTestId('menu-trigger').click();
    await page.getByTestId('menu-link-tracker').click();
    await expect(page.locator('[data-testid="tracker-page"]')).toBeVisible();
  });

  test('shows the SAMPLE / FICTIONAL DATA banner on /tracker', async ({ page }) => {
    await expect(page.locator('[data-testid="mock-data-banner"]')).toContainText(
      'SAMPLE / FICTIONAL DATA'
    );
  });

  test('syncing sample data loads mock matches', async ({ page }) => {
    await page.getByRole('button', { name: 'Sync Sample Data' }).click();
    await expect(page.getByText('SampleAgent#MOCK').first()).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'Match History' }).click();
    await expect(page.getByRole('button', { name: 'Inspect' }).first()).toBeVisible();
  });

  test('mock-match-003 details show Headshot % Unavailable', async ({ page }) => {
    await page.getByRole('button', { name: 'Sync Sample Data' }).click();
    await expect(page.getByText('SampleAgent#MOCK').first()).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'Match History' }).click();

    const inspectButtons = page.getByRole('button', { name: 'Inspect' });
    const count = await inspectButtons.count();
    let sawMock003 = false;

    for (let i = 0; i < count; i++) {
      await inspectButtons.nth(i).click();
      const modal = page.locator('[data-testid="match-details-modal"]');
      await expect(modal).toBeVisible();

      if ((await modal.locator('text=mock-match-003').count()) > 0) {
        await expect(modal).toContainText('mock-match-003');
        await expect(modal.getByText('Headshot %')).toBeVisible();
        const headshotValue = modal.locator('div:has(dt:has-text("Headshot %")) dd');
        await expect(headshotValue).toHaveText('Unavailable');
        sawMock003 = true;
        await page.keyboard.press('Escape');
        break;
      }

      await page.keyboard.press('Escape');
    }

    expect(sawMock003).toBe(true);
  });

  test('small samples show Not conclusive and Rank is not authorized', async ({ page }) => {
    await page.getByRole('button', { name: 'Sync Sample Data' }).click();
    await expect(page.getByText('SampleAgent#MOCK').first()).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: 'Analytics' }).click();
    await expect(page.getByText('Not conclusive').first()).toBeVisible();

    await page.getByRole('button', { name: 'Rank & Status' }).click();
    await expect(
      page.getByText('Not authorized — requires approved Riot access').first()
    ).toBeVisible();
  });
});
