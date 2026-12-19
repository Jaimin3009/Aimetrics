import { test, expect } from '@playwright/test';

test.describe('Smoke test', () => {
  test('renders Valo Sens Lab heading with no console errors', async ({ page }) => {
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
    await expect(page.getByRole('heading', { name: 'Valo Sens Lab' })).toBeVisible();

    expect(errors.length).toBe(0);
  });
});
