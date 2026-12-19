import { test, expect } from '@playwright/test';

test.describe('Smoke test', () => {
  test('renders Dashboard page with no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    page.on('pageerror', err => {
      errors.push(err.message);
    });

    await page.goto('/');
    await expect(page.locator('[data-testid="dashboard-page"]')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('[data-testid="dashboard-page"] h1')).toContainText('Dashboard');

    expect(errors.length).toBe(0);
  });
});
