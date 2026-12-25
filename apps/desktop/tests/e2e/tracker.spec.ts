import { test, expect } from '@playwright/test';

test.describe('Tracker page (Coming Soon)', () => {
  test('menu shows Coming soon tag and /tracker displays Coming Soon', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    if ((await page.locator('[data-testid="onboarding-skip"]').count()) > 0) {
      await page.getByTestId('onboarding-skip').click();
    }

    await page.getByTestId('menu-trigger').click();
    await expect(page.getByTestId('menu-link-tracker')).toContainText('Coming soon');
    await page.getByTestId('menu-link-tracker').click();

    await expect(page.getByTestId('tracker-page')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Coming Soon' })).toBeVisible();
  });
});
