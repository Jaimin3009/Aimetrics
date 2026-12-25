import { test, expect, type Page } from '@playwright/test';

async function openMenu(page: Page) {
  await page.getByTestId('menu-trigger').click();
  await expect(page.getByTestId('menu-overlay')).toBeVisible();
}

test.describe('Onboarding', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should show onboarding modal on fresh launch', async ({ page }) => {
    await expect(page.getByTestId('onboarding-skip')).toBeVisible();
    await expect(page.getByText('YOUR PERFECT SENSITIVITY IS WAITING.')).toBeVisible();
    await expect(page.getByText('START MY AIM ANALYSIS')).toBeVisible();
    await expect(page.getByText('VIEW HOW IT WORKS')).toBeVisible();
  });

  test('should dismiss onboarding with Skip and persist across reload', async ({ page }) => {
    await page.getByTestId('onboarding-skip').click();
    await expect(page.getByTestId('onboarding-skip')).not.toBeVisible();
    await expect(page.getByTestId('dashboard-page')).toBeVisible();

    await page.reload();
    await expect(page.getByTestId('dashboard-page')).toBeVisible();
    await expect(page.getByTestId('onboarding-skip')).not.toBeVisible();
  });

  test('should complete onboarding via profile save and persist across reload', async ({
    page,
  }) => {
    await page.getByText('START MY AIM ANALYSIS').click();
    await expect(page.getByText('Your Profile')).toBeVisible();

    await page.fill('input[id="mouse-dpi"]', '1600');
    await page.fill('input[id="in-game-sensitivity"]', '0.085');
    await expect(page.locator('[role="dialog"]').getByText('136')).toBeVisible();

    await page.getByText('Save & Continue').click();
    await expect(page.getByText('Calibration (Optional)')).toBeVisible();
    await page.getByTestId('onboarding-skip').click();
    await expect(page.getByTestId('dashboard-page')).toBeVisible();

    await page.reload();
    await expect(page.getByTestId('dashboard-page')).toBeVisible();
    await expect(page.getByTestId('onboarding-skip')).not.toBeVisible();
  });
});

test.describe('Circle-Reveal Menu Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    if ((await page.getByTestId('onboarding-skip').count()) > 0) {
      await page.getByTestId('onboarding-skip').click();
    }
    await expect(page.getByTestId('dashboard-page')).toBeVisible();
  });

  test('renders only the single menu trigger with all 6 primary items', async ({ page }) => {
    expect(await page.getByTestId('sidebar').count()).toBe(0);
    await expect(page.getByTestId('menu-trigger')).toBeVisible();

    await openMenu(page);
    for (const id of [
      'menu-link-dashboard',
      'menu-link-tracker',
      'menu-link-training',
      'menu-link-sensitivity-lab',
      'menu-link-diagnostics',
      'menu-link-settings',
    ]) {
      await expect(page.getByTestId(id)).toBeVisible();
    }
  });

  test('navigates cleanly to all 6 menu routes with zero console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    const routes: [string, string][] = [
      ['menu-link-training', 'training-page'],
      ['menu-link-sensitivity-lab', 'sensitivity-lab-page'],
      ['menu-link-diagnostics', 'diagnostics-page'],
      ['menu-link-settings', 'settings-page'],
      ['menu-link-tracker', 'tracker-page'],
      ['menu-link-dashboard', 'dashboard-page'],
    ];

    for (const [linkId, pageId] of routes) {
      await openMenu(page);
      await page.getByTestId(linkId).click();
      await expect(page.getByTestId(pageId)).toBeVisible();
    }

    expect(errors).toEqual([]);
  });

  test('tracks active route, supports Esc close and focus return', async ({ page }) => {
    const trigger = page.getByTestId('menu-trigger');
    await openMenu(page);
    await expect(page.getByTestId('menu-link-dashboard')).toHaveAttribute('aria-current', 'page');

    await page.getByTestId('menu-link-training').click();
    await expect(page.getByTestId('training-page')).toBeVisible();

    await openMenu(page);
    await expect(page.getByTestId('menu-link-training')).toHaveAttribute('aria-current', 'page');
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
  });

  test('stays usable at 900x600 without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 600 });
    await openMenu(page);
    const overflow = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="menu-overlay"]');
      return el ? el.scrollWidth > el.clientWidth + 1 : false;
    });
    expect(overflow).toBe(false);
  });
});
