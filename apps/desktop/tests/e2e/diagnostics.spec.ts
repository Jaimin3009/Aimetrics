import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

test.describe('Diagnostics page + Calibration Wizard (E2E with test injector)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByTestId('menu-trigger').waitFor({ state: 'visible', timeout: 30000 });
    // Dismiss onboarding if present
    if ((await page.locator('[data-testid="onboarding-skip"]').count()) > 0) {
      await page.click('[data-testid="onboarding-skip"]');
      await page.waitForTimeout(500);
    }
    // The app uses hash routing; open the circle-reveal menu to reach diagnostics.
    await page.getByTestId('menu-trigger').click();
    await expect(page.locator('.menu-overlay.is-open')).toBeVisible();
    await page.waitForTimeout(350);
    await page.getByTestId('menu-link-diagnostics').click();
    await expect(page.locator('[data-testid="diagnostics-page"]')).toBeVisible();
  });

  const inject = async (page: Page, method: string, ...args: unknown[]) => {
    await page.evaluate(
      ({ m, a }: { m: string; a: unknown[] }) => {
        const inj = (
          window as unknown as {
            __VALO_CALIBRATION_TEST_INJECTOR__?: Record<string, unknown>;
          }
        ).__VALO_CALIBRATION_TEST_INJECTOR__;
        return (inj[m] as (...args: unknown[]) => unknown)(...a);
      },
      { m: method, a: args }
    );
  };

  test('calibration wizard step flow, opt-in countScale persistence across reload, and dashboard status', async ({
    page,
  }) => {
    // Capture console/page errors to assert zero errors at the end.
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', e => errors.push(e.message));

    // Launch the wizard.
    await expect(page.locator('[data-testid="start-calibration"]')).toBeVisible();
    await page.click('[data-testid="start-calibration"]');
    await expect(page.locator('[data-testid="wizard-skip"]')).toBeVisible();
    await expect(page.locator('text=1 / 6 — Profile Check')).toBeVisible();

    // Step 1 -> 2.
    await page.click('text=Next: Idle Noise Test');

    // Step 2: idle noise (3 s), zero counts.
    await page.click('[data-testid="wizard-idle-start"]');
    await inject(page, 'injectIdleNoise', [], 3000);
    await page.click('[data-testid="wizard-idle-complete"]');

    // Step 3: swipe distance, measured DPI 10% high (880) -> opt-in count_scale.
    const cm = 10 / 2.54;
    const counts880 = 880 * cm;
    await inject(page, 'injectSwipeReps', [
      { distanceCm: 10, counts: counts880 },
      { distanceCm: 10, counts: counts880 },
      { distanceCm: 10, counts: counts880 },
      { distanceCm: 20, counts: counts880 * 2 },
      { distanceCm: 20, counts: counts880 * 2 },
      { distanceCm: 20, counts: counts880 * 2 },
    ]);
    await page.click('[data-testid="wizard-swipe-complete"]');

    // Step 4: acceleration check, not flagged (<= 3%).
    await inject(page, 'injectAcceleration', [100, 100, 100], [100, 100, 100]);
    await page.click('[data-testid="wizard-accel-complete"]');

    // Step 5: event-rate estimate.
    await page.click('[data-testid="wizard-eventrate-start"]');
    await inject(page, 'injectEventRate', [0, 8, 16, 24, 32]);
    await page.click('[data-testid="wizard-eventrate-complete"]');

    // Step 6: summary, explicitly confirm count_scale, save.
    await expect(page.locator('[data-testid="wizard-summary-confirm-scale"]')).toBeVisible();
    await page.click('[data-testid="wizard-summary-confirm-scale"]');
    await page.click('[data-testid="wizard-save-finish"]');

    // Wizard closed, back on diagnostics page.
    await expect(page.locator('[data-testid="diagnostics-page"]')).toBeVisible();

    // Reload: profile.count_scale and calibration must persist.
    await page.reload();
    await page.waitForLoadState('networkidle');

    // Dashboard calibration status shows measured values instead of "Not calibrated".
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-testid="dashboard-page"]')).toBeVisible();
    await expect(page.locator('text=Calibration Status')).toBeVisible();
    await expect(page.locator('text=Not calibrated')).not.toBeVisible();
    // count_scale updated to 800/880 ~= 0.91.
    await expect(page.locator('text=0.91')).toBeVisible();
    // eDPI and cm/360 from profile still shown (profile card + calibration status).
    await expect(page.locator('text=136')).toHaveCount(2);

    // Zero console/page errors throughout.
    expect(errors).toEqual([]);
  });
});
